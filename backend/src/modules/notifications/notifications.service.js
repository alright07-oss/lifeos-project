const Notification = require('./notification.model');
const ApiError = require('../../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { emitToUser } = require('../../sockets/emitter');

async function createNotification({
  userId,
  type,
  title,
  message,
  entityType = null,
  entityId = null,
  dedupeKey = undefined,
}) {
  try {
    const doc = {
      userId,
      type,
      title,
      message,
      entityType,
      entityId,
    };
    if (dedupeKey) {
      doc.dedupeKey = dedupeKey;
    }

    const notification = await Notification.create(doc);
    await emitToUser(userId, 'notification:new', { notification });
    return notification;
  } catch (err) {
    // Idempotent skip if dedupeKey already exists
    if (err.code === 11000 && dedupeKey) {
      return null;
    }
    throw err;
  }
}

async function listNotifications(userId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { userId };
  if (query.isRead === 'true') filter.isRead = true;
  if (query.isRead === 'false') filter.isRead = false;

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId, isRead: false }),
  ]);

  return {
    items,
    unreadCount,
    meta: buildPaginationMeta(page, limit, total),
  };
}

async function markAsRead(userId, notificationId) {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  );
  if (!updated) throw ApiError.notFound('Notification not found');
  return updated;
}

async function markAllAsRead(userId) {
  const result = await Notification.updateMany(
    { userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { modifiedCount: result.modifiedCount };
}

async function deleteNotification(userId, notificationId) {
  const deleted = await Notification.findOneAndDelete({ _id: notificationId, userId });
  if (!deleted) throw ApiError.notFound('Notification not found');
}

module.exports = {
  createNotification,
  listNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
