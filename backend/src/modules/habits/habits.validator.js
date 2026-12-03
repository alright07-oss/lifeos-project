const { z } = require('zod');
const { FREQUENCY_TYPES } = require('./habit.model');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');
const dateKeyRegex = /^\d{4}-\d{2}-\d{2}$/;

const createHabitSchema = {
  body: z.object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(600).optional(),
    category: z.string().trim().max(50).optional(),
    frequencyType: z.enum(FREQUENCY_TYPES).default('DAILY'),
    customDays: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
    targetPerPeriod: z.coerce.number().int().min(1).max(7).optional(),
    reminderTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'reminderTime must be HH:mm')
      .optional()
      .nullable(),
    color: z.string().trim().max(20).optional(),
  }),
};

const updateHabitSchema = {
  params: z.object({ id: objectId }),
  body: z
    .object({
      title: z.string().trim().min(1).max(120).optional(),
      description: z.string().trim().max(600).optional(),
      category: z.string().trim().max(50).optional(),
      frequencyType: z.enum(FREQUENCY_TYPES).optional(),
      customDays: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
      targetPerPeriod: z.coerce.number().int().min(1).max(7).optional(),
      reminderTime: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'reminderTime must be HH:mm')
        .optional()
        .nullable(),
      color: z.string().trim().max(20).optional(),
      isPaused: z.boolean().optional(),
      isArchived: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, 'At least one field is required'),
};

const habitIdSchema = {
  params: z.object({ id: objectId }),
};

const listHabitsSchema = {
  query: z.object({
    isArchived: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    isPaused: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    dateKey: z.string().regex(dateKeyRegex).optional(),
  }),
};

const completeHabitSchema = {
  params: z.object({ id: objectId }),
  body: z
    .object({
      dateKey: z.string().regex(dateKeyRegex, 'dateKey must be YYYY-MM-DD').optional(),
      note: z.string().trim().max(300).optional(),
    })
    .optional(),
};

const createCompletionSchema = {
  body: z.object({
    habitId: objectId,
    dateKey: z.string().regex(dateKeyRegex, 'dateKey must be YYYY-MM-DD').optional(),
    note: z.string().trim().max(300).optional(),
  }),
};

const listCompletionsSchema = {
  query: z.object({
    habitId: objectId.optional(),
    fromDateKey: z.string().regex(dateKeyRegex).optional(),
    toDateKey: z.string().regex(dateKeyRegex).optional(),
  }),
};

const completionIdSchema = {
  params: z.object({ id: objectId }),
};

module.exports = {
  createHabitSchema,
  updateHabitSchema,
  habitIdSchema,
  listHabitsSchema,
  completeHabitSchema,
  createCompletionSchema,
  listCompletionsSchema,
  completionIdSchema,
};
