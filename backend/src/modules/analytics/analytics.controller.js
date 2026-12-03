const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const analyticsService = require('./analytics.service');

const getOverview = asyncHandler(async (req, res) => {
  const data = await analyticsService.getAnalyticsOverview(
    req.user.id,
    req.query.range || '30d',
    req.user.timezone
  );
  return sendSuccess(res, {
    message: 'Analytics fetched successfully',
    data,
  });
});

module.exports = { getOverview };
