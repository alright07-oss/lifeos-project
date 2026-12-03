const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const logger = require('../config/logger');
const { createRedisClient } = require('../config/redis');
const { SOCKET_CHANNEL, setIO } = require('./emitter');

let pubClient = null;
let subClient = null;
let workerBridgeSub = null;

async function initSocketServer(httpServer) {
  const allowedOrigins = env.CLIENT_URL.split(',').map((s) => s.trim());

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  if (env.REDIS_ENABLED) {
    try {
      pubClient = createRedisClient();
      subClient = createRedisClient();
      workerBridgeSub = createRedisClient();

      await Promise.all([pubClient.connect(), subClient.connect(), workerBridgeSub.connect()]);
      io.adapter(createAdapter(pubClient, subClient));

      await workerBridgeSub.subscribe(SOCKET_CHANNEL);
      workerBridgeSub.on('message', (channel, raw) => {
        if (channel !== SOCKET_CHANNEL) return;
        try {
          const { userId, event, payload } = JSON.parse(raw);
          if (userId && event) {
            io.to(`user:${userId}`).emit(event, payload);
          }
        } catch (err) {
          logger.warn({ err: err.message }, 'Invalid worker socket bridge payload');
        }
      });

      logger.info('Socket.IO Redis adapter and worker bridge active');
    } catch (err) {
      logger.warn({ err: err.message }, 'Socket.IO Redis adapter unavailable; running single-node');
    }
  }

  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

      if (!token) {
        return next(new Error('Unauthorized: missing token'));
      }

      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
      if (!decoded || decoded.type !== 'access' || !decoded.sub) {
        return next(new Error('Unauthorized: invalid token'));
      }

      socket.userId = String(decoded.sub);
      return next();
    } catch {
      return next(new Error('Unauthorized: invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const privateRoom = `user:${socket.userId}`;
    socket.join(privateRoom);
    logger.debug({ userId: socket.userId, socketId: socket.id }, 'Socket connected');

    // Never allow subscribing to arbitrary rooms; only emit confirmation for own room
    socket.emit('connected', { userId: socket.userId });

    socket.on('disconnect', (reason) => {
      logger.debug({ userId: socket.userId, socketId: socket.id, reason }, 'Socket disconnected');
    });
  });

  setIO(io);
  return io;
}

async function closeSocketServer() {
  const io = require('./emitter').getIO();
  if (io) {
    await new Promise((resolve) => io.close(resolve));
    setIO(null);
  }
  for (const client of [pubClient, subClient, workerBridgeSub]) {
    if (client) {
      try {
        await client.quit();
      } catch {
        client.disconnect();
      }
    }
  }
  pubClient = null;
  subClient = null;
  workerBridgeSub = null;
}

module.exports = {
  initSocketServer,
  closeSocketServer,
};
