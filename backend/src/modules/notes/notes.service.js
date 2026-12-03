const Note = require('./note.model');
const Goal = require('../goals/goal.model');
const Task = require('../tasks/task.model');
const ApiError = require('../../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { safeCacheDelByPrefix } = require('../../config/redis');
const cacheKeys = require('../../utils/cacheKeys');
const { logActivity } = require('../activity/activity.service');
const { sanitizeHtml, stripHtml } = require('../../utils/sanitizeHtml');
const { escapeRegex } = require('../../utils/regex');

async function verifyLinks(userId, goalId, taskId) {
  if (goalId) {
    const g = await Goal.findOne({ _id: goalId, userId }).select('_id').lean();
    if (!g) throw ApiError.notFound('Linked goal not found');
  }
  if (taskId) {
    const t = await Task.findOne({ _id: taskId, userId }).select('_id').lean();
    if (!t) throw ApiError.notFound('Linked task not found');
  }
}

async function createNote(userId, payload) {
  await verifyLinks(userId, payload.goalId, payload.taskId);

  const safeHtml = sanitizeHtml(payload.contentHtml || '');
  const note = await Note.create({
    ...payload,
    userId,
    contentHtml: safeHtml,
    plainText: stripHtml(safeHtml),
    version: 1,
  });

  await logActivity({
    userId,
    action: 'NOTE_CREATED',
    entityType: 'NOTE',
    entityId: note._id,
    summary: `Created note "${note.title}"`,
  });

  await safeCacheDelByPrefix(cacheKeys.dashboardPrefix(userId));
  return note;
}

async function listNotes(userId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    userId,
    isArchived: query.isArchived !== undefined ? query.isArchived : false,
  };

  if (query.category) filter.category = query.category;
  if (query.tag) filter.tags = query.tag;
  if (query.goalId) filter.goalId = query.goalId;
  if (query.taskId) filter.taskId = query.taskId;
  if (query.isPinned !== undefined) filter.isPinned = query.isPinned;
  if (query.search) {
    const safePattern = escapeRegex(query.search);
    filter.$or = [
      { title: { $regex: safePattern, $options: 'i' } },
      { plainText: { $regex: safePattern, $options: 'i' } },
      { tags: { $elemMatch: { $regex: safePattern, $options: 'i' } } },
    ];
  }

  const [items, total] = await Promise.all([
    Note.find(filter)
      .sort({ isPinned: -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('goalId', 'title')
      .populate('taskId', 'title')
      .lean(),
    Note.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
}

async function getNoteById(userId, noteId) {
  const note = await Note.findOne({ _id: noteId, userId })
    .populate('goalId', 'title')
    .populate('taskId', 'title')
    .lean();
  if (!note) throw ApiError.notFound('Note not found');
  return note;
}

async function updateNote(userId, noteId, updates) {
  const { expectedVersion, ...fields } = updates;
  await verifyLinks(userId, fields.goalId, fields.taskId);

  if (fields.contentHtml !== undefined) {
    fields.contentHtml = sanitizeHtml(fields.contentHtml);
    fields.plainText = stripHtml(fields.contentHtml);
  }

  const query = { _id: noteId, userId };
  if (expectedVersion !== undefined) {
    query.version = expectedVersion;
  }

  const updated = await Note.findOneAndUpdate(
    query,
    {
      $set: fields,
      $inc: { version: 1 },
    },
    { new: true, runValidators: true }
  );

  if (!updated) {
    const existing = await Note.findOne({ _id: noteId, userId }).lean();
    if (!existing) {
      throw ApiError.notFound('Note not found');
    }
    throw ApiError.conflict('Note was modified elsewhere. Please reload latest version.', [
      { latestVersion: existing.version },
    ]);
  }

  return updated;
}

async function deleteNote(userId, noteId) {
  const deleted = await Note.findOneAndDelete({ _id: noteId, userId });
  if (!deleted) throw ApiError.notFound('Note not found');
}

module.exports = {
  createNote,
  listNotes,
  getNoteById,
  updateNote,
  deleteNote,
};
