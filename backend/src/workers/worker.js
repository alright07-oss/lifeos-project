const { Worker } = require('bullmq');
const env = require('../config/env');
const logger = require('../config/logger');
const { connectDB, disconnectDB } = require('../config/db');
const { initRedis, closeRedis, getBullMQConnection } = require('../config/redis');
const { QUEUE_NAMES, closeQueues } = require('../jobs/queues');
const { registerSchedulers } = require('../jobs/schedulers');
const {
  processEmailJob,
  processNotificationJob,
  processRecurringTaskJob,
  processAnalyticsJob,
  processMaintenanceJob,
} = require('./processors');

const workers = [];

function createWorker(queueName, processor, concurrency = 5) {
  const connection = getBullMQConnection();
  const worker = new Worker(queueName, processor, {
    connection,
    concurrency,
  });

  worker.on('completed', (job) => {
    logger.debug({ queue: queueName, jobId: job.id, name: job.name }, 'Job completed');
  });

  worker.on('failed', (job, err) => {
    logger.error(
      { queue: queueName, jobId: job?.id, name: job?.name, err: err.message },
      'Job failed'
    );
  });

  worker.on('error', (err) => {
    logger.error({ queue: queueName, err: err.message }, 'Worker error');
  });

  workers.push(worker);
  return worker;
}

async function startWorkers() {
  if (!env.REDIS_ENABLED) {
    logger.warn('REDIS_ENABLED=false; BullMQ workers require Redis to start.');
    return;
  }

  await connectDB();
  await initRedis();
  await registerSchedulers();

  createWorker(QUEUE_NAMES.EMAIL, processEmailJob, 5);
  createWorker(QUEUE_NAMES.NOTIFICATION, processNotificationJob, 5);
  createWorker(QUEUE_NAMES.RECURRING_TASK, processRecurringTaskJob, 2);
  createWorker(QUEUE_NAMES.ANALYTICS, processAnalyticsJob, 2);
  createWorker(QUEUE_NAMES.MAINTENANCE, processMaintenanceJob, 1);

  logger.info('LifeOS BullMQ workers started across 5 queues');
}

async function shutdown(signal) {
  logger.info({ signal }, 'Shutting down BullMQ workers gracefully...');
  await Promise.all(workers.map((w) => w.close()));
  await closeQueues();
  await closeRedis();
  await disconnectDB();
  process.exit(0);
}

if (require.main === module) {
  startWorkers().catch((err) => {
    logger.fatal({ err }, 'Failed to start BullMQ workers');
    process.exit(1);
  });

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = { startWorkers, shutdown };
