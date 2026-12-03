const mongoose = require('mongoose');
const Task = require('./task.model');
const Goal = require('../goals/goal.model');
const Milestone = require('../milestones/milestone.model');
const { recalculateGoalProgress } = require('../goals/goals.service');
const ApiError = require('../../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { computeNextRecurrenceDate } = require('../../utils/date');
const { escapeRegex } = require('../../utils/regex');
const { safeCacheDelByPrefix } = require('../../config/redis');
const cacheKeys = require('../../utils/cacheKeys');
const { emitToUser } = require('../../sockets/emitter');
const { logActivity } = require('../activity/activity.service');

async function invalidateTaskCaches(userId) {
  await Promise.all([
    safeCacheDelByPrefix(cacheKeys.dashboardPrefix(userId)),
    safeCacheDelByPrefix(cacheKeys.analyticsPrefix(userId)),
  ]);
}

async function verifyGoalAndMilestoneOwnership(userId, goalId, milestoneId) {
  if (goalId) {
    const goal = await Goal.findOne({ _id: goalId, userId }).select('_id').lean();
    if (!goal) throw ApiError.notFound('Referenced goal not found');
  }
  if (milestoneId) {
    const ms = await Milestone.findOne({ _id: milestoneId, userId }).select('_id goalId').lean();
    if (!ms) throw ApiError.notFound('Referenced milestone not found');
    if (goalId && String(ms.goalId) !== String(goalId)) {
      throw ApiError.badRequest('Milestone does not belong to the specified goal');
    }
  }
}

async function createNextRecurringTask(task) {
  if (!task.recurrence || task.recurrence.frequency === 'NONE') return null;

  const baseDate = task.dueDate || new Date();
  const nextDue = computeNextRecurrenceDate(baseDate, task.recurrence);
  if (!nextDue) return null;

  const nextStart = task.startDate
    ? new Date(nextDue.getTime() - (baseDate.getTime() - task.startDate.getTime()))
    : null;

  const nextTask = await Task.create({
    userId: task.userId,
    goalId: task.goalId,
    milestoneId: task.milestoneId,
    projectName: task.projectName,
    title: task.title,
    description: task.description,
    status: 'TODO',
    priority: task.priority,
    startDate: nextStart,
    dueDate: nextDue,
    category: task.category,
    tags: task.tags,
    subtasks: (task.subtasks || []).map((s) => ({ title: s.title, isCompleted: false })),
    estimatedMinutes: task.estimatedMinutes,
    recurrence: {
      frequency: task.recurrence.frequency,
      interval: task.recurrence.interval,
      endDate: task.recurrence.endDate,
      nextRunAt: computeNextRecurrenceDate(nextDue, task.recurrence),
      sourceTaskId: task.recurrence.sourceTaskId || task._id,
    },
    history: [{ field: 'created', fromValue: null, toValue: 'RECURRING_INSTANCE' }],
  });

  return nextTask;
}

async function createTask(userId, payload) {
  await verifyGoalAndMilestoneOwnership(userId, payload.goalId, payload.milestoneId);

  const recurrence = payload.recurrence
    ? {
        ...payload.recurrence,
        nextRunAt:
          payload.recurrence.frequency !== 'NONE'
            ? computeNextRecurrenceDate(payload.dueDate || new Date(), payload.recurrence)
            : null,
      }
    : undefined;

  const task = await Task.create({
    ...payload,
    userId,
    recurrence,
    completedAt: payload.status === 'COMPLETED' ? new Date() : null,
    history: [{ field: 'status', fromValue: null, toValue: payload.status || 'TODO' }],
  });

  if (task.goalId) {
    await recalculateGoalProgress(userId, task.goalId);
  }

  await logActivity({
    userId,
    action: 'TASK_CREATED',
    entityType: 'TASK',
    entityId: task._id,
    summary: `Created task "${task.title}"`,
  });

  await invalidateTaskCaches(userId);
  await emitToUser(userId, 'task:created', { task });

  return task;
}

async function listTasks(userId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    userId,
    isArchived: query.isArchived !== undefined ? query.isArchived : false,
  };

  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.category) filter.category = query.category;
  if (query.tag) filter.tags = query.tag;
  if (query.goalId) filter.goalId = query.goalId;
  if (query.projectName) filter.projectName = query.projectName;

  if (query.overdue) {
    filter.dueDate = { $lt: new Date() };
    filter.status = { $nin: ['COMPLETED', 'CANCELLED'] };
  } else if (query.dueFrom || query.dueTo) {
    filter.dueDate = {};
    if (query.dueFrom) filter.dueDate.$gte = query.dueFrom;
    if (query.dueTo) filter.dueDate.$lte = query.dueTo;
  }

  if (query.search) {
    const safePattern = escapeRegex(query.search);
    filter.$or = [
      { title: { $regex: safePattern, $options: 'i' } },
      { description: { $regex: safePattern, $options: 'i' } },
      { tags: { $elemMatch: { $regex: safePattern, $options: 'i' } } },
    ];
  }

  const sortBy = query.sortBy || 'createdAt';
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    Task.find(filter)
      .sort({ [sortBy]: sortOrder, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('goalId', 'title category')
      .lean(),
    Task.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
}

async function getTaskById(userId, taskId) {
  const task = await Task.findOne({ _id: taskId, userId })
    .populate('goalId', 'title category status progressPercentage')
    .lean();
  if (!task) throw ApiError.notFound('Task not found');
  return task;
}

async function updateTask(userId, taskId, updates) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw ApiError.notFound('Task not found');

  if (updates.goalId !== undefined || updates.milestoneId !== undefined) {
    await verifyGoalAndMilestoneOwnership(
      userId,
      updates.goalId !== undefined ? updates.goalId : task.goalId,
      updates.milestoneId !== undefined ? updates.milestoneId : task.milestoneId
    );
  }

  const previousGoalId = task.goalId ? String(task.goalId) : null;
  const wasCompleted = task.status === 'COMPLETED';
  const trackedFields = ['status', 'priority', 'dueDate', 'isArchived'];

  for (const field of trackedFields) {
    if (updates[field] !== undefined && String(updates[field]) !== String(task[field])) {
      task.history.push({
        field,
        fromValue: task[field],
        toValue: updates[field],
      });
    }
  }

  if (updates.reminderAt !== undefined && String(updates.reminderAt) !== String(task.reminderAt)) {
    task.reminderSentAt = null;
  }

  Object.assign(task, updates);

  if (updates.status === 'COMPLETED' && !wasCompleted) {
    task.completedAt = new Date();
  } else if (updates.status && updates.status !== 'COMPLETED') {
    task.completedAt = null;
  }

  if (updates.recurrence) {
    task.recurrence.nextRunAt =
      updates.recurrence.frequency !== 'NONE'
        ? computeNextRecurrenceDate(task.dueDate || new Date(), task.recurrence)
        : null;
  }

  await task.save();

  let recurringInstance = null;
  if (!wasCompleted && task.status === 'COMPLETED' && task.recurrence?.frequency !== 'NONE') {
    recurringInstance = await createNextRecurringTask(task);
  }

  if (previousGoalId) await recalculateGoalProgress(userId, previousGoalId);
  if (task.goalId && String(task.goalId) !== previousGoalId) {
    await recalculateGoalProgress(userId, task.goalId);
  }

  await logActivity({
    userId,
    action: task.status === 'COMPLETED' && !wasCompleted ? 'TASK_COMPLETED' : 'TASK_UPDATED',
    entityType: 'TASK',
    entityId: task._id,
    summary: `${task.status === 'COMPLETED' && !wasCompleted ? 'Completed' : 'Updated'} task "${task.title}"`,
  });

  await invalidateTaskCaches(userId);
  await emitToUser(userId, 'task:updated', { task });

  return { task, recurringInstance };
}

async function duplicateTask(userId, taskId) {
  const source = await Task.findOne({ _id: taskId, userId }).lean();
  if (!source) throw ApiError.notFound('Task not found');

  const duplicated = await Task.create({
    userId,
    goalId: source.goalId,
    milestoneId: source.milestoneId,
    projectName: source.projectName,
    title: `${source.title} (Copy)`,
    description: source.description,
    status: 'TODO',
    priority: source.priority,
    startDate: source.startDate,
    dueDate: source.dueDate,
    category: source.category,
    tags: source.tags,
    subtasks: (source.subtasks || []).map((s) => ({ title: s.title, isCompleted: false })),
    estimatedMinutes: source.estimatedMinutes,
    history: [{ field: 'duplicatedFrom', fromValue: source._id, toValue: 'NEW' }],
  });

  await invalidateTaskCaches(userId);
  return duplicated;
}

async function cleanupTaskReferences(userId, taskIds) {
  const ops = [];
  if (mongoose.models.CalendarEvent) {
    ops.push(
      mongoose.model('CalendarEvent').updateMany({ userId, taskId: { $in: taskIds } }, { $set: { taskId: null } })
    );
  }
  if (mongoose.models.Note) {
    ops.push(
      mongoose.model('Note').updateMany({ userId, taskId: { $in: taskIds } }, { $set: { taskId: null } })
    );
  }
  if (mongoose.models.FocusSession) {
    ops.push(
      mongoose.model('FocusSession').updateMany({ userId, taskId: { $in: taskIds } }, { $set: { taskId: null } })
    );
  }
  await Promise.all(ops);
}

async function deleteTask(userId, taskId) {
  const task = await Task.findOneAndDelete({ _id: taskId, userId });
  if (!task) throw ApiError.notFound('Task not found');

  await cleanupTaskReferences(userId, [task._id]);

  if (task.goalId) {
    await recalculateGoalProgress(userId, task.goalId);
  }

  await invalidateTaskCaches(userId);
  await emitToUser(userId, 'task:deleted', { taskId });
}

async function bulkUpdateTasks(userId, { taskIds, action, updates = {} }) {
  const filter = { _id: { $in: taskIds }, userId };
  const affectedTasks = await Task.find(filter).select('_id goalId').lean();
  const affectedGoalIds = Array.from(
    new Set(affectedTasks.map((t) => (t.goalId ? String(t.goalId) : null)).filter(Boolean))
  );

  let modifiedCount = 0;

  if (action === 'DELETE') {
    const res = await Task.deleteMany(filter);
    modifiedCount = res.deletedCount;
    if (affectedTasks.length) {
      await cleanupTaskReferences(userId, affectedTasks.map((t) => t._id));
    }
  } else if (action === 'ARCHIVE') {
    const res = await Task.updateMany(filter, { $set: { isArchived: true } });
    modifiedCount = res.modifiedCount;
  } else if (action === 'UNARCHIVE') {
    const res = await Task.updateMany(filter, { $set: { isArchived: false } });
    modifiedCount = res.modifiedCount;
  } else if (action === 'UPDATE') {
    const setFields = { ...updates };
    if (updates.status === 'COMPLETED') {
      setFields.completedAt = new Date();
    } else if (updates.status) {
      setFields.completedAt = null;
    }
    const res = await Task.updateMany(filter, { $set: setFields });
    modifiedCount = res.modifiedCount;
  }

  if (affectedGoalIds.length && (action === 'DELETE' || action === 'ARCHIVE' || action === 'UNARCHIVE' || updates.status)) {
    await Promise.all(affectedGoalIds.map((gid) => recalculateGoalProgress(userId, gid)));
  }

  await invalidateTaskCaches(userId);
  await emitToUser(userId, 'task:bulk_updated', { taskIds, action });
  return { modifiedCount };
}

async function addSubtask(userId, taskId, title) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw ApiError.notFound('Task not found');

  task.subtasks.push({ title, isCompleted: false });
  await task.save();
  await invalidateTaskCaches(userId);
  return task;
}

async function updateSubtask(userId, taskId, subtaskId, updates) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw ApiError.notFound('Task not found');

  const subtask = task.subtasks.id(subtaskId);
  if (!subtask) throw ApiError.notFound('Subtask not found');

  if (updates.title !== undefined) subtask.title = updates.title;
  if (updates.isCompleted !== undefined) {
    subtask.isCompleted = updates.isCompleted;
    subtask.completedAt = updates.isCompleted ? new Date() : null;
  }

  await task.save();
  await invalidateTaskCaches(userId);
  return task;
}

async function deleteSubtask(userId, taskId, subtaskId) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw ApiError.notFound('Task not found');

  const subtask = task.subtasks.id(subtaskId);
  if (!subtask) throw ApiError.notFound('Subtask not found');

  subtask.deleteOne();
  await task.save();
  await invalidateTaskCaches(userId);
  return task;
}

module.exports = {
  createTask,
  listTasks,
  getTaskById,
  updateTask,
  duplicateTask,
  deleteTask,
  bulkUpdateTasks,
  addSubtask,
  updateSubtask,
  deleteSubtask,
  createNextRecurringTask,
};
