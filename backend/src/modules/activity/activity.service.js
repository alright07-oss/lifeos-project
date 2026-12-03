const ActivityLog = require('./activity.model');
const logger = require('../../config/logger');

async function logActivity({ userId, action, entityType, entityId, summary, metadata = {} }, session = null) {
  try {
    const doc = {
      userId,
      action,
      entityType,
      entityId,
      summary,
      metadata,
    };
    if (session) {
      await ActivityLog.create([doc], { session });
    } else {
      await ActivityLog.create(doc);
    }
  } catch (err) {
    logger.warn({ err: err.message, userId, action }, 'Failed to record activity log');
  }
}

async function getRecentActivity(userId, limit = 15) {
  return ActivityLog.find({ userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

module.exports = {
  logActivity,
  getRecentActivity,
};
