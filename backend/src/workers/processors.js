const User = require('../modules/users/user.model');
const Task = require('../modules/tasks/task.model');
const Goal = require('../modules/goals/goal.model');
const Habit = require('../modules/habits/habit.model');
const HabitCompletion = require('../modules/habits/habitCompletion.model');
const CalendarEvent = require('../modules/calendar/calendarEvent.model');
const RefreshSession = require('../modules/auth/refreshSession.model');
const { createNotification } = require('../modules/notifications/notifications.service');
const { createNextRecurringTask } = require('../modules/tasks/tasks.service');
const { getAnalyticsOverview } = require('../modules/analytics/analytics.service');
const { sendMail } = require('../config/mailer');
const { getPartsInTimezone, getDateKeyInTimezone } = require('../utils/date');
const { enqueueEmail } = require('../jobs/queues');
const logger = require('../config/logger');

async function processEmailJob(job) {
  const { name, data } = job;
  if (name === 'verify-email') {
    return sendMail({
      to: data.to,
      subject: 'Verify your LifeOS email address',
      text: `Hi ${data.name},\n\nVerify your email by opening: ${data.verifyUrl}\n`,
      html: `<p>Hi ${data.name},</p><p>Click <a href="${data.verifyUrl}">here</a> to verify your LifeOS account.</p>`,
    });
  }
  if (name === 'reset-password') {
    return sendMail({
      to: data.to,
      subject: 'Reset your LifeOS password',
      text: `Hi ${data.name},\n\nReset your password at: ${data.resetUrl}\nThis link expires in 1 hour.`,
      html: `<p>Hi ${data.name},</p><p>Click <a href="${data.resetUrl}">here</a> to reset your password. This link expires in 1 hour.</p>`,
    });
  }
  if (name === 'notification-email') {
    return sendMail({
      to: data.to,
      subject: data.subject,
      text: data.text,
      html: data.html || `<p>${data.text}</p>`,
    });
  }
  if (name === 'daily-digest') {
    return sendMail({
      to: data.to,
      subject: `LifeOS Daily Summary (${data.dateKey})`,
      text: data.summaryText,
      html: data.summaryHtml,
    });
  }
  return null;
}

async function processNotificationJob(job) {
  if (job.name === 'dispatch-notification') {
    return createNotification(job.data);
  }
  if (job.name === 'scan-reminders') {
    return runReminderScan();
  }
  return null;
}

async function runReminderScan(now = new Date()) {
  let createdCount = 0;

  // 1. Task explicit reminderAt
  const dueReminders = await Task.find({
    isArchived: false,
    status: { $nin: ['COMPLETED', 'CANCELLED'] },
    reminderAt: { $ne: null, $lte: now },
    reminderSentAt: null,
  })
    .limit(200)
    .lean();

  for (const task of dueReminders) {
    const notif = await createNotification({
      userId: task.userId,
      type: 'TASK_DUE',
      title: `Task Reminder: ${task.title}`,
      message: task.dueDate
        ? `Scheduled reminder for "${task.title}" (due ${new Date(task.dueDate).toISOString().slice(0, 10)}).`
        : `Reminder for task "${task.title}".`,
      entityType: 'TASK',
      entityId: task._id,
      dedupeKey: `task_reminder:${task._id}:${task.reminderAt.toISOString()}`,
    });
    await Task.updateOne({ _id: task._id }, { $set: { reminderSentAt: now } });
    if (notif) createdCount += 1;
  }

  // 2. Overdue tasks
  const overdueTasks = await Task.find({
    isArchived: false,
    status: { $nin: ['COMPLETED', 'CANCELLED'] },
    dueDate: { $ne: null, $lt: now },
    overdueNotifiedAt: null,
  })
    .limit(200)
    .lean();

  for (const task of overdueTasks) {
    const dayKey = now.toISOString().slice(0, 10);
    const notif = await createNotification({
      userId: task.userId,
      type: 'TASK_OVERDUE',
      title: `Overdue Task: ${task.title}`,
      message: `"${task.title}" passed its due date.`,
      entityType: 'TASK',
      entityId: task._id,
      dedupeKey: `task_overdue:${task._id}:${dayKey}`,
    });
    await Task.updateOne({ _id: task._id }, { $set: { overdueNotifiedAt: now } });
    if (notif) createdCount += 1;
  }

  // 3. Upcoming Calendar Events
  const upcomingWindow = new Date(now.getTime() + 60 * 60 * 1000);
  const events = await CalendarEvent.find({
    startAt: { $gte: now, $lte: upcomingWindow },
    reminderDispatchedAt: null,
  })
    .limit(200)
    .lean();

  for (const ev of events) {
    const minutesUntil = Math.round((new Date(ev.startAt).getTime() - now.getTime()) / 60000);
    if (minutesUntil <= (ev.reminderMinutesBefore ?? 15)) {
      const notif = await createNotification({
        userId: ev.userId,
        type: 'CALENDAR_EVENT',
        title: `Upcoming Event: ${ev.title}`,
        message: `"${ev.title}" starts in ${Math.max(0, minutesUntil)} minutes.`,
        entityType: 'CALENDAR_EVENT',
        entityId: ev._id,
        dedupeKey: `cal_event:${ev._id}:${new Date(ev.startAt).toISOString()}`,
      });
      await CalendarEvent.updateOne({ _id: ev._id }, { $set: { reminderDispatchedAt: now } });
      if (notif) createdCount += 1;
    }
  }

  // 4. Goal deadlines within 24 hours
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const nearGoals = await Goal.find({
    status: { $in: ['NOT_STARTED', 'IN_PROGRESS'] },
    targetDate: { $gte: now, $lte: tomorrow },
    deadlineReminderSentAt: null,
  })
    .limit(100)
    .lean();

  for (const goal of nearGoals) {
    const notif = await createNotification({
      userId: goal.userId,
      type: 'GOAL_DEADLINE',
      title: `Goal Deadline Approaching: ${goal.title}`,
      message: `Target date is within 24 hours (${goal.progressPercentage}% complete).`,
      entityType: 'GOAL',
      entityId: goal._id,
      dedupeKey: `goal_deadline:${goal._id}`,
    });
    await Goal.updateOne({ _id: goal._id }, { $set: { deadlineReminderSentAt: now } });
    if (notif) createdCount += 1;
  }

  // 5. Timezone-aware habit reminders (matches current hour:minute window)
  const habitsWithReminders = await Habit.find({
    isArchived: false,
    isPaused: false,
    reminderTime: { $ne: null },
  })
    .populate('userId', 'timezone email name preferences')
    .limit(500)
    .lean();

  for (const habit of habitsWithReminders) {
    if (!habit.userId) continue;
    const tz = habit.userId.timezone || 'UTC';
    const parts = getPartsInTimezone(now, tz);
    if (parts.timeKey === habit.reminderTime) {
      const done = await HabitCompletion.findOne({
        habitId: habit._id,
        dateKey: parts.dateKey,
      }).lean();
      if (!done) {
        const notif = await createNotification({
          userId: habit.userId._id,
          type: 'HABIT_REMINDER',
          title: `Habit Reminder: ${habit.title}`,
          message: `Time to complete "${habit.title}" and keep your ${habit.currentStreak}-day streak going!`,
          entityType: 'HABIT',
          entityId: habit._id,
          dedupeKey: `habit_rem:${habit._id}:${parts.dateKey}`,
        });
        if (notif) createdCount += 1;
      }
    }
  }

  return { createdCount };
}

async function processRecurringTaskJob(job) {
  if (job.name === 'scan-recurring-tasks') {
    const now = new Date();
    const dueRecurring = await Task.find({
      isArchived: false,
      'recurrence.frequency': { $ne: 'NONE' },
      'recurrence.nextRunAt': { $ne: null, $lte: now },
      status: 'COMPLETED',
    }).limit(100);

    let spawned = 0;
    for (const task of dueRecurring) {
      const created = await createNextRecurringTask(task);
      task.recurrence.nextRunAt = null;
      await task.save();
      if (created) spawned += 1;
    }
    return { spawned };
  }
  return null;
}

async function processAnalyticsJob(job) {
  const now = new Date();
  if (job.name === 'daily-summary-sweep') {
    const users = await User.find({ 'preferences.emailNotifications': true })
      .select('_id name email timezone preferences')
      .lean();

    let queued = 0;
    for (const user of users) {
      const parts = getPartsInTimezone(now, user.timezone || 'UTC');
      if (Number(parts.hour) === (user.preferences?.dailyDigestHour ?? 8) && Number(parts.minute) < 10) {
        const pendingCount = await Task.countDocuments({
          userId: user._id,
          isArchived: false,
          status: { $in: ['TODO', 'IN_PROGRESS', 'IN_REVIEW'] },
        });
        await enqueueEmail(
          'daily-digest',
          {
            to: user.email,
            dateKey: parts.dateKey,
            summaryText: `Good morning ${user.name}! You have ${pendingCount} pending tasks in LifeOS today.`,
            summaryHtml: `<p>Good morning <strong>${user.name}</strong>!</p><p>You have <strong>${pendingCount}</strong> pending tasks in LifeOS today.</p>`,
          },
          `digest:${user._id}:${parts.dateKey}`
        );
        queued += 1;
      }
    }
    return { queued };
  }

  if (job.name === 'weekly-analytics-precompute') {
    const users = await User.find({}).select('_id timezone').limit(500).lean();
    for (const user of users) {
      const dk = getDateKeyInTimezone(now, user.timezone || 'UTC');
      await getAnalyticsOverview(String(user._id), '30d', user.timezone || 'UTC');
      logger.debug({ userId: user._id, dateKey: dk }, 'Precomputed weekly analytics');
    }
    return { usersProcessed: users.length };
  }

  return null;
}

async function processMaintenanceJob() {
  const now = new Date();
  const expiredSessions = await RefreshSession.deleteMany({
    $or: [
      { expiresAt: { $lt: now } },
      { revokedAt: { $ne: null, $lt: new Date(now.getTime() - 30 * 86400000) } },
    ],
  });
  return { deletedSessions: expiredSessions.deletedCount };
}

module.exports = {
  processEmailJob,
  processNotificationJob,
  runReminderScan,
  processRecurringTaskJob,
  processAnalyticsJob,
  processMaintenanceJob,
};
