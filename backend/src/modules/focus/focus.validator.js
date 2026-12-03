const { z } = require('zod');
const { FOCUS_MODES } = require('./focusSession.model');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');

const startFocusSchema = {
  body: z.object({
    taskId: objectId.optional().nullable(),
    label: z.string().trim().max(160).optional(),
    mode: z.enum(FOCUS_MODES).default('POMODORO'),
    plannedDurationMinutes: z.coerce.number().min(1).max(480).default(25),
    breakDurationMinutes: z.coerce.number().min(1).max(60).default(5),
  }),
};

const sessionIdSchema = {
  params: z.object({ id: objectId }),
};

const listFocusSchema = {
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    taskId: objectId.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  }),
};

module.exports = {
  startFocusSchema,
  sessionIdSchema,
  listFocusSchema,
};
