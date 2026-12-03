const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const habitsService = require('./habits.service');

const createHabit = asyncHandler(async (req, res) => {
  const habit = await habitsService.createHabit(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Habit created successfully',
    data: { habit },
  });
});

const listHabits = asyncHandler(async (req, res) => {
  const habits = await habitsService.listHabits(req.user.id, req.query, req.user.timezone);
  return sendSuccess(res, {
    message: 'Habits fetched successfully',
    data: { habits },
  });
});

const getHabitStats = asyncHandler(async (req, res) => {
  const stats = await habitsService.getHabitStats(req.user.id, req.params.id, req.user.timezone);
  return sendSuccess(res, {
    message: 'Habit statistics fetched successfully',
    data: stats,
  });
});

const updateHabit = asyncHandler(async (req, res) => {
  const habit = await habitsService.updateHabit(req.user.id, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Habit updated successfully',
    data: { habit },
  });
});

const deleteHabit = asyncHandler(async (req, res) => {
  await habitsService.deleteHabit(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Habit deleted successfully',
    data: {},
  });
});

const completeHabit = asyncHandler(async (req, res) => {
  const result = await habitsService.completeHabit(
    req.user.id,
    req.params.id,
    req.body || {},
    req.user.timezone
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Habit marked as completed',
    data: result,
  });
});

const uncompleteHabit = asyncHandler(async (req, res) => {
  const result = await habitsService.uncompleteHabit(
    req.user.id,
    req.params.id,
    req.query.dateKey,
    req.user.timezone
  );
  return sendSuccess(res, {
    message: 'Habit completion removed',
    data: result,
  });
});

const createCompletion = asyncHandler(async (req, res) => {
  const result = await habitsService.completeHabit(
    req.user.id,
    req.body.habitId,
    { dateKey: req.body.dateKey, note: req.body.note },
    req.user.timezone
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Habit completion recorded',
    data: result,
  });
});

const listCompletions = asyncHandler(async (req, res) => {
  const completions = await habitsService.listCompletions(req.user.id, req.query);
  return sendSuccess(res, {
    message: 'Habit completions fetched',
    data: { completions },
  });
});

const deleteCompletion = asyncHandler(async (req, res) => {
  await habitsService.deleteCompletionById(req.user.id, req.params.id, req.user.timezone);
  return sendSuccess(res, {
    message: 'Habit completion deleted',
    data: {},
  });
});

module.exports = {
  createHabit,
  listHabits,
  getHabitStats,
  updateHabit,
  deleteHabit,
  completeHabit,
  uncompleteHabit,
  createCompletion,
  listCompletions,
  deleteCompletion,
};
