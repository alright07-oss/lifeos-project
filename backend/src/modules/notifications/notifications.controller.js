const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const notificationsService = require('./notifications.service');

const listNotifications = asyncHandler(async (req, res) => {
  const result = await notificationsService.listNotifications(req.user.id, req.query);
  return sendSuccess(res, {
    message: 'Notifications fetched successfully',
    data: {
      notifications: result.items,
      unreadCount: result.unreadCount,
    },
    meta: result.meta,
  });
});

const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationsService.markAsRead(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Notification marked as read',
    data: { notification },
  });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  const result = await notificationsService.markAllAsRead(req.user.id);
  return sendSuccess(res, {
    message: 'All notifications marked as read',
    data: result,
  });
});

const deleteNotification = asyncHandler(async (req, res) => {
  await notificationsService.deleteNotification(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Notification deleted successfully',
    data: {},
  });
});

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
