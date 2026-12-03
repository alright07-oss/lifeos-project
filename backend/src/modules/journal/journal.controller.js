const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const journalService = require('./journal.service');

const createEntry = asyncHandler(async (req, res) => {
  const entry = await journalService.createEntry(req.user.id, req.body, req.user.timezone);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Journal entry created successfully',
    data: { entry },
  });
});

const listEntries = asyncHandler(async (req, res) => {
  const result = await journalService.listEntries(req.user.id, req.query);
  return sendSuccess(res, {
    message: 'Journal entries fetched successfully',
    data: { entries: result.items },
    meta: result.meta,
  });
});

const getEntry = asyncHandler(async (req, res) => {
  const entry = await journalService.getEntryById(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Journal entry fetched successfully',
    data: { entry },
  });
});

const updateEntry = asyncHandler(async (req, res) => {
  const entry = await journalService.updateEntry(req.user.id, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Journal entry updated successfully',
    data: { entry },
  });
});

const deleteEntry = asyncHandler(async (req, res) => {
  await journalService.deleteEntry(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Journal entry deleted successfully',
    data: {},
  });
});

const getReflections = asyncHandler(async (req, res) => {
  const summary = await journalService.getReflectionSummary(req.user.id, req.user.timezone);
  return sendSuccess(res, {
    message: 'Reflection summary fetched',
    data: summary,
  });
});

module.exports = {
  createEntry,
  listEntries,
  getEntry,
  updateEntry,
  deleteEntry,
  getReflections,
};
