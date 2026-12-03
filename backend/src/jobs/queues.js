const { Queue } = require('bullmq');
const { getBullMQConnection, isRedisReady } = require('../config/redis');
const env = require('../config/env');
const logger = require('../config/logger');

const QUEUE_NAMES = {
  NOTIFICATION: 'notificationQueue',
  EMAIL: 'emailQueue',
  RECURRING_TASK: 'recurringTaskQueue',
  ANALYTICS: 'analyticsQueue',
  MAINTENANCE: 'maintenanceQueue',
};

const DEFAULT_JOB_OPTIONS = {
  attempts: 5,
  backoff: {
    type: 'exponential',
    delay: 2000,
  },
  removeOnComplete: { count: 500, age: 24 * 3600 },
  removeOnFail: { count: 1000, age: 7 * 24 * 3600 },
};

const queues = {};

function getQueue(name) {
  if (!env.REDIS_ENABLED) return null;
  if (queues[name]) return queues[name];

  const connection = getBullMQConnection();
  if (!connection) return null;

  queues[name] = new Queue(name, {
    connection,
    defaultJobOptions: DEFAULT_JOB_OPTIONS,
  });

  queues[name].on('error', (err) => {
    logger.warn({ err: err.message, queue: name }, 'BullMQ queue error');
  });

  return queues[name];
}

async function enqueueJob(queueName, jobName, data = {}, options = {}) {
  try {
    if (!env.REDIS_ENABLED || !isRedisReady()) {
      logger.debug({ queueName, jobName }, 'Redis unavailable/disabled; skipping queue enqueue');
      return null;
    }
    const q = getQueue(queueName);
    if (!q) return null;
    return await q.add(jobName, data, {
      ...DEFAULT_JOB_OPTIONS,
      ...options,
    });
  } catch (err) {
    logger.warn({ err: err.message, queueName, jobName }, 'Failed to enqueue background job');
    return null;
  }
}

async function enqueueEmail(jobName, payload, jobId = undefined) {
  return enqueueJob(QUEUE_NAMES.EMAIL, jobName, payload, {
    attempts: 5,
    backoff: { type: 'exponential', delay: 5000 },
    ...(jobId ? { jobId } : {}),
  });
}

async function enqueueNotification(jobName, payload, jobId = undefined) {
  return enqueueJob(QUEUE_NAMES.NOTIFICATION, jobName, payload, {
    attempts: 5,
    backoff: { type: 'exponential', delay: 2000 },
    ...(jobId ? { jobId } : {}),
  });
}

async function enqueueRecurringTask(jobName, payload, jobId = undefined) {
  return enqueueJob(QUEUE_NAMES.RECURRING_TASK, jobName, payload, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    ...(jobId ? { jobId } : {}),
  });
}

async function enqueueAnalytics(jobName, payload, jobId = undefined) {
  return enqueueJob(QUEUE_NAMES.ANALYTICS, jobName, payload, {
    attempts: 3,
    backoff: { type: 'fixed', delay: 10000 },
    ...(jobId ? { jobId } : {}),
  });
}

async function closeQueues() {
  await Promise.all(
    Object.values(queues).map(async (q) => {
      try {
        await q.close();
      } catch {
        // ignore close errors
      }
    })
  );
}

module.exports = {
  QUEUE_NAMES,
  getQueue,
  enqueueJob,
  enqueueEmail,
  enqueueNotification,
  enqueueRecurringTask,
  enqueueAnalytics,
  closeQueues,
};
