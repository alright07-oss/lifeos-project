const mongoose = require('mongoose');
const FocusSession = require('./focusSession.model');
const Task = require('../tasks/task.model');
const ApiError = require('../../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { acquireLock, releaseLock, safeCacheDelByPrefix } = require('../../config/redis');
const cacheKeys = require('../../utils/cacheKeys');
const { runInTransaction } = require('../../utils/transaction');
const { emitToUser } = require('../../sockets/emitter');
const { logActivity } = require('../activity/activity.service');
const { createNotification } = require('../notifications/notifications.service');

async function invalidateFocusCaches(userId) {
  await Promise.all([
    safeCacheDelByPrefix(cacheKeys.dashboardPrefix(userId)),
    safeCacheDelByPrefix(cacheKeys.analyticsPrefix(userId)),
  ]);
}

function computeElapsedSeconds(sessionDoc, now = new Date()) {
  const endRef = sessionDoc.status === 'PAUSED' && sessionDoc.pausedAt ? sessionDoc.pausedAt : now;
  const wallSec = Math.max(0, Math.round((endRef.getTime() - sessionDoc.startedAt.getTime()) / 1000));
  const netSec = Math.max(0, wallSec - (sessionDoc.pausedSec || 0));
  // Cap runaway unattended timers safely at max(planned * 2, 12 hours)
  const cap = Math.max(sessionDoc.plannedDurationSec * 2, 12 * 3600);
  return Math.min(netSec, cap);
}

async function getActiveSession(userId) {
  const session = await FocusSession.findOne({
    userId,
    status: { $in: ['ACTIVE', 'PAUSED'] },
  })
    .populate('taskId', 'title category priority')
    .lean();

  if (!session) return null;

  return {
    ...session,
    elapsedSec: computeElapsedSeconds(session),
  };
}

async function startSession(userId, payload) {
  const lockKey = cacheKeys.focusLock(userId);
  const lockToken = await acquireLock(lockKey, 5000);
  if (!lockToken) {
    throw ApiError.conflict('Another focus session operation is in progress');
  }

  try {
    const existing = await FocusSession.findOne({
      userId,
      status: { $in: ['ACTIVE', 'PAUSED'] },
    }).lean();

    if (existing) {
      throw ApiError.conflict('An active or paused focus session already exists');
    }

    let label = payload.label || 'Focus Session';
    if (payload.taskId) {
      const task = await Task.findOne({ _id: payload.taskId, userId }).select('title').lean();
      if (!task) throw ApiError.notFound('Linked task not found');
      if (!payload.label) label = task.title;
    }

    let created;
    try {
      created = await FocusSession.create({
        userId,
        taskId: payload.taskId || null,
        label,
        mode: payload.mode || 'POMODORO',
        status: 'ACTIVE',
        plannedDurationSec: Math.round(payload.plannedDurationMinutes * 60),
        breakDurationSec: Math.round((payload.breakDurationMinutes || 5) * 60),
        startedAt: new Date(),
      });
    } catch (err) {
      if (err.code === 11000) {
        throw ApiError.conflict('An active or paused focus session already exists');
      }
      throw err;
    }

    await emitToUser(userId, 'focus:started', { session: created });
    return created;
  } finally {
    await releaseLock(lockKey, lockToken);
  }
}

async function withFocusLock(userId, fn) {
  const lockKey = cacheKeys.focusLock(userId);
  const lockToken = await acquireLock(lockKey, 5000);
  if (!lockToken) {
    throw ApiError.conflict('Another focus session operation is in progress');
  }
  try {
    return await fn();
  } finally {
    await releaseLock(lockKey, lockToken);
  }
}

async function pauseSession(userId, sessionId) {
  return withFocusLock(userId, async () => {
    const session = await FocusSession.findOne({ _id: sessionId, userId });
    if (!session) throw ApiError.notFound('Focus session not found');
    if (session.status !== 'ACTIVE') {
      throw ApiError.badRequest('Only an active focus session can be paused');
    }

    session.status = 'PAUSED';
    session.pausedAt = new Date();
    await session.save();

    await emitToUser(userId, 'focus:paused', { session });
    return {
      ...session.toObject(),
      elapsedSec: computeElapsedSeconds(session),
    };
  });
}

async function resumeSession(userId, sessionId) {
  return withFocusLock(userId, async () => {
    const session = await FocusSession.findOne({ _id: sessionId, userId });
    if (!session) throw ApiError.notFound('Focus session not found');
    if (session.status !== 'PAUSED') {
      throw ApiError.badRequest('Only a paused focus session can be resumed');
    }

    const now = new Date();
    const pausedDeltaSec = session.pausedAt
      ? Math.max(0, Math.round((now.getTime() - session.pausedAt.getTime()) / 1000))
      : 0;

    session.pausedSec = (session.pausedSec || 0) + pausedDeltaSec;
    session.pausedAt = null;
    session.status = 'ACTIVE';
    await session.save();

    await emitToUser(userId, 'focus:resumed', { session });
    return {
      ...session.toObject(),
      elapsedSec: computeElapsedSeconds(session, now),
    };
  });
}

async function completeSession(userId, sessionId) {
  const completed = await withFocusLock(userId, () =>
    runInTransaction(async (dbSession) => {
      const query = FocusSession.findOne({ _id: sessionId, userId });
      if (dbSession) query.session(dbSession);
      const session = await query;

      if (!session) throw ApiError.notFound('Focus session not found');
      if (!['ACTIVE', 'PAUSED'].includes(session.status)) {
        throw ApiError.badRequest('Focus session is already closed');
      }

      const now = new Date();
      const actualDurationSec = computeElapsedSeconds(session, now);
      if (session.status === 'PAUSED' && session.pausedAt) {
        session.pausedSec += Math.max(0, Math.round((now.getTime() - session.pausedAt.getTime()) / 1000));
      }

      session.status = 'COMPLETED';
      session.actualDurationSec = actualDurationSec;
      session.pausedAt = null;
      session.endedAt = now;
      await session.save(dbSession ? { session: dbSession } : undefined);

      const addedMinutes = Math.max(1, Math.round(actualDurationSec / 60));
      if (session.taskId && actualDurationSec >= 30) {
        await Task.updateOne(
          { _id: session.taskId, userId },
          { $inc: { actualMinutes: addedMinutes } },
          dbSession ? { session: dbSession } : undefined
        );
      }

      await logActivity(
        {
          userId,
          action: 'FOCUS_COMPLETED',
          entityType: 'FOCUS_SESSION',
          entityId: session._id,
          summary: `Completed ${addedMinutes}m focus session (${session.label})`,
        },
        dbSession
      );

      return session;
    })
  );

  await invalidateFocusCaches(userId);
  await emitToUser(userId, 'focus:completed', { session: completed });
  await createNotification({
    userId,
    type: 'FOCUS_COMPLETED',
    title: 'Focus Session Complete',
    message: `Great work! Logged ${Math.round(completed.actualDurationSec / 60)} minutes on "${completed.label}".`,
    entityType: 'FOCUS_SESSION',
    entityId: completed._id,
    dedupeKey: `focus_done:${completed._id}`,
  });

  return completed;
}

async function cancelSession(userId, sessionId) {
  return withFocusLock(userId, async () => {
    const session = await FocusSession.findOne({ _id: sessionId, userId });
    if (!session) throw ApiError.notFound('Focus session not found');
    if (!['ACTIVE', 'PAUSED'].includes(session.status)) {
      throw ApiError.badRequest('Focus session is already closed');
    }

    session.status = 'CANCELLED';
    session.endedAt = new Date();
    session.actualDurationSec = computeElapsedSeconds(session);
    await session.save();

    await emitToUser(userId, 'focus:cancelled', { session });
    return session;
  });
}

async function listSessions(userId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { userId };
  if (query.taskId) filter.taskId = query.taskId;
  if (query.from || query.to) {
    filter.startedAt = {};
    if (query.from) filter.startedAt.$gte = query.from;
    if (query.to) filter.startedAt.$lte = query.to;
  }

  const [items, total] = await Promise.all([
    FocusSession.find(filter)
      .sort({ startedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('taskId', 'title category')
      .lean(),
    FocusSession.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
}

async function getFocusStats(userId) {
  const now = new Date();
  const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const sevenDaysAgo = new Date(startOfToday.getTime() - 6 * 86400000);
  const uid = new mongoose.Types.ObjectId(userId);

  const [summary] = await FocusSession.aggregate([
    { $match: { userId: uid, status: 'COMPLETED' } },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              totalSeconds: { $sum: '$actualDurationSec' },
              totalSessions: { $sum: 1 },
            },
          },
        ],
        today: [
          { $match: { startedAt: { $gte: startOfToday } } },
          {
            $group: {
              _id: null,
              todaySeconds: { $sum: '$actualDurationSec' },
              todaySessions: { $sum: 1 },
            },
          },
        ],
        weeklyDaily: [
          { $match: { startedAt: { $gte: sevenDaysAgo } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$startedAt' } },
              seconds: { $sum: '$actualDurationSec' },
              sessions: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ],
        byTask: [
          { $match: { taskId: { $ne: null } } },
          {
            $group: {
              _id: '$taskId',
              seconds: { $sum: '$actualDurationSec' },
              sessions: { $sum: 1 },
            },
          },
          { $sort: { seconds: -1 } },
          { $limit: 5 },
          {
            $lookup: {
              from: 'tasks',
              localField: '_id',
              foreignField: '_id',
              as: 'task',
            },
          },
          { $unwind: { path: '$task', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              taskId: '$_id',
              title: { $ifNull: ['$task.title', 'Deleted Task'] },
              minutes: { $round: [{ $divide: ['$seconds', 60] }, 0] },
              sessions: 1,
            },
          },
        ],
      },
    },
  ]);

  const totals = summary?.totals?.[0] || { totalSeconds: 0, totalSessions: 0 };
  const today = summary?.today?.[0] || { todaySeconds: 0, todaySessions: 0 };

  return {
    totalMinutes: Math.round(totals.totalSeconds / 60),
    totalSessions: totals.totalSessions,
    todayMinutes: Math.round(today.todaySeconds / 60),
    todaySessions: today.todaySessions,
    weeklyDaily: (summary?.weeklyDaily || []).map((d) => ({
      date: d._id,
      minutes: Math.round(d.seconds / 60),
      sessions: d.sessions,
    })),
    topTasks: summary?.byTask || [],
  };
}

module.exports = {
  getActiveSession,
  startSession,
  pauseSession,
  resumeSession,
  completeSession,
  cancelSession,
  listSessions,
  getFocusStats,
};
