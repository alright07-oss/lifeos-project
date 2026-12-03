const express = require('express');
const controller = require('./goals.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  createGoalSchema,
  updateGoalSchema,
  goalIdParamSchema,
  listGoalsSchema,
} = require('./goals.validator');

const router = express.Router();

router.use(requireAuth);

router.post('/', validate(createGoalSchema), controller.createGoal);
router.get('/', validate(listGoalsSchema), controller.listGoals);
router.get('/:id', validate(goalIdParamSchema), controller.getGoal);
router.patch('/:id', validate(updateGoalSchema), controller.updateGoal);
router.delete('/:id', validate(goalIdParamSchema), controller.deleteGoal);

module.exports = router;
