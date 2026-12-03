const CalendarEvent = require('./calendarEvent.model');
const Task = require('../tasks/task.model');
const ApiError = require('../../utils/ApiError');
const { safeCacheDelByPrefix } = require('../../config/redis');
const cacheKeys = require('../../utils/cacheKeys');
const { logActivity } = require('../activity/activity.service');

async function invalidateCalendarCaches(userId) {
  await safeCacheDelByPrefix(cacheKeys.dashboardPrefix(userId));
}

async function createEvent(userId, payload) {
  if (payload.taskId) {
    const task = await Task.findOne({ _id: payload.taskId, userId }).select('_id').lean();
    if (!task) throw ApiError.notFound('Linked task not found');
  }

  const event = await CalendarEvent.create({
    ...payload,
    userId,
  });

  await logActivity({
    userId,
    action: 'EVENT_CREATED',
    entityType: 'CALENDAR_EVENT',
    entityId: event._id,
    summary: `Scheduled "${event.title}"`,
  });

  await invalidateCalendarCaches(userId);
  return event;
}

async function listEvents(userId, query = {}) {
  const filter = { userId };
  if (query.category) filter.category = query.category;

  if (query.start && query.end) {
    filter.startAt = { $lte: query.end };
    filter.endAt = { $gte: query.start };
  } else if (query.start) {
    filter.endAt = { $gte: query.start };
  } else if (query.end) {
    filter.startAt = { $lte: query.end };
  }

  const events = await CalendarEvent.find(filter)
    .sort({ startAt: 1 })
    .populate('taskId', 'title status priority')
    .lean();

  let taskDeadlines = [];
  if (query.includeTasks) {
    const taskFilter = {
      userId,
      isArchived: false,
      dueDate: { $ne: null },
      status: { $ne: 'CANCELLED' },
    };
    if (query.start || query.end) {
      taskFilter.dueDate = {};
      if (query.start) taskFilter.dueDate.$gte = query.start;
      if (query.end) taskFilter.dueDate.$lte = query.end;
    }
    taskDeadlines = await Task.find(taskFilter)
      .select('title status priority dueDate category')
      .lean();
  }

  return { events, taskDeadlines };
}

async function getUpcomingEvents(userId, limit = 10) {
  return CalendarEvent.find({
    userId,
    endAt: { $gte: new Date() },
  })
    .sort({ startAt: 1 })
    .limit(limit)
    .populate('taskId', 'title status priority')
    .lean();
}

async function updateEvent(userId, eventId, updates) {
  const event = await CalendarEvent.findOne({ _id: eventId, userId });
  if (!event) throw ApiError.notFound('Calendar event not found');

  if (updates.taskId) {
    const task = await Task.findOne({ _id: updates.taskId, userId }).select('_id').lean();
    if (!task) throw ApiError.notFound('Linked task not found');
  }

  const nextStart = updates.startAt || event.startAt;
  const nextEnd = updates.endAt || event.endAt;
  if (nextEnd < nextStart) {
    throw ApiError.badRequest('Event end time must be on or after start time');
  }

  if (updates.startAt && String(updates.startAt) !== String(event.startAt)) {
    event.reminderDispatchedAt = null;
  }

  Object.assign(event, updates);
  await event.save();
  await invalidateCalendarCaches(userId);
  return event;
}

async function deleteEvent(userId, eventId) {
  const deleted = await CalendarEvent.findOneAndDelete({ _id: eventId, userId });
  if (!deleted) throw ApiError.notFound('Calendar event not found');
  await invalidateCalendarCaches(userId);
}

async function scheduleTask(userId, { taskId, startAt, endAt, reminderMinutesBefore }) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw ApiError.notFound('Task not found');

  const event = await CalendarEvent.create({
    userId,
    taskId: task._id,
    title: task.title,
    description: task.description || '',
    startAt,
    endAt,
    category: task.category || 'Task',
    color: '#6366f1',
    reminderMinutesBefore,
  });

  if (!task.startDate) task.startDate = startAt;
  if (!task.dueDate) task.dueDate = endAt;
  await task.save();

  await invalidateCalendarCaches(userId);
  return event;
}

module.exports = {
  createEvent,
  listEvents,
  getUpcomingEvents,
  updateEvent,
  deleteEvent,
  scheduleTask,
};
