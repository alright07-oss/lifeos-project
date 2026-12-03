const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const milestonesService = require('./milestones.service');

const createMilestone = asyncHandler(async (req, res) => {
  const milestone = await milestonesService.createMilestone(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Milestone created successfully',
    data: { milestone },
  });
});

const listMilestones = asyncHandler(async (req, res) => {
  const milestones = await milestonesService.listMilestones(req.user.id, req.query);
  return sendSuccess(res, {
    message: 'Milestones fetched successfully',
    data: { milestones },
  });
});

const updateMilestone = asyncHandler(async (req, res) => {
  const result = await milestonesService.updateMilestone(req.user.id, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Milestone updated successfully',
    data: result,
  });
});

const deleteMilestone = asyncHandler(async (req, res) => {
  await milestonesService.deleteMilestone(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Milestone deleted successfully',
    data: {},
  });
});

module.exports = {
  createMilestone,
  listMilestones,
  updateMilestone,
  deleteMilestone,
};
