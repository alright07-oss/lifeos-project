const mongoose = require('mongoose');
const Task = require('../tasks/task.model');
const Goal = require('../goals/goal.model');
const Habit = require('../habits/habit.model');
const HabitCompletion = require('../habits/habitCompletion.model');
const CalendarEvent = require('../calendar/calendarEvent.model');
const FocusSession = require('../focus/focusSession.model');
const { getRecentActivity } = require('../activity/activity.service');
const { safeCacheGet, safeCacheSet } = require('../../config/redis');
const cacheKeys = require('../../utils/cacheKeys');
const { getDateKeyInTimezone, addDaysToDateKey, safeTimeZone } = require('../../utils/date');

async function getDashboardSummary(userId, timezone = 'UTC') {
  const tz = safeTimeZone(timezone);
  const now = new Date();
  const todayKey = getDateKeyInTimezone(now, tz);
  const cacheKey = cacheKeys.dashboardSummary(userId, todayKey);

  const cached = await safeCacheGet(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const uid = new mongoose.Types.ObjectId(userId);
  const startOfTodayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const endOfTodayUTC = new Date(startOfTodayUTC.getTime() + 86400000 - 1);
  const sevenDaysAgoKey = addDaysToDateKey(todayKey, -6);
  const sevenDaysAgoUTC = new Date(startOfTodayUTC.getTime() - 6 * 86400000);

  const [
    taskStatsAgg,
    todayTasks,
    upcomingEvents,
    activeGoals,
    activeHabits,
    todayHabitCompletions,
    weeklyHabitCompletions,
    weeklyTaskCompletions,
    focusAgg,
    activeFocusSession,
    recentActivity,
  ] = await Promise.all([
    Task.aggregate([
      { $match: { userId: uid, isArchived: false } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
          pending: {
            $sum: {
              $cond: [{ $in: ['$status', ['TODO', 'IN_PROGRESS', 'IN_REVIEW']] }, 1, 0],
            },
          },
          overdue: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$dueDate', null] },
                    { $lt: ['$dueDate', now] },
                    { $not: { $in: ['$status', ['COMPLETED', 'CANCELLED']] } },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Task.find({
      userId,
      isArchived: false,
      status: { $ne: 'CANCELLED' },
      $or: [
        { dueDate: { $gte: startOfTodayUTC, $lte: endOfTodayUTC } },
        { status: 'IN_PROGRESS' },
      ],
    })
      .sort({ priority: -1, dueDate: 1 })
      .limit(8)
      .select('title status priority dueDate category estimatedMinutes goalId')
      .populate('goalId', 'title')
      .lean(),
    CalendarEvent.find({
      userId,
      endAt: { $gte: now },
    })
      .sort({ startAt: 1 })
      .limit(5)
      .select('title startAt endAt allDay category color')
      .lean(),
    Goal.find({
      userId,
      status: { $in: ['NOT_STARTED', 'IN_PROGRESS'] },
    })
      .sort({ targetDate: 1 })
      .limit(5)
      .select('title category status progressPercentage targetDate')
      .lean(),
    Habit.find({ userId, isArchived: false, isPaused: false })
      .select('title currentStreak longestStreak color category')
      .lean(),
    HabitCompletion.find({ userId, dateKey: todayKey }).select('habitId').lean(),
    HabitCompletion.aggregate([
      { $match: { userId: uid, dateKey: { $gte: sevenDaysAgoKey, $lte: todayKey } } },
      { $group: { _id: '$dateKey', count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      {
        $match: {
          userId: uid,
          status: 'COMPLETED',
          completedAt: { $gte: sevenDaysAgoUTC },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt', timezone: tz } },
          count: { $sum: 1 },
        },
      },
    ]),
    FocusSession.aggregate([
      { $match: { userId: uid, status: 'COMPLETED', startedAt: { $gte: sevenDaysAgoUTC } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$startedAt', timezone: tz } },
          seconds: { $sum: '$actualDurationSec' },
        },
      },
    ]),
    FocusSession.findOne({ userId, status: { $in: ['ACTIVE', 'PAUSED'] } })
      .select('label mode status plannedDurationSec startedAt pausedAt pausedSec')
      .lean(),
    getRecentActivity(userId, 12),
  ]);

  const counts = taskStatsAgg[0] || { total: 0, completed: 0, pending: 0, overdue: 0 };
  const completedTodaySet = new Set(todayHabitCompletions.map((c) => String(c.habitId)));
  const totalActiveHabits = activeHabits.length;
  const completedHabitsToday = activeHabits.filter((h) => completedTodaySet.has(String(h._id))).length;
  const habitCompletionPct = totalActiveHabits
    ? Math.round((completedHabitsToday / totalActiveHabits) * 100)
    : 0;
  const currentHabitStreak = activeHabits.reduce(
    (max, h) => Math.max(max, h.currentStreak || 0),
    0
  );

  const taskDayMap = new Map(weeklyTaskCompletions.map((d) => [d._id, d.count]));
  const habitDayMap = new Map(weeklyHabitCompletions.map((d) => [d._id, d.count]));
  const focusDayMap = new Map(focusAgg.map((d) => [d._id, Math.round(d.seconds / 60)]));

  const weeklyProductivity = [];
  let weeklyFocusMinutes = 0;
  for (let i = 6; i >= 0; i -= 1) {
    const dk = addDaysToDateKey(todayKey, -i);
    const focusMin = focusDayMap.get(dk) || 0;
    weeklyFocusMinutes += focusMin;
    weeklyProductivity.push({
      dateKey: dk,
      tasksCompleted: taskDayMap.get(dk) || 0,
      habitsCompleted: habitDayMap.get(dk) || 0,
      focusMinutes: focusMin,
    });
  }

  const todayFocusMinutes = focusDayMap.get(todayKey) || 0;

  const summary = {
    dateKey: todayKey,
    taskCounts: {
      total: counts.total,
      completed: counts.completed,
      pending: counts.pending,
      overdue: counts.overdue,
    },
    todayTasks,
    upcomingEvents,
    activeGoals,
    habitsSummary: {
      totalActive: totalActiveHabits,
      completedToday: completedHabitsToday,
      completionPercentage: habitCompletionPct,
      currentStreak: currentHabitStreak,
    },
    focusSummary: {
      todayMinutes: todayFocusMinutes,
      weeklyMinutes: weeklyFocusMinutes,
      activeSession: activeFocusSession,
    },
    weeklyProductivity,
    recentActivity,
  };

  await safeCacheSet(cacheKey, summary, 90);
  return { ...summary, cached: false };
}

module.exports = {
  getDashboardSummary,
};
