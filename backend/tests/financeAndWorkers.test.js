const request = require('supertest');
const createApp = require('../src/app');
const Task = require('../src/modules/tasks/task.model');
const Notification = require('../src/modules/notifications/notification.model');
const { runReminderScan } = require('../src/workers/processors');

const app = createApp();

describe('Finance, Analytics, Dashboard & Background Workers', () => {
  it('handles decimal-safe finance calculations, budget alerts, dashboard, and analytics', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Finance Tester',
      email: 'finance@lifeos.dev',
      password: 'Password123',
      timezone: 'UTC',
    });
    const token = reg.body.data.accessToken;
    const monthKey = new Date().toISOString().slice(0, 7);

    // Budget $100 with 80% alert threshold
    const budgetRes = await request(app)
      .post('/api/v1/finance/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ monthKey, category: 'Dining', limit: 100, alertThresholdPct: 80 });
    expect(budgetRes.status).toBe(201);

    // Expense $85.55 -> triggers 86% alert notification
    const txRes = await request(app)
      .post('/api/v1/finance/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'EXPENSE', amount: 85.55, category: 'Dining', description: 'Team dinner' });
    expect(txRes.status).toBe(201);
    expect(txRes.body.data.transaction.amountMinor).toBe(8555);
    expect(txRes.body.data.transaction.amount).toBe(85.55);

    const notifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${token}`);
    expect(notifs.status).toBe(200);
    expect(notifs.body.data.unreadCount).toBe(1);
    expect(notifs.body.data.notifications[0].type).toBe('BUDGET_THRESHOLD');

    const dash = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${token}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.taskCounts).toBeDefined();

    const analytics = await request(app)
      .get('/api/v1/analytics?range=30d')
      .set('Authorization', `Bearer ${token}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.data.expenseTrends.length).toBeGreaterThanOrEqual(1);
  });

  it('processes overdue task reminders idempotently without duplicate notifications', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Worker Tester',
      email: 'worker@lifeos.dev',
      password: 'Password123',
    });
    const userId = reg.body.data.user.id;

    await Task.create({
      userId,
      title: 'Past Due Task',
      status: 'TODO',
      dueDate: new Date(Date.now() - 3600000),
    });

    const firstScan = await runReminderScan(new Date());
    expect(firstScan.createdCount).toBe(1);

    const secondScan = await runReminderScan(new Date());
    expect(secondScan.createdCount).toBe(0);

    const count = await Notification.countDocuments({ userId, type: 'TASK_OVERDUE' });
    expect(count).toBe(1);
  });
});
