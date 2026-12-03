const { z } = require('zod');
const { TRANSACTION_TYPES, PAYMENT_METHODS } = require('./transaction.model');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');
const monthKeyRegex = /^\d{4}-\d{2}$/;

const createTransactionSchema = {
  body: z
    .object({
      type: z.enum(TRANSACTION_TYPES),
      amount: z.coerce.number().positive('Amount must be positive').optional(),
      amountMinor: z.coerce.number().int().positive().optional(),
      category: z.string().trim().min(1).max(60),
      description: z.string().trim().max(300).optional(),
      paymentMethod: z.enum(PAYMENT_METHODS).default('CARD'),
      occurredAt: z.coerce.date().optional(),
    })
    .refine((d) => d.amount !== undefined || d.amountMinor !== undefined, {
      message: 'Either amount or amountMinor is required',
      path: ['amount'],
    }),
};

const updateTransactionSchema = {
  params: z.object({ id: objectId }),
  body: z
    .object({
      type: z.enum(TRANSACTION_TYPES).optional(),
      amount: z.coerce.number().positive().optional(),
      amountMinor: z.coerce.number().int().positive().optional(),
      category: z.string().trim().min(1).max(60).optional(),
      description: z.string().trim().max(300).optional(),
      paymentMethod: z.enum(PAYMENT_METHODS).optional(),
      occurredAt: z.coerce.date().optional(),
    })
    .refine((d) => Object.keys(d).length > 0, 'At least one field is required'),
};

const listTransactionsSchema = {
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    type: z.enum(TRANSACTION_TYPES).optional(),
    category: z.string().trim().optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    monthKey: z.string().regex(monthKeyRegex).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  }),
};

const upsertBudgetSchema = {
  body: z
    .object({
      monthKey: z.string().regex(monthKeyRegex, 'monthKey must be YYYY-MM'),
      category: z.string().trim().min(1).max(60),
      limit: z.coerce.number().positive().optional(),
      limitMinor: z.coerce.number().int().positive().optional(),
      alertThresholdPct: z.coerce.number().min(1).max(100).default(80),
    })
    .refine((d) => d.limit !== undefined || d.limitMinor !== undefined, {
      message: 'Either limit or limitMinor is required',
      path: ['limit'],
    }),
};

const summaryQuerySchema = {
  query: z.object({
    monthKey: z.string().regex(monthKeyRegex).optional(),
  }),
};

const idParamSchema = {
  params: z.object({ id: objectId }),
};

module.exports = {
  createTransactionSchema,
  updateTransactionSchema,
  listTransactionsSchema,
  upsertBudgetSchema,
  summaryQuerySchema,
  idParamSchema,
};
