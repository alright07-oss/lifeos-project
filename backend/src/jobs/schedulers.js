const { QUEUE_NAMES, getQueue } = require('./queues');
const env = require('../config/env');
const logger = require('../config/logger');

async function registerSchedulers() {
  if (!env.REDIS_ENABLED) return;

  const notificationQueue = getQueue(QUEUE_NAMES.NOTIFICATION);
  const recurringQueue = getQueue(QUEUE_NAMES.RECURRING_TASK);
  const analyticsQueue = getQueue(QUEUE_NAMES.ANALYTICS);
  const maintenanceQueue = getQueue(QUEUE_NAMES.MAINTENANCE);

  if (notificationQueue) {
    await notificationQueue.upsertJobScheduler(
      'reminder-scan-every-5m',
      { pattern: '*/5 * * * *' },
      { name: 'scan-reminders', data: {} }
    );
  }

  if (recurringQueue) {
    await recurringQueue.upsertJobScheduler(
      'recurring-task-scan-15m',
      { pattern: '*/15 * * * *' },
      { name: 'scan-recurring-tasks', data: {} }
    );
  }

  if (analyticsQueue) {
    await analyticsQueue.upsertJobScheduler(
      'daily-summary-hourly',
      { pattern: '0 * * * *' },
      { name: 'daily-summary-sweep', data: {} }
    );
    await analyticsQueue.upsertJobScheduler(
      'weekly-analytics-sunday',
      { pattern: '0 3 * * 0' },
      { name: 'weekly-analytics-precompute', data: {} }
    );
  }

  if (maintenanceQueue) {
    await maintenanceQueue.upsertJobScheduler(
      'maintenance-daily-cleanup',
      { pattern: '0 2 * * *' },
      { name: 'cleanup-expired-records', data: {} }
    );
  }

  logger.info('BullMQ repeatable job schedulers registered');
}

module.exports = {
  registerSchedulers,
};
