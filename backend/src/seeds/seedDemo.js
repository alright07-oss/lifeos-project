const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const logger = require('../config/logger');
const { getDateKeyInTimezone, getMonthKeyInTimezone, addDaysToDateKey } = require('../utils/date');
const { safeCacheDelByPrefix } = require('../config/redis');
const cacheKeys = require('../utils/cacheKeys');

const User = require('../modules/users/user.model');
const Goal = require('../modules/goals/goal.model');
const Milestone = require('../modules/milestones/milestone.model');
const Task = require('../modules/tasks/task.model');
const Habit = require('../modules/habits/habit.model');
const HabitCompletion = require('../modules/habits/habitCompletion.model');
const CalendarEvent = require('../modules/calendar/calendarEvent.model');
const Note = require('../modules/notes/note.model');
const FocusSession = require('../modules/focus/focusSession.model');
const Transaction = require('../modules/finance/transaction.model');
const Budget = require('../modules/finance/budget.model');
const JournalEntry = require('../modules/journal/journalEntry.model');
const Notification = require('../modules/notifications/notification.model');
const ActivityLog = require('../modules/activity/activity.model');

const DEMO_ACCOUNT = {
  name: 'Monish',
  email: 'demo@lifeos.app',
  password: process.env.DEMO_ACCOUNT_PASSWORD || 'Demo@1234',
  timezone: 'UTC',
};

function daysOffset(days, hour = 10) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
}

async function seedDemoData({ reset = false } = {}) {
  const rounds = env.NODE_ENV === 'test' ? 8 : 12;
  let user = await User.findOne({ email: DEMO_ACCOUNT.email }).select('+passwordHash');

  if (!user) {
    const passwordHash = await bcrypt.hash(DEMO_ACCOUNT.password, rounds);
    user = await User.create({
      name: DEMO_ACCOUNT.name,
      email: DEMO_ACCOUNT.email,
      passwordHash,
      timezone: DEMO_ACCOUNT.timezone,
      isEmailVerified: true,
      preferences: {
        theme: 'system',
        emailNotifications: true,
        dailyDigestHour: 8,
        pomodoroFocusMinutes: 25,
        pomodoroBreakMinutes: 5,
      },
    });
  } else {
    if (user.name !== DEMO_ACCOUNT.name) {
      user.name = DEMO_ACCOUNT.name;
      await user.save();
    }
    if (reset) {
      for (const modelName of mongoose.modelNames()) {
        if (modelName === 'User') continue;
        const Model = mongoose.model(modelName);
        if (Model.schema.path('userId')) {
          await Model.deleteMany({ userId: user._id });
        }
      }
      user.passwordHash = await bcrypt.hash(DEMO_ACCOUNT.password, rounds);
      user.isEmailVerified = true;
      await user.save();
    }
  }

  const existingGoalsCount = await Goal.countDocuments({ userId: user._id });
  if (existingGoalsCount > 0 && !reset) {
    return { user, seeded: false };
  }

  const userId = user._id;
  const todayKey = getDateKeyInTimezone(new Date(), user.timezone);
  const monthKey = getMonthKeyInTimezone(new Date(), user.timezone);

  // 1. Goals & Milestones
  const [careerGoal, fitnessGoal, financeGoal] = await Goal.insertMany([
    {
      userId,
      title: 'Become a Full Stack Developer',
      description: 'Master React, Node.js, MongoDB, Redis, and deploy a production SaaS capstone.',
      category: 'CAREER',
      status: 'IN_PROGRESS',
      progressPercentage: 50,
      startDate: daysOffset(-30),
      targetDate: daysOffset(45),
    },
    {
      userId,
      title: 'Run a Half Marathon',
      description: 'Build aerobic base and complete a 21.1 km race under 2 hours.',
      category: 'FITNESS',
      status: 'IN_PROGRESS',
      progressPercentage: 50,
      startDate: daysOffset(-20),
      targetDate: daysOffset(60),
    },
    {
      userId,
      title: 'Build 6-Month Emergency Reserve',
      description: 'Automate monthly savings and trim discretionary spending below budget.',
      category: 'FINANCE',
      status: 'IN_PROGRESS',
      progressPercentage: 50,
      startDate: daysOffset(-45),
      targetDate: daysOffset(90),
    },
  ]);

  const milestones = await Milestone.insertMany([
    { userId, goalId: careerGoal._id, title: 'Frontend Architecture & State', isCompleted: true, completedAt: daysOffset(-18), order: 0 },
    { userId, goalId: careerGoal._id, title: 'REST API, Auth & MongoDB Indexes', isCompleted: true, completedAt: daysOffset(-7), order: 1 },
    { userId, goalId: careerGoal._id, title: 'Redis Caching & BullMQ Workers', isCompleted: false, dueDate: daysOffset(7), order: 2 },
    { userId, goalId: careerGoal._id, title: 'Dockerize & Deploy Production App', isCompleted: false, dueDate: daysOffset(25), order: 3 },
    { userId, goalId: fitnessGoal._id, title: 'Complete 10 km Tempo Run', isCompleted: true, completedAt: daysOffset(-5), order: 0 },
    { userId, goalId: fitnessGoal._id, title: 'Complete 18 km Long Run', isCompleted: false, dueDate: daysOffset(21), order: 1 },
    { userId, goalId: financeGoal._id, title: 'Reach 50% Reserve Target', isCompleted: true, completedAt: daysOffset(-10), order: 0 },
    { userId, goalId: financeGoal._id, title: 'Reach 100% Reserve Target', isCompleted: false, dueDate: daysOffset(90), order: 1 },
  ]);

  // 2. Tasks
  const tasks = await Task.insertMany([
    {
      userId,
      goalId: careerGoal._id,
      milestoneId: milestones[2]._id,
      projectName: 'LifeOS Capstone',
      title: 'Implement Redis cache-aside invalidation',
      description: 'Ensure dashboard and analytics caches invalidate immediately on task/habit updates.',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      dueDate: daysOffset(0, 17),
      category: 'Engineering',
      tags: ['redis', 'backend'],
      estimatedMinutes: 90,
      actualMinutes: 50,
      subtasks: [
        { title: 'Add prefix scan invalidation helper', isCompleted: true, completedAt: daysOffset(-1) },
        { title: 'Verify graceful fallback when Redis offline', isCompleted: false },
      ],
    },
    {
      userId,
      goalId: careerGoal._id,
      milestoneId: milestones[2]._id,
      projectName: 'LifeOS Capstone',
      title: 'Configure BullMQ recurring task scheduler',
      description: 'Register timezone-aware cron jobs in standalone worker process.',
      status: 'TODO',
      priority: 'URGENT',
      dueDate: daysOffset(0, 19),
      category: 'Engineering',
      tags: ['bullmq', 'workers'],
      estimatedMinutes: 60,
      actualMinutes: 0,
      recurrence: { frequency: 'WEEKLY', interval: 1 },
    },
    {
      userId,
      goalId: careerGoal._id,
      milestoneId: milestones[3]._id,
      projectName: 'LifeOS Capstone',
      title: 'Review Docker multi-stage build sizes',
      status: 'IN_REVIEW',
      priority: 'MEDIUM',
      dueDate: daysOffset(2, 15),
      category: 'DevOps',
      tags: ['docker'],
      estimatedMinutes: 45,
      actualMinutes: 30,
    },
    {
      userId,
      goalId: fitnessGoal._id,
      milestoneId: milestones[5]._id,
      title: 'Zone 2 endurance run (12 km)',
      status: 'TODO',
      priority: 'MEDIUM',
      dueDate: daysOffset(1, 7),
      category: 'Fitness',
      tags: ['running'],
      estimatedMinutes: 75,
    },
    {
      userId,
      goalId: financeGoal._id,
      title: 'Audit monthly SaaS subscriptions',
      status: 'TODO',
      priority: 'LOW',
      dueDate: daysOffset(-1, 18), // intentionally overdue for dashboard alert visibility
      category: 'Finance',
      tags: ['budget'],
      estimatedMinutes: 30,
    },
    {
      userId,
      goalId: careerGoal._id,
      milestoneId: milestones[1]._id,
      title: 'Design 15 MongoDB Mongoose schemas & compound indexes',
      status: 'COMPLETED',
      priority: 'HIGH',
      dueDate: daysOffset(-3, 14),
      completedAt: daysOffset(-3, 13),
      category: 'Engineering',
      tags: ['mongodb'],
      estimatedMinutes: 120,
      actualMinutes: 110,
    },
    {
      userId,
      goalId: careerGoal._id,
      milestoneId: milestones[0]._id,
      title: 'Build Kanban drag-and-drop task board',
      status: 'COMPLETED',
      priority: 'HIGH',
      dueDate: daysOffset(-2, 16),
      completedAt: daysOffset(-2, 15),
      category: 'Frontend',
      tags: ['react', 'ui'],
      estimatedMinutes: 90,
      actualMinutes: 85,
    },
    {
      userId,
      title: 'Read Clean Architecture chapters 12-14',
      status: 'COMPLETED',
      priority: 'MEDIUM',
      dueDate: daysOffset(-1, 20),
      completedAt: daysOffset(-1, 19),
      category: 'Learning',
      tags: ['reading'],
      estimatedMinutes: 60,
      actualMinutes: 55,
    },
  ]);

  // 3. Habits & 14-day Completions
  const habits = await Habit.insertMany([
    {
      userId,
      title: 'Deep Coding (1 hr)',
      description: 'Focused implementation or system design study without distractions.',
      category: 'Career',
      frequencyType: 'DAILY',
      reminderTime: '09:00',
      color: '#10b981',
      currentStreak: 11,
      longestStreak: 14,
      lastCompletedDateKey: todayKey,
    },
    {
      userId,
      title: 'Read 20 Pages',
      category: 'Learning',
      frequencyType: 'DAILY',
      reminderTime: '21:30',
      color: '#4f46e5',
      currentStreak: 6,
      longestStreak: 10,
      lastCompletedDateKey: addDaysToDateKey(todayKey, -1),
    },
    {
      userId,
      title: 'Morning Mobility & Run',
      category: 'Fitness',
      frequencyType: 'DAILY',
      reminderTime: '07:00',
      color: '#f59e0b',
      currentStreak: 4,
      longestStreak: 9,
      lastCompletedDateKey: todayKey,
    },
    {
      userId,
      title: 'Hydrate 2.5L Water',
      category: 'Health',
      frequencyType: 'DAILY',
      color: '#0ea5e9',
      currentStreak: 7,
      longestStreak: 7,
      lastCompletedDateKey: todayKey,
    },
  ]);

  const completionDocs = [];
  // Habit 0: last 11 days including today
  for (let i = 0; i < 11; i += 1) {
    completionDocs.push({
      userId,
      habitId: habits[0]._id,
      dateKey: addDaysToDateKey(todayKey, -i),
      completedAt: daysOffset(-i, 10),
    });
  }
  // Habit 1: 6 days ending yesterday (left open today so user can click complete!)
  for (let i = 1; i <= 6; i += 1) {
    completionDocs.push({
      userId,
      habitId: habits[1]._id,
      dateKey: addDaysToDateKey(todayKey, -i),
      completedAt: daysOffset(-i, 21),
    });
  }
  // Habit 2: last 4 days including today
  for (let i = 0; i < 4; i += 1) {
    completionDocs.push({
      userId,
      habitId: habits[2]._id,
      dateKey: addDaysToDateKey(todayKey, -i),
      completedAt: daysOffset(-i, 7),
    });
  }
  // Habit 3: last 7 days including today
  for (let i = 0; i < 7; i += 1) {
    completionDocs.push({
      userId,
      habitId: habits[3]._id,
      dateKey: addDaysToDateKey(todayKey, -i),
      completedAt: daysOffset(-i, 18),
    });
  }
  await HabitCompletion.insertMany(completionDocs);

  // 4. Calendar Events
  await CalendarEvent.insertMany([
    {
      userId,
      taskId: tasks[0]._id,
      title: 'Deep Work: Redis Cache Invalidation',
      description: 'Time-blocked focus session on LifeOS backend caching.',
      startAt: daysOffset(0, 14),
      endAt: daysOffset(0, 16),
      category: 'Engineering',
      color: '#18181b',
    },
    {
      userId,
      title: 'Weekly Sprint Planning & Goal Review',
      startAt: daysOffset(1, 9),
      endAt: daysOffset(1, 10),
      category: 'Planning',
      color: '#4f46e5',
    },
    {
      userId,
      taskId: tasks[3]._id,
      title: 'Zone 2 Training Run',
      startAt: daysOffset(1, 7),
      endAt: daysOffset(1, 8),
      category: 'Fitness',
      color: '#10b981',
    },
    {
      userId,
      title: 'System Design Mock Interview',
      startAt: daysOffset(3, 18),
      endAt: daysOffset(3, 19),
      category: 'Career',
      color: '#f59e0b',
    },
  ]);

  // 5. Notes
  await Note.insertMany([
    {
      userId,
      goalId: careerGoal._id,
      taskId: tasks[0]._id,
      title: 'LifeOS Architecture & Cache Invalidation Rules',
      contentHtml:
        '<p><strong>Core Principle:</strong> Use cache-aside in Redis for high-read dashboard &amp; analytics endpoints, and invalidate user-scoped keys on every mutation.</p><ul><li>Dashboard TTL: 90s</li><li>Analytics TTL: 180s</li><li>Fallback cleanly to MongoDB if Redis is unreachable</li></ul>',
      plainText:
        'Core Principle: Use cache-aside in Redis for high-read dashboard & analytics endpoints, and invalidate user-scoped keys on every mutation. Dashboard TTL: 90s Analytics TTL: 180s Fallback cleanly to MongoDB if Redis is unreachable',
      category: 'Architecture',
      tags: ['redis', 'system-design'],
      isPinned: true,
      version: 2,
    },
    {
      userId,
      goalId: fitnessGoal._id,
      title: 'Half Marathon Pacing Plan',
      contentHtml:
        '<p>Target pace: 5:35 min/km average. Keep heart rate in Zone 2 during weekday runs and practice hydration every 5 km on Sunday long runs.</p>',
      plainText:
        'Target pace: 5:35 min/km average. Keep heart rate in Zone 2 during weekday runs and practice hydration every 5 km on Sunday long runs.',
      category: 'Fitness',
      tags: ['running', 'training'],
      isPinned: false,
      version: 1,
    },
    {
      userId,
      title: 'MongoDB Aggregation Tips',
      contentHtml:
        '<p>Always place <strong>$match</strong> on indexed fields (<code>userId</code>, <code>occurredAt</code>) at the start of the pipeline before <code>$group</code> or <code>$lookup</code>.</p>',
      plainText:
        'Always place $match on indexed fields (userId, occurredAt) at the start of the pipeline before $group or $lookup.',
      category: 'Learning',
      tags: ['mongodb', 'performance'],
      isPinned: false,
      version: 1,
    },
  ]);

  // 6. Focus Sessions (over past 7 days)
  await FocusSession.insertMany([
    {
      userId,
      taskId: tasks[0]._id,
      label: 'Redis Cache-Aside Setup',
      mode: 'POMODORO',
      status: 'COMPLETED',
      plannedDurationSec: 3000,
      actualDurationSec: 3000,
      startedAt: daysOffset(0, 9),
      endedAt: daysOffset(0, 10),
    },
    {
      userId,
      taskId: tasks[6]._id,
      label: 'Kanban DnD Polish',
      mode: 'POMODORO',
      status: 'COMPLETED',
      plannedDurationSec: 1500,
      actualDurationSec: 1500,
      startedAt: daysOffset(-1, 11),
      endedAt: daysOffset(-1, 12),
    },
    {
      userId,
      taskId: tasks[5]._id,
      label: 'Mongoose Schema Indexing',
      mode: 'CUSTOM',
      status: 'COMPLETED',
      plannedDurationSec: 3600,
      actualDurationSec: 3300,
      startedAt: daysOffset(-2, 14),
      endedAt: daysOffset(-2, 15),
    },
    {
      userId,
      label: 'System Design Reading',
      mode: 'POMODORO',
      status: 'COMPLETED',
      plannedDurationSec: 2700,
      actualDurationSec: 2700,
      startedAt: daysOffset(-4, 16),
      endedAt: daysOffset(-4, 17),
    },
    {
      userId,
      label: 'Algorithm Practice',
      mode: 'POMODORO',
      status: 'COMPLETED',
      plannedDurationSec: 1800,
      actualDurationSec: 1800,
      startedAt: daysOffset(-5, 10),
      endedAt: daysOffset(-5, 11),
    },
  ]);

  // 7. Finance Transactions & Budgets
  await Budget.insertMany([
    { userId, monthKey, category: 'Food', limitMinor: 50000, alertThresholdPct: 80, alertSent: false },
    { userId, monthKey, category: 'Cloud & Tools', limitMinor: 15000, alertThresholdPct: 80, alertSent: true },
    { userId, monthKey, category: 'Learning', limitMinor: 20000, alertThresholdPct: 80, alertSent: false },
  ]);

  await Transaction.insertMany([
    { userId, type: 'INCOME', amountMinor: 420000, category: 'Salary', description: 'Monthly Engineering Salary', paymentMethod: 'BANK_TRANSFER', occurredAt: daysOffset(-10) },
    { userId, type: 'INCOME', amountMinor: 65000, category: 'Freelance', description: 'API Performance Audit', paymentMethod: 'BANK_TRANSFER', occurredAt: daysOffset(-4) },
    { userId, type: 'EXPENSE', amountMinor: 18540, category: 'Food', description: 'Weekly Groceries & Produce', paymentMethod: 'CARD', occurredAt: daysOffset(-6) },
    { userId, type: 'EXPENSE', amountMinor: 12900, category: 'Cloud & Tools', description: 'Cloud Hosting & Redis Instance', paymentMethod: 'CARD', occurredAt: daysOffset(-5) },
    { userId, type: 'EXPENSE', amountMinor: 7900, category: 'Learning', description: 'Distributed Systems Course', paymentMethod: 'CARD', occurredAt: daysOffset(-3) },
    { userId, type: 'EXPENSE', amountMinor: 6450, category: 'Food', description: 'Team Lunch & Coffee', paymentMethod: 'UPI', occurredAt: daysOffset(-1) },
    { userId, type: 'EXPENSE', amountMinor: 4500, category: 'Fitness', description: 'Running Socks & Electrolytes', paymentMethod: 'CARD', occurredAt: daysOffset(-2) },
  ]);

  // 8. Private Journal Entries
  await JournalEntry.insertMany([
    {
      userId,
      dateKey: todayKey,
      title: 'Strong focus morning on caching & workers',
      content:
        'Shipped the Redis cache invalidation layer cleanly and kept distractions off for 50 minutes straight. Feeling steady momentum toward the capstone launch.',
      mood: 'PRODUCTIVE',
      reflectionType: 'DAILY',
      tags: ['focus', 'engineering'],
    },
    {
      userId,
      dateKey: addDaysToDateKey(todayKey, -2),
      title: '10 km run milestone hit',
      content:
        'Legs felt light at km 8 and maintained steady breathing throughout. Consistent morning mobility is definitely paying off.',
      mood: 'HAPPY',
      reflectionType: 'DAILY',
      tags: ['running', 'health'],
    },
    {
      userId,
      dateKey: addDaysToDateKey(todayKey, -5),
      title: 'Weekly Review — Trim scope, protect deep work',
      content:
        'Too many context switches mid-afternoon. Next week I will batch code reviews after 4 PM and reserve mornings for architecture tasks.',
      mood: 'NEUTRAL',
      reflectionType: 'WEEKLY',
      tags: ['weekly-review'],
    },
  ]);

  // 9. Notifications & Activity Logs
  await Notification.insertMany([
    {
      userId,
      type: 'BUDGET_THRESHOLD',
      title: 'Budget Alert: Cloud & Tools',
      message: `You have reached 86% of your ${monthKey} Cloud & Tools budget (129.00 / 150.00).`,
      entityType: 'BUDGET',
      isRead: false,
      dedupeKey: `demo:budget:${userId}:${monthKey}`,
    },
    {
      userId,
      type: 'TASK_OVERDUE',
      title: 'Overdue Task: Audit monthly SaaS subscriptions',
      message: '"Audit monthly SaaS subscriptions" passed its due date.',
      entityType: 'TASK',
      entityId: tasks[4]._id,
      isRead: false,
      dedupeKey: `demo:overdue:${userId}:${todayKey}`,
    },
    {
      userId,
      type: 'FOCUS_COMPLETED',
      title: 'Focus Session Complete',
      message: 'Logged 50 minutes on "Redis Cache-Aside Setup".',
      entityType: 'FOCUS_SESSION',
      isRead: true,
      readAt: daysOffset(0, 10),
      dedupeKey: `demo:focus:${userId}:${todayKey}`,
    },
  ]);

  await ActivityLog.insertMany([
    { userId, action: 'FOCUS_COMPLETED', entityType: 'FOCUS_SESSION', summary: 'Completed 50m focus session (Redis Cache-Aside Setup)', createdAt: daysOffset(0, 10) },
    { userId, action: 'HABIT_COMPLETED', entityType: 'HABIT', summary: `Completed habit "Deep Coding (1 hr)" (${todayKey})`, createdAt: daysOffset(0, 9) },
    { userId, action: 'TASK_COMPLETED', entityType: 'TASK', summary: 'Completed task "Read Clean Architecture chapters 12-14"', createdAt: daysOffset(-1, 19) },
    { userId, action: 'TASK_COMPLETED', entityType: 'TASK', summary: 'Completed task "Build Kanban drag-and-drop task board"', createdAt: daysOffset(-2, 15) },
    { userId, action: 'JOURNAL_CREATED', entityType: 'JOURNAL', summary: 'Wrote journal entry "10 km run milestone hit"', createdAt: daysOffset(-2, 10) },
  ]);

  await safeCacheDelByPrefix(cacheKeys.userPrefix(String(userId)));
  return { user, seeded: true };
}

if (require.main === module) {
  const reset = process.argv.includes('--reset');
  connectDB()
    .then(() => seedDemoData({ reset }))
    .then(({ user, seeded }) => {
      logger.info(
        { email: user.email, seeded, reset },
        `Demo account ready (${DEMO_ACCOUNT.email} / ${DEMO_ACCOUNT.password})`
      );
      console.log(`LifeOS Demo Account Ready:\n  Email: ${DEMO_ACCOUNT.email}\n  Password: ${DEMO_ACCOUNT.password}\n  Seeded new data: ${seeded}`);
      return disconnectDB();
    })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = {
  DEMO_ACCOUNT,
  seedDemoData,
};
