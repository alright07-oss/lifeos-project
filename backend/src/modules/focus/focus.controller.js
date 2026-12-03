const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const focusService = require('./focus.service');

const getActive = asyncHandler(async (req, res) => {
  const session = await focusService.getActiveSession(req.user.id);
  return sendSuccess(res, {
    message: 'Active focus session fetched',
    data: { session },
  });
});

const getStats = asyncHandler(async (req, res) => {
  const stats = await focusService.getFocusStats(req.user.id);
  return sendSuccess(res, {
    message: 'Focus statistics fetched',
    data: stats,
  });
});

const listSessions = asyncHandler(async (req, res) => {
  const result = await focusService.listSessions(req.user.id, req.query);
  return sendSuccess(res, {
    message: 'Focus sessions fetched',
    data: { sessions: result.items },
    meta: result.meta,
  });
});

const startSession = asyncHandler(async (req, res) => {
  const session = await focusService.startSession(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Focus session started',
    data: { session },
  });
});

const pauseSession = asyncHandler(async (req, res) => {
  const session = await focusService.pauseSession(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Focus session paused',
    data: { session },
  });
});

const resumeSession = asyncHandler(async (req, res) => {
  const session = await focusService.resumeSession(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Focus session resumed',
    data: { session },
  });
});

const completeSession = asyncHandler(async (req, res) => {
  const session = await focusService.completeSession(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Focus session completed',
    data: { session },
  });
});

const cancelSession = asyncHandler(async (req, res) => {
  const session = await focusService.cancelSession(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Focus session cancelled',
    data: { session },
  });
});

module.exports = {
  getActive,
  getStats,
  listSessions,
  startSession,
  pauseSession,
  resumeSession,
  completeSession,
  cancelSession,
};
