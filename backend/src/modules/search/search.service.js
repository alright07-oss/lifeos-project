const Task = require('../tasks/task.model');
const Goal = require('../goals/goal.model');
const Note = require('../notes/note.model');
const JournalEntry = require('../journal/journalEntry.model');
const CalendarEvent = require('../calendar/calendarEvent.model');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { escapeRegex } = require('../../utils/regex');

async function globalSearch(userId, query = {}) {
  const { q = '', type = 'ALL', category, status, from, to } = query;
  const { page, limit, skip } = parsePagination(query);
  const regex = q ? { $regex: escapeRegex(q), $options: 'i' } : null;

  const targetTypes =
    type === 'ALL' ? ['TASK', 'GOAL', 'NOTE', 'JOURNAL', 'EVENT'] : [type];

  const searches = [];

  if (targetTypes.includes('TASK')) {
    const f = { userId, isArchived: false };
    if (regex) f.$or = [{ title: regex }, { description: regex }, { tags: regex }];
    if (category) f.category = category;
    if (status) f.status = status;
    if (from || to) {
      f.dueDate = {};
      if (from) f.dueDate.$gte = new Date(from);
      if (to) f.dueDate.$lte = new Date(to);
    }
    searches.push(
      Task.find(f)
        .select('title description status priority category dueDate updatedAt')
        .sort({ updatedAt: -1 })
        .limit(30)
        .lean()
        .then((rows) => rows.map((r) => ({ ...r, entityType: 'TASK' })))
    );
  }

  if (targetTypes.includes('GOAL')) {
    const f = { userId };
    if (regex) f.$or = [{ title: regex }, { description: regex }];
    if (category) f.category = category;
    if (status) f.status = status;
    searches.push(
      Goal.find(f)
        .select('title description category status progressPercentage targetDate updatedAt')
        .sort({ updatedAt: -1 })
        .limit(20)
        .lean()
        .then((rows) => rows.map((r) => ({ ...r, entityType: 'GOAL' })))
    );
  }

  if (targetTypes.includes('NOTE')) {
    const f = { userId, isArchived: false };
    if (regex) f.$or = [{ title: regex }, { plainText: regex }, { tags: regex }];
    if (category) f.category = category;
    searches.push(
      Note.find(f)
        .select('title plainText category tags isPinned updatedAt')
        .sort({ updatedAt: -1 })
        .limit(20)
        .lean()
        .then((rows) => rows.map((r) => ({ ...r, entityType: 'NOTE' })))
    );
  }

  if (targetTypes.includes('JOURNAL')) {
    const f = { userId };
    if (regex) f.$or = [{ title: regex }, { content: regex }, { tags: regex }];
    searches.push(
      JournalEntry.find(f)
        .select('title content mood dateKey tags updatedAt')
        .sort({ dateKey: -1 })
        .limit(20)
        .lean()
        .then((rows) => rows.map((r) => ({ ...r, entityType: 'JOURNAL' })))
    );
  }

  if (targetTypes.includes('EVENT')) {
    const f = { userId };
    if (regex) f.$or = [{ title: regex }, { description: regex }];
    if (category) f.category = category;
    if (from || to) {
      f.startAt = {};
      if (from) f.startAt.$gte = new Date(from);
      if (to) f.startAt.$lte = new Date(to);
    }
    searches.push(
      CalendarEvent.find(f)
        .select('title description startAt endAt category updatedAt')
        .sort({ startAt: -1 })
        .limit(20)
        .lean()
        .then((rows) => rows.map((r) => ({ ...r, entityType: 'EVENT' })))
    );
  }

  const combined = (await Promise.all(searches)).flat();
  combined.sort((a, b) => new Date(b.updatedAt || b.startAt || 0) - new Date(a.updatedAt || a.startAt || 0));

  const total = combined.length;
  const paginated = combined.slice(skip, skip + limit);

  return {
    items: paginated,
    meta: buildPaginationMeta(page, limit, total),
  };
}

module.exports = { globalSearch };
