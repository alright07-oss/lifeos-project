const http = require('http');
const env = require('./config/env');
const logger = require('./config/logger');
const { connectDB, disconnectDB } = require('./config/db');
const { initRedis, closeRedis } = require('./config/redis');
const { closeQueues } = require('./jobs/queues');
const { initSocketServer, closeSocketServer } = require('./sockets');
const createApp = require('./app');

let server;

async function startServer() {
  await connectDB();
  await initRedis();

  const app = createApp();
  server = http.createServer(app);
  await initSocketServer(server);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'LifeOS API server listening');
  });
}

async function gracefulShutdown(signal) {
  logger.info({ signal }, 'Received shutdown signal; draining LifeOS API...');
  try {
    await closeSocketServer();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closeQueues();
    await closeRedis();
    await disconnectDB();
    logger.info('Graceful shutdown complete');
    process.exit(0);
  } catch (err) {
    logger.error({ err }, 'Error during graceful shutdown');
    process.exit(1);
  }
}

if (require.main === module) {
  startServer().catch((err) => {
    logger.fatal({ err }, 'Failed to start LifeOS API server');
    process.exit(1);
  });

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => {
    logger.error({ reason }, 'Unhandled promise rejection');
  });
}


module.exports = { startServer, gracefulShutdown };
