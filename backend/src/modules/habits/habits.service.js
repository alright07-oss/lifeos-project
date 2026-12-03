const Habit = require('./habit.model');
const HabitCompletion = require('./habitCompletion.model');
const ApiError = require('../../utils/ApiError');
const {
  getDateKeyInTimezone,
  addDaysToDateKey,
  getDayOfWeekFromDateKey,
} = require('../../utils/date');
const { safeCacheDelByPrefix } = require('../../config/redis');
const cacheKeys = require('../../utils/cacheKeys');
const { logActivity } = require('../activity/activity.service');

async function invalidateHabitCaches(userId) {
  await Promise.all([
    safeCacheDelByPrefix(cacheKeys.dashboardPrefix(userId)),
    safeCacheDelByPrefix(cacheKeys.analyticsPrefix(userId)),
  ]);
}

function isScheduledDay(habit, dateKey) {
  if (habit.frequencyType === 'DAILY') return true;
  if (habit.frequencyType === 'CUSTOM') {
    const dow = getDayOfWeekFromDateKey(dateKey);
    return (habit.customDays || []).includes(dow);
  }
  return true;
}

function computeStreaks(habit, completionDateKeys, todayDateKey) {
  const completedSet = new Set(completionDateKeys);
  if (completedSet.size === 0) {
    return { currentStreak: 0, longestStreak: 0, lastCompletedDateKey: null };
  }

  const sortedKeys = Array.from(completedSet).sort();
  const lastCompletedDateKey = sortedKeys[sortedKeys.length - 1];

  // Current streak: walk backwards from today (or yesterday if today isn't logged yet)
  let currentStreak = 0;
  let cursor = todayDateKey;
  if (!completedSet.has(cursor)) {
    cursor = addDaysToDateKey(todayDateKey, -1);
  }

  for (let i = 0; i < 3650; i += 1) {
    if (completedSet.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysToDateKey(cursor, -1);
    } else if (!isScheduledDay(habit, cursor)) {
      cursor = addDaysToDateKey(cursor, -1);
    } else {
      break;
    }
  }

  // Longest streak across recorded history
  let longestStreak = 0;
  let running = 0;
  const firstKey = sortedKeys[0];
  let walk = firstKey;
  while (walk <= lastCompletedDateKey) {
    if (completedSet.has(walk)) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else if (isScheduledDay(habit, walk)) {
      running = 0;
    }
    walk = addDaysToDateKey(walk, 1);
  }

  return { currentStreak, longestStreak, lastCompletedDateKey };
}

async function recalculateHabitStreaks(habit, timezone = 'UTC') {
  const todayDateKey = getDateKeyInTimezone(new Date(), timezone);
  const completions = await HabitCompletion.find({ habitId: habit._id })
    .select('dateKey')
    .lean();

  const { currentStreak, longestStreak, lastCompletedDateKey } = computeStreaks(
    habit,
    completions.map((c) => c.dateKey),
    todayDateKey
  );

  habit.currentStreak = currentStreak;
  habit.longestStreak = Math.max(habit.longestStreak || 0, longestStreak);
  habit.lastCompletedDateKey = lastCompletedDateKey;
  await habit.save();
  return habit;
}

async function createHabit(userId, payload) {
  const habit = await Habit.create({
    ...payload,
    userId,
    customDays:
      payload.frequencyType === 'DAILY'
        ? [0, 1, 2, 3, 4, 5, 6]
        : payload.customDays || [1, 2, 3, 4, 5],
  });

  await logActivity({
    userId,
    action: 'HABIT_CREATED',
    entityType: 'HABIT',
    entityId: habit._id,
    summary: `Created habit "${habit.title}"`,
  });

  await invalidateHabitCaches(userId);
  return habit;
}

async function listHabits(userId, query = {}, timezone = 'UTC') {
  const filter = {
    userId,
    isArchived: query.isArchived !== undefined ? query.isArchived : false,
  };
  if (query.isPaused !== undefined) filter.isPaused = query.isPaused;

  const targetDateKey = query.dateKey || getDateKeyInTimezone(new Date(), timezone);
  const thirtyDaysAgoKey = addDaysToDateKey(targetDateKey, -29);

  const habits = await Habit.find(filter).sort({ createdAt: 1 }).lean();
  const habitIds = habits.map((h) => h._id);

  const recentCompletions = habitIds.length
    ? await HabitCompletion.find({
        userId,
        habitId: { $in: habitIds },
        dateKey: { $gte: thirtyDaysAgoKey, $lte: targetDateKey },
      })
        .select('habitId dateKey completedAt')
        .lean()
    : [];

  const completionsByHabit = new Map();
  for (const c of recentCompletions) {
    const key = String(c.habitId);
    if (!completionsByHabit.has(key)) completionsByHabit.set(key, []);
    completionsByHabit.get(key).push(c);
  }

  return habits.map((h) => {
    const list = completionsByHabit.get(String(h._id)) || [];
    const completedToday = list.some((c) => c.dateKey === targetDateKey);
    const completionRate30d = Math.min(100, Math.round((list.length / 30) * 100));
    return {
      ...h,
      completedToday,
      completionRate30d,
      recentDateKeys: list.map((c) => c.dateKey),
    };
  });
}

async function getHabitStats(userId, habitId, timezone = 'UTC') {
  const habit = await Habit.findOne({ _id: habitId, userId }).lean();
  if (!habit) throw ApiError.notFound('Habit not found');

  const todayKey = getDateKeyInTimezone(new Date(), timezone);
  const weekStartKey = addDaysToDateKey(todayKey, -6);
  const monthStartKey = addDaysToDateKey(todayKey, -29);

  const completions = await HabitCompletion.find({
    userId,
    habitId,
    dateKey: { $gte: addDaysToDateKey(todayKey, -365) },
  })
    .sort({ dateKey: -1 })
    .lean();

  const weeklyCount = completions.filter((c) => c.dateKey >= weekStartKey).length;
  const monthlyCount = completions.filter((c) => c.dateKey >= monthStartKey).length;

  return {
    habit,
    totalCompletions: completions.length,
    weeklyCount,
    weeklyConsistencyPct: Math.round((weeklyCount / 7) * 100),
    monthlyCount,
    monthlyConsistencyPct: Math.round((monthlyCount / 30) * 100),
    calendar: completions.map((c) => ({
      id: c._id,
      dateKey: c.dateKey,
      completedAt: c.completedAt,
      note: c.note,
    })),
  };
}

async function updateHabit(userId, habitId, updates) {
  const habit = await Habit.findOne({ _id: habitId, userId });
  if (!habit) throw ApiError.notFound('Habit not found');

  Object.assign(habit, updates);
  await habit.save();
  await invalidateHabitCaches(userId);
  return habit;
}

async function deleteHabit(userId, habitId) {
  const habit = await Habit.findOneAndDelete({ _id: habitId, userId });
  if (!habit) throw ApiError.notFound('Habit not found');

  await HabitCompletion.deleteMany({ userId, habitId });
  await invalidateHabitCaches(userId);
}

async function completeHabit(userId, habitId, { dateKey, note } = {}, timezone = 'UTC') {
  const habit = await Habit.findOne({ _id: habitId, userId });
  if (!habit) throw ApiError.notFound('Habit not found');
  if (habit.isArchived) throw ApiError.badRequest('Cannot complete an archived habit');

  const targetDateKey = dateKey || getDateKeyInTimezone(new Date(), timezone);

  let completion;
  try {
    completion = await HabitCompletion.create({
      userId,
      habitId: habit._id,
      dateKey: targetDateKey,
      note: note || '',
    });
  } catch (err) {
    if (err.code === 11000) {
      throw ApiError.conflict(`Habit already completed for ${targetDateKey}`);
    }
    throw err;
  }

  const updatedHabit = await recalculateHabitStreaks(habit, timezone);

  await logActivity({
    userId,
    action: 'HABIT_COMPLETED',
    entityType: 'HABIT',
    entityId: habit._id,
    summary: `Completed habit "${habit.title}" (${targetDateKey})`,
  });

  await invalidateHabitCaches(userId);
  return { completion, habit: updatedHabit };
}

async function uncompleteHabit(userId, habitId, dateKey, timezone = 'UTC') {
  const habit = await Habit.findOne({ _id: habitId, userId });
  if (!habit) throw ApiError.notFound('Habit not found');

  const targetDateKey = dateKey || getDateKeyInTimezone(new Date(), timezone);
  const deleted = await HabitCompletion.findOneAndDelete({
    userId,
    habitId,
    dateKey: targetDateKey,
  });

  if (!deleted) {
    throw ApiError.notFound(`No completion found for ${targetDateKey}`);
  }

  const updatedHabit = await recalculateHabitStreaks(habit, timezone);
  await invalidateHabitCaches(userId);
  return { habit: updatedHabit };
}

async function listCompletions(userId, query = {}) {
  const filter = { userId };
  if (query.habitId) filter.habitId = query.habitId;
  if (query.fromDateKey || query.toDateKey) {
    filter.dateKey = {};
    if (query.fromDateKey) filter.dateKey.$gte = query.fromDateKey;
    if (query.toDateKey) filter.dateKey.$lte = query.toDateKey;
  }

  return HabitCompletion.find(filter)
    .sort({ dateKey: -1 })
    .limit(500)
    .populate('habitId', 'title color category')
    .lean();
}

async function deleteCompletionById(userId, completionId, timezone = 'UTC') {
  const completion = await HabitCompletion.findOneAndDelete({ _id: completionId, userId });
  if (!completion) throw ApiError.notFound('Habit completion record not found');

  const habit = await Habit.findOne({ _id: completion.habitId, userId });
  if (habit) {
    await recalculateHabitStreaks(habit, timezone);
  }
  await invalidateHabitCaches(userId);
}

module.exports = {
  createHabit,
  listHabits,
  getHabitStats,
  updateHabit,
  deleteHabit,
  completeHabit,
  uncompleteHabit,
  listCompletions,
  deleteCompletionById,
};
