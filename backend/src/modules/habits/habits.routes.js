const express = require('express');
const controller = require('./habits.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  createHabitSchema,
  updateHabitSchema,
  habitIdSchema,
  listHabitsSchema,
  completeHabitSchema,
} = require('./habits.validator');

const router = express.Router();

router.use(requireAuth);

router.post('/', validate(createHabitSchema), controller.createHabit);
router.get('/', validate(listHabitsSchema), controller.listHabits);
router.get('/:id/stats', validate(habitIdSchema), controller.getHabitStats);
router.patch('/:id', validate(updateHabitSchema), controller.updateHabit);
router.delete('/:id', validate(habitIdSchema), controller.deleteHabit);
router.post('/:id/complete', validate(completeHabitSchema), controller.completeHabit);
router.delete('/:id/complete', validate(habitIdSchema), controller.uncompleteHabit);

module.exports = router;
