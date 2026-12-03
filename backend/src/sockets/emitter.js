const { getRedisClient, isRedisReady } = require('../config/redis');
const logger = require('../config/logger');

const SOCKET_CHANNEL = 'lifeos:socket:events';
let ioInstance = null;

function setIO(io) {
  ioInstance = io;
}

function getIO() {
  return ioInstance;
}

async function emitToUser(userId, event, payload = {}) {
  const room = `user:${String(userId)}`;
  try {
    if (ioInstance) {
      ioInstance.to(room).emit(event, payload);
      return true;
    }

    // Cross-process bridge (e.g., BullMQ worker -> API Socket.IO server)
    if (isRedisReady()) {
      const client = getRedisClient();
      await client.publish(
        SOCKET_CHANNEL,
        JSON.stringify({ userId: String(userId), event, payload })
      );
      return true;
    }
  } catch (err) {
    logger.warn({ err: err.message, userId, event }, 'Failed to emit socket event');
  }
  return false;
}

module.exports = {
  SOCKET_CHANNEL,
  setIO,
  getIO,
  emitToUser,
};
