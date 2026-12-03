const { z } = require('zod');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');

const createMilestoneSchema = {
  body: z.object({
    goalId: objectId,
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(1000).optional(),
    dueDate: z.coerce.date().optional().nullable(),
    order: z.coerce.number().int().min(0).optional(),
  }),
};

const updateMilestoneSchema = {
  params: z.object({ id: objectId }),
  body: z
    .object({
      title: z.string().trim().min(1).max(160).optional(),
      description: z.string().trim().max(1000).optional(),
      isCompleted: z.boolean().optional(),
      dueDate: z.coerce.date().optional().nullable(),
      order: z.coerce.number().int().min(0).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, 'At least one field is required'),
};

const listMilestonesSchema = {
  query: z.object({
    goalId: objectId.optional(),
  }),
};

const milestoneIdSchema = {
  params: z.object({ id: objectId }),
};

module.exports = {
  createMilestoneSchema,
  updateMilestoneSchema,
  listMilestonesSchema,
  milestoneIdSchema,
};
