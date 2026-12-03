const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const searchService = require('./search.service');

const search = asyncHandler(async (req, res) => {
  const result = await searchService.globalSearch(req.user.id, req.query);
  return sendSuccess(res, {
    message: 'Search results fetched',
    data: { results: result.items },
    meta: result.meta,
  });
});

module.exports = { search };
