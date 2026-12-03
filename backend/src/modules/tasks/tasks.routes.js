const express = require('express');
const controller = require('./tasks.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  createTaskSchema,
  updateTaskSchema,
  listTasksSchema,
  bulkUpdateTasksSchema,
  taskIdSchema,
  addSubtaskSchema,
  updateSubtaskSchema,
  deleteSubtaskSchema,
} = require('./tasks.validator');

const router = express.Router();

router.use(requireAuth);

router.patch('/bulk', validate(bulkUpdateTasksSchema), controller.bulkUpdateTasks);
router.post('/', validate(createTaskSchema), controller.createTask);
router.get('/', validate(listTasksSchema), controller.listTasks);
router.get('/:id', validate(taskIdSchema), controller.getTask);
router.patch('/:id', validate(updateTaskSchema), controller.updateTask);
router.post('/:id/complete', validate(taskIdSchema), controller.completeTask);
router.post('/:id/duplicate', validate(taskIdSchema), controller.duplicateTask);
router.post('/:id/archive', validate(taskIdSchema), controller.archiveTask);
router.delete('/:id', validate(taskIdSchema), controller.deleteTask);

router.post('/:id/subtasks', validate(addSubtaskSchema), controller.addSubtask);
router.patch('/:id/subtasks/:subtaskId', validate(updateSubtaskSchema), controller.updateSubtask);
router.delete('/:id/subtasks/:subtaskId', validate(deleteSubtaskSchema), controller.deleteSubtask);

module.exports = router;
