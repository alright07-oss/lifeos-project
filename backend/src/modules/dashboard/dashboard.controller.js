const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const dashboardService = require('./dashboard.service');

const getDashboard = asyncHandler(async (req, res) => {
  const summary = await dashboardService.getDashboardSummary(req.user.id, req.user.timezone);
  return sendSuccess(res, {
    message: 'Dashboard data fetched successfully',
    data: summary,
  });
});

module.exports = {
  getDashboard,
};
