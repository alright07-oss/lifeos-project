const mongoose = require('mongoose');
const JournalEntry = require('./journalEntry.model');
const ApiError = require('../../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { getDateKeyInTimezone, addDaysToDateKey } = require('../../utils/date');
const { escapeRegex } = require('../../utils/regex');
const { logActivity } = require('../activity/activity.service');

async function createEntry(userId, payload, timezone = 'UTC') {
  const dateKey = payload.dateKey || getDateKeyInTimezone(new Date(), timezone);
  const entry = await JournalEntry.create({
    ...payload,
    userId,
    dateKey,
  });

  await logActivity({
    userId,
    action: 'JOURNAL_CREATED',
    entityType: 'JOURNAL',
    entityId: entry._id,
    summary: `Wrote journal entry "${entry.title}"`,
  });

  return entry;
}

async function listEntries(userId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { userId };

  if (query.mood) filter.mood = query.mood;
  if (query.reflectionType) filter.reflectionType = query.reflectionType;
  if (query.tag) filter.tags = query.tag;
  if (query.fromDateKey || query.toDateKey) {
    filter.dateKey = {};
    if (query.fromDateKey) filter.dateKey.$gte = query.fromDateKey;
    if (query.toDateKey) filter.dateKey.$lte = query.toDateKey;
  }
  if (query.search) {
    const safePattern = escapeRegex(query.search);
    filter.$or = [
      { title: { $regex: safePattern, $options: 'i' } },
      { content: { $regex: safePattern, $options: 'i' } },
      { tags: { $elemMatch: { $regex: safePattern, $options: 'i' } } },
    ];
  }

  const [items, total] = await Promise.all([
    JournalEntry.find(filter).sort({ dateKey: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    JournalEntry.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
}

async function getEntryById(userId, entryId) {
  const entry = await JournalEntry.findOne({ _id: entryId, userId }).lean();
  if (!entry) throw ApiError.notFound('Journal entry not found');
  return entry;
}

async function updateEntry(userId, entryId, updates) {
  const entry = await JournalEntry.findOneAndUpdate(
    { _id: entryId, userId },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!entry) throw ApiError.notFound('Journal entry not found');
  return entry;
}

async function deleteEntry(userId, entryId) {
  const deleted = await JournalEntry.findOneAndDelete({ _id: entryId, userId });
  if (!deleted) throw ApiError.notFound('Journal entry not found');
}

async function getReflectionSummary(userId, timezone = 'UTC') {
  const todayKey = getDateKeyInTimezone(new Date(), timezone);
  const weekStartKey = addDaysToDateKey(todayKey, -6);
  const monthStartKey = addDaysToDateKey(todayKey, -29);
  const uid = new mongoose.Types.ObjectId(userId);

  const [moodStats] = await JournalEntry.aggregate([
    { $match: { userId: uid, dateKey: { $gte: monthStartKey } } },
    {
      $facet: {
        weeklyMoods: [
          { $match: { dateKey: { $gte: weekStartKey } } },
          { $group: { _id: '$mood', count: { $sum: 1 } } },
        ],
        monthlyMoods: [{ $group: { _id: '$mood', count: { $sum: 1 } } }],
        weeklyEntriesCount: [
          { $match: { dateKey: { $gte: weekStartKey } } },
          { $count: 'count' },
        ],
        monthlyEntriesCount: [{ $count: 'count' }],
      },
    },
  ]);

  return {
    weeklyEntriesCount: moodStats?.weeklyEntriesCount?.[0]?.count || 0,
    monthlyEntriesCount: moodStats?.monthlyEntriesCount?.[0]?.count || 0,
    weeklyMoods: (moodStats?.weeklyMoods || []).map((m) => ({ mood: m._id, count: m.count })),
    monthlyMoods: (moodStats?.monthlyMoods || []).map((m) => ({ mood: m._id, count: m.count })),
  };
}

module.exports = {
  createEntry,
  listEntries,
  getEntryById,
  updateEntry,
  deleteEntry,
  getReflectionSummary,
};
