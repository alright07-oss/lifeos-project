const mongoose = require('mongoose');
const Task = require('../tasks/task.model');
const Goal = require('../goals/goal.model');
const Habit = require('../habits/habit.model');
const HabitCompletion = require('../habits/habitCompletion.model');
const FocusSession = require('../focus/focusSession.model');
const Transaction = require('../finance/transaction.model');
const { safeCacheGet, safeCacheSet } = require('../../config/redis');
const cacheKeys = require('../../utils/cacheKeys');
const { getDateKeyInTimezone, addDaysToDateKey, safeTimeZone } = require('../../utils/date');

async function getAnalyticsOverview(userId, range = '30d', timezone = 'UTC') {
  const tz = safeTimeZone(timezone);
  const days = range === '7d' ? 7 : range === '90d' ? 90 : 30;
  const cacheKey = cacheKeys.analytics(userId, 'overview', `${days}d`);
  const cached = await safeCacheGet(cacheKey);
  if (cached) return { ...cached, cached: true };

  const uid = new mongoose.Types.ObjectId(userId);
  const now = new Date();
  const todayKey = getDateKeyInTimezone(now, timezone);
  const startDateKey = addDaysToDateKey(todayKey, -(days - 1));
  const startDateUTC = new Date(Date.now() - days * 86400000);

  const [
    taskAgg,
    dailyTasksAgg,
    goalAgg,
    habitAgg,
    habitCompletionsAgg,
    focusAgg,
    categoryFocusAgg,
    financeTrendsAgg,
  ] = await Promise.all([
    Task.aggregate([
      { $match: { userId: uid, isArchived: false } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          actualMinutes: { $sum: '$actualMinutes' },
        },
      },
    ]),
    Task.aggregate([
      { $match: { userId: uid, status: 'COMPLETED', completedAt: { $gte: startDateUTC } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt', timezone: tz } },
          completed: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Goal.aggregate([
      { $match: { userId: uid } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          avgProgress: { $avg: '$progressPercentage' },
        },
      },
    ]),
    Habit.aggregate([
      { $match: { userId: uid, isArchived: false } },
      {
        $group: {
          _id: null,
          totalHabits: { $sum: 1 },
          avgCurrentStreak: { $avg: '$currentStreak' },
          bestLongestStreak: { $max: '$longestStreak' },
        },
      },
    ]),
    HabitCompletion.aggregate([
      { $match: { userId: uid, dateKey: { $gte: startDateKey, $lte: todayKey } } },
      { $group: { _id: '$dateKey', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    FocusSession.aggregate([
      { $match: { userId: uid, status: 'COMPLETED', startedAt: { $gte: startDateUTC } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$startedAt', timezone: tz } },
          seconds: { $sum: '$actualDurationSec' },
          sessions: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    FocusSession.aggregate([
      { $match: { userId: uid, status: 'COMPLETED', startedAt: { $gte: startDateUTC } } },
      {
        $lookup: {
          from: 'tasks',
          localField: 'taskId',
          foreignField: '_id',
          as: 'task',
        },
      },
      { $unwind: { path: '$task', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ['$task.category', 'Unlinked'] },
          seconds: { $sum: '$actualDurationSec' },
          sessions: { $sum: 1 },
        },
      },
      { $sort: { seconds: -1 } },
    ]),
    Transaction.aggregate([
      { $match: { userId: uid, occurredAt: { $gte: startDateUTC } } },
      {
        $group: {
          _id: {
            month: { $dateToString: { format: '%Y-%m', date: '$occurredAt' } },
            type: '$type',
          },
          totalMinor: { $sum: '$amountMinor' },
        },
      },
      { $sort: { '_id.month': 1 } },
    ]),
  ]);

  const totalTasks = taskAgg.reduce((acc, r) => acc + r.count, 0);
  const completedTasks = taskAgg.find((r) => r._id === 'COMPLETED')?.count || 0;
  const taskCompletionRate = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const totalGoals = goalAgg.reduce((acc, r) => acc + r.count, 0);
  const completedGoals = goalAgg.find((r) => r._id === 'COMPLETED')?.count || 0;
  const goalCompletionRate = totalGoals ? Math.round((completedGoals / totalGoals) * 100) : 0;

  const habitMeta = habitAgg[0] || {
    totalHabits: 0,
    avgCurrentStreak: 0,
    bestLongestStreak: 0,
  };
  const totalHabitLogs = habitCompletionsAgg.reduce((acc, r) => acc + r.count, 0);
  const expectedHabitLogs = habitMeta.totalHabits * days;
  const habitConsistencyRate = expectedHabitLogs
    ? Math.min(100, Math.round((totalHabitLogs / expectedHabitLogs) * 100))
    : 0;

  const totalFocusSeconds = focusAgg.reduce((acc, r) => acc + r.seconds, 0);

  const taskDayMap = new Map(dailyTasksAgg.map((d) => [d._id, d.completed]));
  const habitDayMap = new Map(habitCompletionsAgg.map((d) => [d._id, d.count]));
  const focusDayMap = new Map(focusAgg.map((d) => [d._id, Math.round(d.seconds / 60)]));

  const dailyProductivity = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const dk = addDaysToDateKey(todayKey, -i);
    dailyProductivity.push({
      dateKey: dk,
      tasksCompleted: taskDayMap.get(dk) || 0,
      habitsCompleted: habitDayMap.get(dk) || 0,
      focusMinutes: focusDayMap.get(dk) || 0,
    });
  }

  // Group expense/income trends by month
  const monthTrendMap = new Map();
  for (const row of financeTrendsAgg) {
    const m = row._id.month;
    if (!monthTrendMap.has(m)) monthTrendMap.set(m, { month: m, income: 0, expense: 0 });
    const entry = monthTrendMap.get(m);
    if (row._id.type === 'INCOME') entry.income = Number((row.totalMinor / 100).toFixed(2));
    if (row._id.type === 'EXPENSE') entry.expense = Number((row.totalMinor / 100).toFixed(2));
  }

  const result = {
    range: `${days}d`,
    kpis: {
      taskCompletionRate,
      totalTasks,
      completedTasks,
      goalCompletionRate,
      totalGoals,
      completedGoals,
      habitConsistencyRate,
      avgCurrentStreak: Math.round((habitMeta.avgCurrentStreak || 0) * 10) / 10,
      bestLongestStreak: habitMeta.bestLongestStreak || 0,
      totalFocusMinutes: Math.round(totalFocusSeconds / 60),
    },
    tasksByStatus: taskAgg.map((s) => ({ status: s._id, count: s.count })),
    goalsByStatus: goalAgg.map((g) => ({
      status: g._id,
      count: g.count,
      avgProgress: Math.round(g.avgProgress || 0),
    })),
    dailyProductivity,
    categoryTimeDistribution: categoryFocusAgg.map((c) => ({
      category: c._id,
      minutes: Math.round(c.seconds / 60),
      sessions: c.sessions,
    })),
    expenseTrends: Array.from(monthTrendMap.values()),
  };

  await safeCacheSet(cacheKey, result, 180);
  return { ...result, cached: false };
}

module.exports = {
  getAnalyticsOverview,
};
