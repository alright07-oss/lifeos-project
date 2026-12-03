const mongoose = require('mongoose');
const Goal = require('./goal.model');
const Milestone = require('../milestones/milestone.model');
const ApiError = require('../../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { runInTransaction } = require('../../utils/transaction');
const { safeCacheDelByPrefix } = require('../../config/redis');
const cacheKeys = require('../../utils/cacheKeys');
const { escapeRegex } = require('../../utils/regex');
const { logActivity } = require('../activity/activity.service');

async function invalidateGoalCaches(userId) {
  await Promise.all([
    safeCacheDelByPrefix(cacheKeys.dashboardPrefix(userId)),
    safeCacheDelByPrefix(cacheKeys.analyticsPrefix(userId)),
  ]);
}

async function recalculateGoalProgress(userId, goalId, session = null) {
  const goalQuery = Goal.findOne({ _id: goalId, userId });
  if (session) goalQuery.session(session);
  const goal = await goalQuery;
  if (!goal) return null;

  const msQuery = Milestone.find({ goalId, userId }).select('isCompleted');
  if (session) msQuery.session(session);
  const milestones = await msQuery.lean();

  let progress = 0;
  if (milestones.length > 0) {
    const completedCount = milestones.filter((m) => m.isCompleted).length;
    progress = Math.round((completedCount / milestones.length) * 100);
  } else if (mongoose.models.Task) {
    const Task = mongoose.model('Task');
    const taskQuery = Task.find({
      userId,
      goalId,
      isArchived: false,
      status: { $ne: 'CANCELLED' },
    }).select('status');
    if (session) taskQuery.session(session);
    const tasks = await taskQuery.lean();

    if (tasks.length > 0) {
      const doneCount = tasks.filter((t) => t.status === 'COMPLETED').length;
      progress = Math.round((doneCount / tasks.length) * 100);
    } else if (goal.status === 'COMPLETED') {
      progress = 100;
    }
  } else if (goal.status === 'COMPLETED') {
    progress = 100;
  }

  goal.progressPercentage = progress;
  if (progress === 100 && goal.status !== 'ARCHIVED') {
    goal.status = 'COMPLETED';
    if (!goal.completedAt) goal.completedAt = new Date();
  } else if (progress < 100 && goal.status === 'COMPLETED' && milestones.length > 0) {
    goal.status = 'IN_PROGRESS';
    goal.completedAt = null;
  }

  await goal.save(session ? { session } : undefined);
  return goal;
}

async function createGoal(userId, payload) {
  const created = await runInTransaction(async (session) => {
    const { milestones = [], ...goalData } = payload;
    const [goal] = await Goal.create(
      [
        {
          ...goalData,
          userId,
          progressPercentage: goalData.status === 'COMPLETED' ? 100 : 0,
        },
      ],
      session ? { session } : undefined
    );

    if (milestones.length > 0) {
      const msDocs = milestones.map((m, idx) => ({
        userId,
        goalId: goal._id,
        title: m.title,
        description: m.description || '',
        dueDate: m.dueDate || null,
        order: idx,
      }));
      await Milestone.insertMany(msDocs, session ? { session } : undefined);
    }

    await logActivity(
      {
        userId,
        action: 'GOAL_CREATED',
        entityType: 'GOAL',
        entityId: goal._id,
        summary: `Created goal "${goal.title}"`,
      },
      session
    );

    return goal;
  });

  await invalidateGoalCaches(userId);
  return getGoalById(userId, created._id);
}

async function listGoals(userId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { userId };

  if (query.status) filter.status = query.status;
  if (query.category) filter.category = query.category;
  if (query.search) {
    const safePattern = escapeRegex(query.search);
    filter.$or = [
      { title: { $regex: safePattern, $options: 'i' } },
      { description: { $regex: safePattern, $options: 'i' } },
    ];
  }

  const sortBy = query.sortBy || 'targetDate';
  const sortOrder = query.sortOrder === 'desc' ? -1 : 1;

  const [goals, total] = await Promise.all([
    Goal.find(filter)
      .sort({ [sortBy]: sortOrder, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Goal.countDocuments(filter),
  ]);

  const goalIds = goals.map((g) => g._id);
  const milestones = goalIds.length
    ? await Milestone.find({ userId, goalId: { $in: goalIds } })
        .sort({ order: 1, createdAt: 1 })
        .lean()
    : [];

  const msByGoal = new Map();
  for (const m of milestones) {
    const key = String(m.goalId);
    if (!msByGoal.has(key)) msByGoal.set(key, []);
    msByGoal.get(key).push(m);
  }

  const items = goals.map((g) => ({
    ...g,
    milestones: msByGoal.get(String(g._id)) || [],
  }));

  return {
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
}

async function getGoalById(userId, goalId) {
  const goal = await Goal.findOne({ _id: goalId, userId }).lean();
  if (!goal) throw ApiError.notFound('Goal not found');

  const [milestones, tasks] = await Promise.all([
    Milestone.find({ userId, goalId }).sort({ order: 1, createdAt: 1 }).lean(),
    mongoose.models.Task
      ? mongoose
          .model('Task')
          .find({ userId, goalId, isArchived: false })
          .select('title status priority dueDate estimatedMinutes actualMinutes')
          .sort({ dueDate: 1 })
          .lean()
      : Promise.resolve([]),
  ]);

  return {
    ...goal,
    milestones,
    tasks,
  };
}

async function updateGoal(userId, goalId, updates) {
  const goal = await Goal.findOne({ _id: goalId, userId });
  if (!goal) throw ApiError.notFound('Goal not found');

  const nextStart = updates.startDate || goal.startDate;
  const nextTarget = updates.targetDate || goal.targetDate;
  if (nextStart && nextTarget && nextTarget < nextStart) {
    throw ApiError.badRequest('Target date must be on or after start date');
  }

  Object.assign(goal, updates);
  if (updates.status === 'COMPLETED') {
    goal.completedAt = goal.completedAt || new Date();
  }
  await goal.save();
  await recalculateGoalProgress(userId, goalId);

  await logActivity({
    userId,
    action: 'GOAL_UPDATED',
    entityType: 'GOAL',
    entityId: goal._id,
    summary: `Updated goal "${goal.title}"`,
  });

  await invalidateGoalCaches(userId);
  return getGoalById(userId, goalId);
}

async function deleteGoal(userId, goalId) {
  await runInTransaction(async (session) => {
    const goal = await Goal.findOneAndDelete({ _id: goalId, userId }, session ? { session } : undefined);
    if (!goal) throw ApiError.notFound('Goal not found');

    await Milestone.deleteMany({ userId, goalId }, session ? { session } : undefined);
    if (mongoose.models.Task) {
      await mongoose
        .model('Task')
        .updateMany({ userId, goalId }, { $set: { goalId: null, milestoneId: null } }, session ? { session } : undefined);
    }
    if (mongoose.models.Note) {
      await mongoose
        .model('Note')
        .updateMany({ userId, goalId }, { $set: { goalId: null } }, session ? { session } : undefined);
    }
  });

  await invalidateGoalCaches(userId);
}

module.exports = {
  recalculateGoalProgress,
  createGoal,
  listGoals,
  getGoalById,
  updateGoal,
  deleteGoal,
};
