const { z } = require('zod');
const { TASK_STATUSES, TASK_PRIORITIES, RECURRENCE_FREQUENCIES } = require('./task.model');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');

const recurrenceSchema = z
  .object({
    frequency: z.enum(RECURRENCE_FREQUENCIES).default('NONE'),
    interval: z.coerce.number().int().min(1).max(365).default(1),
    endDate: z.coerce.date().optional().nullable(),
  })
  .optional();

const createTaskSchema = {
  body: z.object({
    title: z.string().trim().min(1, 'Task title is required').max(200),
    description: z.string().trim().max(4000).optional(),
    status: z.enum(TASK_STATUSES).default('TODO'),
    priority: z.enum(TASK_PRIORITIES).default('MEDIUM'),
    startDate: z.coerce.date().optional().nullable(),
    dueDate: z.coerce.date().optional().nullable(),
    category: z.string().trim().max(60).optional(),
    tags: z.array(z.string().trim().min(1).max(30)).max(15).optional(),
    subtasks: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(160),
          isCompleted: z.boolean().optional(),
        })
      )
      .max(50)
      .optional(),
    estimatedMinutes: z.coerce.number().min(0).max(10080).optional(),
    recurrence: recurrenceSchema,
    reminderAt: z.coerce.date().optional().nullable(),
    goalId: objectId.optional().nullable(),
    milestoneId: objectId.optional().nullable(),
    projectName: z.string().trim().max(80).optional(),
    position: z.coerce.number().int().min(0).optional(),
  }),
};

const updateTaskSchema = {
  params: z.object({ id: objectId }),
  body: z
    .object({
      title: z.string().trim().min(1).max(200).optional(),
      description: z.string().trim().max(4000).optional(),
      status: z.enum(TASK_STATUSES).optional(),
      priority: z.enum(TASK_PRIORITIES).optional(),
      startDate: z.coerce.date().optional().nullable(),
      dueDate: z.coerce.date().optional().nullable(),
      category: z.string().trim().max(60).optional(),
      tags: z.array(z.string().trim().min(1).max(30)).max(15).optional(),
      estimatedMinutes: z.coerce.number().min(0).max(10080).optional(),
      recurrence: recurrenceSchema,
      reminderAt: z.coerce.date().optional().nullable(),
      goalId: objectId.optional().nullable(),
      milestoneId: objectId.optional().nullable(),
      projectName: z.string().trim().max(80).optional(),
      isArchived: z.boolean().optional(),
      position: z.coerce.number().int().min(0).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, 'At least one field is required'),
};

const listTasksSchema = {
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    category: z.string().trim().optional(),
    tag: z.string().trim().optional(),
    goalId: objectId.optional(),
    projectName: z.string().trim().optional(),
    isArchived: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    overdue: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    dueFrom: z.coerce.date().optional(),
    dueTo: z.coerce.date().optional(),
    search: z.string().trim().max(100).optional(),
    sortBy: z.enum(['dueDate', 'priority', 'createdAt', 'updatedAt', 'position', 'title']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
};

const bulkUpdateTasksSchema = {
  body: z.object({
    taskIds: z.array(objectId).min(1).max(100),
    action: z.enum(['UPDATE', 'ARCHIVE', 'UNARCHIVE', 'DELETE']),
    updates: z
      .object({
        status: z.enum(TASK_STATUSES).optional(),
        priority: z.enum(TASK_PRIORITIES).optional(),
        category: z.string().trim().max(60).optional(),
      })
      .optional(),
  }),
};

const taskIdSchema = {
  params: z.object({ id: objectId }),
};

const addSubtaskSchema = {
  params: z.object({ id: objectId }),
  body: z.object({
    title: z.string().trim().min(1).max(160),
  }),
};

const updateSubtaskSchema = {
  params: z.object({ id: objectId, subtaskId: objectId }),
  body: z.object({
    title: z.string().trim().min(1).max(160).optional(),
    isCompleted: z.boolean().optional(),
  }),
};

const deleteSubtaskSchema = {
  params: z.object({ id: objectId, subtaskId: objectId }),
};

module.exports = {
  createTaskSchema,
  updateTaskSchema,
  listTasksSchema,
  bulkUpdateTasksSchema,
  taskIdSchema,
  addSubtaskSchema,
  updateSubtaskSchema,
  deleteSubtaskSchema,
};
