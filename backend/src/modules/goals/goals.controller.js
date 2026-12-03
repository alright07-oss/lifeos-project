const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const goalsService = require('./goals.service');

const createGoal = asyncHandler(async (req, res) => {
  const goal = await goalsService.createGoal(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Goal created successfully',
    data: { goal },
  });
});

const listGoals = asyncHandler(async (req, res) => {
  const result = await goalsService.listGoals(req.user.id, req.query);
  return sendSuccess(res, {
    message: 'Goals fetched successfully',
    data: { goals: result.items },
    meta: result.meta,
  });
});

const getGoal = asyncHandler(async (req, res) => {
  const goal = await goalsService.getGoalById(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Goal fetched successfully',
    data: { goal },
  });
});

const updateGoal = asyncHandler(async (req, res) => {
  const goal = await goalsService.updateGoal(req.user.id, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Goal updated successfully',
    data: { goal },
  });
});

const deleteGoal = asyncHandler(async (req, res) => {
  await goalsService.deleteGoal(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Goal deleted successfully',
    data: {},
  });
});

module.exports = {
  createGoal,
  listGoals,
  getGoal,
  updateGoal,
  deleteGoal,
};
