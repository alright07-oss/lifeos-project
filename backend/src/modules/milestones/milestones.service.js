const Milestone = require('./milestone.model');
const Goal = require('../goals/goal.model');
const { recalculateGoalProgress } = require('../goals/goals.service');
const ApiError = require('../../utils/ApiError');
const { runInTransaction } = require('../../utils/transaction');
const { safeCacheDelByPrefix } = require('../../config/redis');
const cacheKeys = require('../../utils/cacheKeys');
const { logActivity } = require('../activity/activity.service');

async function invalidateCaches(userId) {
  await Promise.all([
    safeCacheDelByPrefix(cacheKeys.dashboardPrefix(userId)),
    safeCacheDelByPrefix(cacheKeys.analyticsPrefix(userId)),
  ]);
}

async function createMilestone(userId, payload) {
  const milestone = await runInTransaction(async (session) => {
    const goalQuery = Goal.findOne({ _id: payload.goalId, userId });
    if (session) goalQuery.session(session);
    const goal = await goalQuery;
    if (!goal) throw ApiError.notFound('Associated goal not found');

    const countQuery = Milestone.countDocuments({ userId, goalId: goal._id });
    if (session) countQuery.session(session);
    const count = await countQuery;

    const [created] = await Milestone.create(
      [
        {
          userId,
          goalId: goal._id,
          title: payload.title,
          description: payload.description || '',
          dueDate: payload.dueDate || null,
          order: payload.order !== undefined ? payload.order : count,
        },
      ],
      session ? { session } : undefined
    );

    await recalculateGoalProgress(userId, goal._id, session);
    await logActivity(
      {
        userId,
        action: 'MILESTONE_CREATED',
        entityType: 'MILESTONE',
        entityId: created._id,
        summary: `Added milestone "${created.title}" to "${goal.title}"`,
      },
      session
    );

    return created;
  });

  await invalidateCaches(userId);
  return milestone;
}

async function listMilestones(userId, query = {}) {
  const filter = { userId };
  if (query.goalId) filter.goalId = query.goalId;
  return Milestone.find(filter).sort({ order: 1, createdAt: 1 }).lean();
}

async function updateMilestone(userId, milestoneId, updates) {
  const updated = await runInTransaction(async (session) => {
    const query = Milestone.findOne({ _id: milestoneId, userId });
    if (session) query.session(session);
    const milestone = await query;
    if (!milestone) throw ApiError.notFound('Milestone not found');

    if (updates.title !== undefined) milestone.title = updates.title;
    if (updates.description !== undefined) milestone.description = updates.description;
    if (updates.dueDate !== undefined) milestone.dueDate = updates.dueDate;
    if (updates.order !== undefined) milestone.order = updates.order;
    if (updates.isCompleted !== undefined) {
      milestone.isCompleted = updates.isCompleted;
      milestone.completedAt = updates.isCompleted ? new Date() : null;
    }

    await milestone.save(session ? { session } : undefined);
    const goal = await recalculateGoalProgress(userId, milestone.goalId, session);

    await logActivity(
      {
        userId,
        action: updates.isCompleted ? 'MILESTONE_COMPLETED' : 'MILESTONE_UPDATED',
        entityType: 'MILESTONE',
        entityId: milestone._id,
        summary: `${updates.isCompleted ? 'Completed' : 'Updated'} milestone "${milestone.title}"`,
      },
      session
    );

    return { milestone, goal };
  });

  await invalidateCaches(userId);
  return updated;
}

async function deleteMilestone(userId, milestoneId) {
  await runInTransaction(async (session) => {
    const milestone = await Milestone.findOneAndDelete(
      { _id: milestoneId, userId },
      session ? { session } : undefined
    );
    if (!milestone) throw ApiError.notFound('Milestone not found');

    await recalculateGoalProgress(userId, milestone.goalId, session);
  });

  await invalidateCaches(userId);
}

module.exports = {
  createMilestone,
  listMilestones,
  updateMilestone,
  deleteMilestone,
};
