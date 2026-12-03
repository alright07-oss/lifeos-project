const mongoose = require('mongoose');
const Transaction = require('./transaction.model');
const Budget = require('./budget.model');
const ApiError = require('../../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { getMonthKeyInTimezone } = require('../../utils/date');
const { safeCacheDelByPrefix } = require('../../config/redis');
const cacheKeys = require('../../utils/cacheKeys');
const { createNotification } = require('../notifications/notifications.service');
const { logActivity } = require('../activity/activity.service');

function toMinorUnits(amount, amountMinor) {
  if (amountMinor !== undefined) return Math.round(amountMinor);
  return Math.round(Number(amount) * 100);
}

function getMonthRangeUTC(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
  return { start, end };
}

function formatTransaction(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    ...obj,
    amount: Number((obj.amountMinor / 100).toFixed(2)),
  };
}

async function checkBudgetThreshold(userId, category, occurredAt, timezone = 'UTC') {
  const monthKey = getMonthKeyInTimezone(occurredAt, timezone);
  const budget = await Budget.findOne({ userId, monthKey, category });
  if (!budget || budget.alertSent) return;

  const { start, end } = getMonthRangeUTC(monthKey);
  const uid = new mongoose.Types.ObjectId(userId);
  const [agg] = await Transaction.aggregate([
    {
      $match: {
        userId: uid,
        type: 'EXPENSE',
        category,
        occurredAt: { $gte: start, $lte: end },
      },
    },
    { $group: { _id: null, totalMinor: { $sum: '$amountMinor' } } },
  ]);

  const spentMinor = agg?.totalMinor || 0;
  const pct = Math.round((spentMinor / budget.limitMinor) * 100);

  if (pct >= budget.alertThresholdPct) {
    budget.alertSent = true;
    await budget.save();

    await createNotification({
      userId,
      type: 'BUDGET_THRESHOLD',
      title: `Budget Alert: ${category}`,
      message: `You have reached ${pct}% of your ${monthKey} ${category} budget (${(spentMinor / 100).toFixed(2)} / ${(budget.limitMinor / 100).toFixed(2)}).`,
      entityType: 'BUDGET',
      entityId: budget._id,
      dedupeKey: `budget_alert:${budget._id}:${monthKey}`,
    });
  }
}

async function createTransaction(userId, payload, timezone = 'UTC') {
  const amountMinor = toMinorUnits(payload.amount, payload.amountMinor);
  const tx = await Transaction.create({
    userId,
    type: payload.type,
    amountMinor,
    category: payload.category,
    description: payload.description || '',
    paymentMethod: payload.paymentMethod || 'CARD',
    occurredAt: payload.occurredAt || new Date(),
  });

  if (tx.type === 'EXPENSE') {
    await checkBudgetThreshold(userId, tx.category, tx.occurredAt, timezone);
  }

  await logActivity({
    userId,
    action: 'TRANSACTION_RECORDED',
    entityType: 'TRANSACTION',
    entityId: tx._id,
    summary: `Recorded ${tx.type.toLowerCase()} of ${(tx.amountMinor / 100).toFixed(2)} (${tx.category})`,
  });

  await safeCacheDelByPrefix(cacheKeys.analyticsPrefix(userId));
  return formatTransaction(tx);
}

async function listTransactions(userId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { userId };

  if (query.type) filter.type = query.type;
  if (query.category) filter.category = query.category;
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;

  if (query.monthKey) {
    const { start, end } = getMonthRangeUTC(query.monthKey);
    filter.occurredAt = { $gte: start, $lte: end };
  } else if (query.from || query.to) {
    filter.occurredAt = {};
    if (query.from) filter.occurredAt.$gte = query.from;
    if (query.to) filter.occurredAt.$lte = query.to;
  }

  const [items, total] = await Promise.all([
    Transaction.find(filter).sort({ occurredAt: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    Transaction.countDocuments(filter),
  ]);

  return {
    items: items.map(formatTransaction),
    meta: buildPaginationMeta(page, limit, total),
  };
}

async function updateTransaction(userId, txId, updates, timezone = 'UTC') {
  const tx = await Transaction.findOne({ _id: txId, userId });
  if (!tx) throw ApiError.notFound('Transaction not found');

  if (updates.amount !== undefined || updates.amountMinor !== undefined) {
    tx.amountMinor = toMinorUnits(updates.amount, updates.amountMinor);
  }
  if (updates.type !== undefined) tx.type = updates.type;
  if (updates.category !== undefined) tx.category = updates.category;
  if (updates.description !== undefined) tx.description = updates.description;
  if (updates.paymentMethod !== undefined) tx.paymentMethod = updates.paymentMethod;
  if (updates.occurredAt !== undefined) tx.occurredAt = updates.occurredAt;

  await tx.save();

  if (tx.type === 'EXPENSE') {
    await checkBudgetThreshold(userId, tx.category, tx.occurredAt, timezone);
  }

  await safeCacheDelByPrefix(cacheKeys.analyticsPrefix(userId));
  return formatTransaction(tx);
}

async function deleteTransaction(userId, txId) {
  const deleted = await Transaction.findOneAndDelete({ _id: txId, userId });
  if (!deleted) throw ApiError.notFound('Transaction not found');
  await safeCacheDelByPrefix(cacheKeys.analyticsPrefix(userId));
}

async function upsertBudget(userId, payload) {
  const limitMinor = toMinorUnits(payload.limit, payload.limitMinor);
  const budget = await Budget.findOneAndUpdate(
    { userId, monthKey: payload.monthKey, category: payload.category },
    {
      $set: {
        limitMinor,
        alertThresholdPct: payload.alertThresholdPct || 80,
        alertSent: false,
      },
    },
    { upsert: true, new: true, runValidators: true }
  );
  return {
    ...budget.toObject(),
    limit: Number((budget.limitMinor / 100).toFixed(2)),
  };
}

async function listBudgets(userId, monthKey, timezone = 'UTC') {
  const targetMonth = monthKey || getMonthKeyInTimezone(new Date(), timezone);
  const { start, end } = getMonthRangeUTC(targetMonth);
  const uid = new mongoose.Types.ObjectId(userId);

  const [budgets, spendByCat] = await Promise.all([
    Budget.find({ userId, monthKey: targetMonth }).sort({ category: 1 }).lean(),
    Transaction.aggregate([
      {
        $match: {
          userId: uid,
          type: 'EXPENSE',
          occurredAt: { $gte: start, $lte: end },
        },
      },
      { $group: { _id: '$category', spentMinor: { $sum: '$amountMinor' } } },
    ]),
  ]);

  const spendMap = new Map(spendByCat.map((s) => [s._id, s.spentMinor]));

  return budgets.map((b) => {
    const spentMinor = spendMap.get(b.category) || 0;
    const utilizationPct = Math.round((spentMinor / b.limitMinor) * 100);
    return {
      ...b,
      limit: Number((b.limitMinor / 100).toFixed(2)),
      spentMinor,
      spent: Number((spentMinor / 100).toFixed(2)),
      remainingMinor: Math.max(0, b.limitMinor - spentMinor),
      utilizationPct,
    };
  });
}

async function deleteBudget(userId, budgetId) {
  const deleted = await Budget.findOneAndDelete({ _id: budgetId, userId });
  if (!deleted) throw ApiError.notFound('Budget not found');
}

async function getMonthlySummary(userId, monthKey, timezone = 'UTC') {
  const targetMonth = monthKey || getMonthKeyInTimezone(new Date(), timezone);
  const { start, end } = getMonthRangeUTC(targetMonth);
  const uid = new mongoose.Types.ObjectId(userId);

  const [totalsAgg, expenseByCategory, budgets] = await Promise.all([
    Transaction.aggregate([
      { $match: { userId: uid, occurredAt: { $gte: start, $lte: end } } },
      { $group: { _id: '$type', totalMinor: { $sum: '$amountMinor' }, count: { $sum: 1 } } },
    ]),
    Transaction.aggregate([
      { $match: { userId: uid, type: 'EXPENSE', occurredAt: { $gte: start, $lte: end } } },
      { $group: { _id: '$category', totalMinor: { $sum: '$amountMinor' }, count: { $sum: 1 } } },
      { $sort: { totalMinor: -1 } },
    ]),
    listBudgets(userId, targetMonth, timezone),
  ]);

  const incomeMinor = totalsAgg.find((t) => t._id === 'INCOME')?.totalMinor || 0;
  const expenseMinor = totalsAgg.find((t) => t._id === 'EXPENSE')?.totalMinor || 0;
  const netMinor = incomeMinor - expenseMinor;

  return {
    monthKey: targetMonth,
    incomeMinor,
    income: Number((incomeMinor / 100).toFixed(2)),
    expenseMinor,
    expense: Number((expenseMinor / 100).toFixed(2)),
    netMinor,
    net: Number((netMinor / 100).toFixed(2)),
    expenseByCategory: expenseByCategory.map((c) => ({
      category: c._id,
      totalMinor: c.totalMinor,
      total: Number((c.totalMinor / 100).toFixed(2)),
      count: c.count,
    })),
    budgets,
  };
}

module.exports = {
  createTransaction,
  listTransactions,
  updateTransaction,
  deleteTransaction,
  upsertBudget,
  listBudgets,
  deleteBudget,
  getMonthlySummary,
};
