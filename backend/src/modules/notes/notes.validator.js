const { z } = require('zod');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');

const createNoteSchema = {
  body: z.object({
    title: z.string().trim().min(1, 'Note title is required').max(200),
    contentHtml: z.string().max(100000).default(''),
    category: z.string().trim().max(60).optional(),
    tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
    isPinned: z.boolean().optional(),
    goalId: objectId.optional().nullable(),
    taskId: objectId.optional().nullable(),
  }),
};

const updateNoteSchema = {
  params: z.object({ id: objectId }),
  body: z
    .object({
      title: z.string().trim().min(1).max(200).optional(),
      contentHtml: z.string().max(100000).optional(),
      category: z.string().trim().max(60).optional(),
      tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
      isPinned: z.boolean().optional(),
      isArchived: z.boolean().optional(),
      goalId: objectId.optional().nullable(),
      taskId: objectId.optional().nullable(),
      expectedVersion: z.coerce.number().int().min(1).optional(),
    })
    .refine((d) => Object.keys(d).length > 0, 'At least one field is required'),
};

const listNotesSchema = {
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    category: z.string().trim().optional(),
    tag: z.string().trim().optional(),
    goalId: objectId.optional(),
    taskId: objectId.optional(),
    isArchived: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    isPinned: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    search: z.string().trim().max(100).optional(),
  }),
};

const noteIdSchema = {
  params: z.object({ id: objectId }),
};

module.exports = {
  createNoteSchema,
  updateNoteSchema,
  listNotesSchema,
  noteIdSchema,
};
