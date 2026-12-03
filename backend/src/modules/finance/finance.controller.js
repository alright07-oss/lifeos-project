const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const financeService = require('./finance.service');

const createTransaction = asyncHandler(async (req, res) => {
  const transaction = await financeService.createTransaction(
    req.user.id,
    req.body,
    req.user.timezone
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Transaction created successfully',
    data: { transaction },
  });
});

const listTransactions = asyncHandler(async (req, res) => {
  const result = await financeService.listTransactions(req.user.id, req.query);
  return sendSuccess(res, {
    message: 'Transactions fetched successfully',
    data: { transactions: result.items },
    meta: result.meta,
  });
});

const updateTransaction = asyncHandler(async (req, res) => {
  const transaction = await financeService.updateTransaction(
    req.user.id,
    req.params.id,
    req.body,
    req.user.timezone
  );
  return sendSuccess(res, {
    message: 'Transaction updated successfully',
    data: { transaction },
  });
});

const deleteTransaction = asyncHandler(async (req, res) => {
  await financeService.deleteTransaction(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Transaction deleted successfully',
    data: {},
  });
});

const upsertBudget = asyncHandler(async (req, res) => {
  const budget = await financeService.upsertBudget(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Budget saved successfully',
    data: { budget },
  });
});

const listBudgets = asyncHandler(async (req, res) => {
  const budgets = await financeService.listBudgets(
    req.user.id,
    req.query.monthKey,
    req.user.timezone
  );
  return sendSuccess(res, {
    message: 'Budgets fetched successfully',
    data: { budgets },
  });
});

const deleteBudget = asyncHandler(async (req, res) => {
  await financeService.deleteBudget(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Budget deleted successfully',
    data: {},
  });
});

const getSummary = asyncHandler(async (req, res) => {
  const summary = await financeService.getMonthlySummary(
    req.user.id,
    req.query.monthKey,
    req.user.timezone
  );
  return sendSuccess(res, {
    message: 'Monthly financial summary fetched',
    data: summary,
  });
});

module.exports = {
  createTransaction,
  listTransactions,
  updateTransaction,
  deleteTransaction,
  upsertBudget,
  listBudgets,
  deleteBudget,
  getSummary,
};
