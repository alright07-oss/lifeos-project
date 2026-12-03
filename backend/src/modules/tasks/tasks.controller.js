const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const tasksService = require('./tasks.service');

const createTask = asyncHandler(async (req, res) => {
  const task = await tasksService.createTask(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Task created successfully',
    data: { task },
  });
});

const listTasks = asyncHandler(async (req, res) => {
  const result = await tasksService.listTasks(req.user.id, req.query);
  return sendSuccess(res, {
    message: 'Tasks fetched successfully',
    data: { tasks: result.items },
    meta: result.meta,
  });
});

const getTask = asyncHandler(async (req, res) => {
  const task = await tasksService.getTaskById(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Task fetched successfully',
    data: { task },
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const result = await tasksService.updateTask(req.user.id, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Task updated successfully',
    data: result,
  });
});

const completeTask = asyncHandler(async (req, res) => {
  const result = await tasksService.updateTask(req.user.id, req.params.id, { status: 'COMPLETED' });
  return sendSuccess(res, {
    message: 'Task completed successfully',
    data: result,
  });
});

const duplicateTask = asyncHandler(async (req, res) => {
  const task = await tasksService.duplicateTask(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Task duplicated successfully',
    data: { task },
  });
});

const archiveTask = asyncHandler(async (req, res) => {
  const result = await tasksService.updateTask(req.user.id, req.params.id, { isArchived: true });
  return sendSuccess(res, {
    message: 'Task archived successfully',
    data: result,
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  await tasksService.deleteTask(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Task deleted successfully',
    data: {},
  });
});

const bulkUpdateTasks = asyncHandler(async (req, res) => {
  const result = await tasksService.bulkUpdateTasks(req.user.id, req.body);
  return sendSuccess(res, {
    message: 'Bulk operation completed successfully',
    data: result,
  });
});

const addSubtask = asyncHandler(async (req, res) => {
  const task = await tasksService.addSubtask(req.user.id, req.params.id, req.body.title);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Subtask added successfully',
    data: { task },
  });
});

const updateSubtask = asyncHandler(async (req, res) => {
  const task = await tasksService.updateSubtask(
    req.user.id,
    req.params.id,
    req.params.subtaskId,
    req.body
  );
  return sendSuccess(res, {
    message: 'Subtask updated successfully',
    data: { task },
  });
});

const deleteSubtask = asyncHandler(async (req, res) => {
  const task = await tasksService.deleteSubtask(req.user.id, req.params.id, req.params.subtaskId);
  return sendSuccess(res, {
    message: 'Subtask deleted successfully',
    data: { task },
  });
});

module.exports = {
  createTask,
  listTasks,
  getTask,
  updateTask,
  completeTask,
  duplicateTask,
  archiveTask,
  deleteTask,
  bulkUpdateTasks,
  addSubtask,
  updateSubtask,
  deleteSubtask,
};
