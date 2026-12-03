const express = require('express');
const controller = require('./finance.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  createTransactionSchema,
  updateTransactionSchema,
  listTransactionsSchema,
  upsertBudgetSchema,
  summaryQuerySchema,
  idParamSchema,
} = require('./finance.validator');

const router = express.Router();

router.use(requireAuth);

router.get('/summary', validate(summaryQuerySchema), controller.getSummary);
router.post('/transactions', validate(createTransactionSchema), controller.createTransaction);
router.get('/transactions', validate(listTransactionsSchema), controller.listTransactions);
router.patch('/transactions/:id', validate(updateTransactionSchema), controller.updateTransaction);
router.delete('/transactions/:id', validate(idParamSchema), controller.deleteTransaction);

router.post('/budgets', validate(upsertBudgetSchema), controller.upsertBudget);
router.get('/budgets', validate(summaryQuerySchema), controller.listBudgets);
router.delete('/budgets/:id', validate(idParamSchema), controller.deleteBudget);

module.exports = router;
