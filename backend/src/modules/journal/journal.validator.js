const { z } = require('zod');
const { MOODS, REFLECTION_TYPES } = require('./journalEntry.model');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');
const dateKeyRegex = /^\d{4}-\d{2}-\d{2}$/;

const createJournalSchema = {
  body: z.object({
    dateKey: z.string().regex(dateKeyRegex, 'dateKey must be YYYY-MM-DD').optional(),
    title: z.string().trim().min(1).max(200),
    content: z.string().min(1).max(30000),
    mood: z.enum(MOODS).default('NEUTRAL'),
    reflectionType: z.enum(REFLECTION_TYPES).default('DAILY'),
    tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
  }),
};

const updateJournalSchema = {
  params: z.object({ id: objectId }),
  body: z
    .object({
      dateKey: z.string().regex(dateKeyRegex).optional(),
      title: z.string().trim().min(1).max(200).optional(),
      content: z.string().min(1).max(30000).optional(),
      mood: z.enum(MOODS).optional(),
      reflectionType: z.enum(REFLECTION_TYPES).optional(),
      tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
    })
    .refine((d) => Object.keys(d).length > 0, 'At least one field is required'),
};

const listJournalSchema = {
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    mood: z.enum(MOODS).optional(),
    reflectionType: z.enum(REFLECTION_TYPES).optional(),
    tag: z.string().trim().optional(),
    fromDateKey: z.string().regex(dateKeyRegex).optional(),
    toDateKey: z.string().regex(dateKeyRegex).optional(),
    search: z.string().trim().max(100).optional(),
  }),
};

const journalIdSchema = {
  params: z.object({ id: objectId }),
};

module.exports = {
  createJournalSchema,
  updateJournalSchema,
  listJournalSchema,
  journalIdSchema,
};
