const { z } = require('zod');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');

const recurrenceSchema = z
  .object({
    frequency: z.enum(['NONE', 'DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']).default('NONE'),
    interval: z.coerce.number().int().min(1).max(365).default(1),
    endDate: z.coerce.date().optional().nullable(),
  })
  .optional();

const createEventSchema = {
  body: z
    .object({
      title: z.string().trim().min(1).max(200),
      description: z.string().trim().max(2000).optional(),
      taskId: objectId.optional().nullable(),
      startAt: z.coerce.date(),
      endAt: z.coerce.date(),
      allDay: z.boolean().default(false),
      category: z.string().trim().max(50).optional(),
      color: z.string().trim().max(20).optional(),
      location: z.string().trim().max(200).optional(),
      recurrence: recurrenceSchema,
      reminderMinutesBefore: z.coerce.number().int().min(0).max(10080).optional(),
    })
    .refine((d) => d.endAt >= d.startAt, {
      message: 'Event end time must be on or after start time',
      path: ['endAt'],
    }),
};

const updateEventSchema = {
  params: z.object({ id: objectId }),
  body: z
    .object({
      title: z.string().trim().min(1).max(200).optional(),
      description: z.string().trim().max(2000).optional(),
      taskId: objectId.optional().nullable(),
      startAt: z.coerce.date().optional(),
      endAt: z.coerce.date().optional(),
      allDay: z.boolean().optional(),
      category: z.string().trim().max(50).optional(),
      color: z.string().trim().max(20).optional(),
      location: z.string().trim().max(200).optional(),
      recurrence: recurrenceSchema,
      reminderMinutesBefore: z.coerce.number().int().min(0).max(10080).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, 'At least one field is required'),
};

const listEventsSchema = {
  query: z.object({
    start: z.coerce.date().optional(),
    end: z.coerce.date().optional(),
    category: z.string().trim().optional(),
    includeTasks: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
};

const scheduleTaskSchema = {
  body: z
    .object({
      taskId: objectId,
      startAt: z.coerce.date(),
      endAt: z.coerce.date(),
      reminderMinutesBefore: z.coerce.number().int().min(0).max(10080).default(15),
    })
    .refine((d) => d.endAt >= d.startAt, {
      message: 'End time must be on or after start time',
      path: ['endAt'],
    }),
};

const eventIdSchema = {
  params: z.object({ id: objectId }),
};

const upcomingEventsSchema = {
  query: z.object({
    limit: z.coerce.number().int().min(1).max(50).default(10),
  }),
};

module.exports = {
  createEventSchema,
  updateEventSchema,
  listEventsSchema,
  scheduleTaskSchema,
  eventIdSchema,
  upcomingEventsSchema,
};
