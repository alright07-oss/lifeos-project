const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const calendarService = require('./calendar.service');

const createEvent = asyncHandler(async (req, res) => {
  const event = await calendarService.createEvent(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Calendar event created successfully',
    data: { event },
  });
});

const listEvents = asyncHandler(async (req, res) => {
  const result = await calendarService.listEvents(req.user.id, req.query);
  return sendSuccess(res, {
    message: 'Calendar events fetched successfully',
    data: result,
  });
});

const getUpcoming = asyncHandler(async (req, res) => {
  const events = await calendarService.getUpcomingEvents(req.user.id, req.query.limit);
  return sendSuccess(res, {
    message: 'Upcoming events fetched successfully',
    data: { events },
  });
});

const updateEvent = asyncHandler(async (req, res) => {
  const event = await calendarService.updateEvent(req.user.id, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Calendar event updated successfully',
    data: { event },
  });
});

const deleteEvent = asyncHandler(async (req, res) => {
  await calendarService.deleteEvent(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Calendar event deleted successfully',
    data: {},
  });
});

const scheduleTask = asyncHandler(async (req, res) => {
  const event = await calendarService.scheduleTask(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Task scheduled on calendar',
    data: { event },
  });
});

module.exports = {
  createEvent,
  listEvents,
  getUpcoming,
  updateEvent,
  deleteEvent,
  scheduleTask,
};
