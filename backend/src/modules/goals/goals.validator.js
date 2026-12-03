const { z } = require('zod');
const { GOAL_CATEGORIES, GOAL_STATUSES } = require('./goal.model');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');

const createGoalSchema = {
  body: z
    .object({
      title: z.string().trim().min(2).max(160),
      description: z.string().trim().max(2000).optional(),
      category: z.enum(GOAL_CATEGORIES).default('PERSONAL_DEV'),
      status: z.enum(GOAL_STATUSES).default('IN_PROGRESS'),
      startDate: z.coerce.date().optional(),
      targetDate: z.coerce.date(),
      milestones: z
        .array(
          z.object({
            title: z.string().trim().min(1).max(160),
            description: z.string().trim().max(1000).optional(),
            dueDate: z.coerce.date().optional().nullable(),
          })
        )
        .max(50)
        .optional(),
    })
    .refine(
      (data) => !data.startDate || data.targetDate >= data.startDate,
      { message: 'Target date must be on or after start date', path: ['targetDate'] }
    ),
};

const updateGoalSchema = {
  params: z.object({ id: objectId }),
  body: z
    .object({
      title: z.string().trim().min(2).max(160).optional(),
      description: z.string().trim().max(2000).optional(),
      category: z.enum(GOAL_CATEGORIES).optional(),
      status: z.enum(GOAL_STATUSES).optional(),
      startDate: z.coerce.date().optional(),
      targetDate: z.coerce.date().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, 'At least one field is required'),
};

const goalIdParamSchema = {
  params: z.object({ id: objectId }),
};

const listGoalsSchema = {
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    status: z.enum(GOAL_STATUSES).optional(),
    category: z.enum(GOAL_CATEGORIES).optional(),
    search: z.string().trim().max(100).optional(),
    sortBy: z.enum(['targetDate', 'createdAt', 'progressPercentage', 'title']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
};

module.exports = {
  createGoalSchema,
  updateGoalSchema,
  goalIdParamSchema,
  listGoalsSchema,
};
