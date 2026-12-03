const request = require('supertest');
const createApp = require('../src/app');
const Task = require('../src/modules/tasks/task.model');
const RefreshSession = require('../src/modules/auth/refreshSession.model');
const { createNotification } = require('../src/modules/notifications/notifications.service');
const {
  processEmailJob,
  processRecurringTaskJob,
  processAnalyticsJob,
  processMaintenanceJob,
} = require('../src/workers/processors');

const app = createApp();

async function registerUser(email) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name: 'Coverage User',
    email,
    password: 'Password123',
    timezone: 'UTC',
  });
  return { token: res.body.data.accessToken, user: res.body.data.user };
}

describe('Complete Project Coverage: Health, Docs, Users, Tasks, Calendar, Journal, Search, Notifications & Workers', () => {
  it('exposes /health and OpenAPI /api-docs.json endpoints', async () => {
    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.success).toBe(true);
    expect(health.body.dependencies.mongodb).toBe('connected');

    const docs = await request(app).get('/api-docs.json');
    expect(docs.status).toBe(200);
    expect(docs.body.openapi).toBe('3.0.3');
    expect(docs.body.paths['/tasks']).toBeDefined();
  });

  it('supports full Tasks lifecycle: subtasks, duplicate, archive, bulk update, and filtering', async () => {
    const { token } = await registerUser('tasks-full@lifeos.dev');

    const created = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Master Testing', priority: 'HIGH', category: 'Engineering', tags: ['qa'] });
    expect(created.status).toBe(201);
    const taskId = created.body.data.task._id;

    // Subtasks CRUD
    const subAdd = await request(app)
      .post(`/api/v1/tasks/${taskId}/subtasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Write unit tests' });
    expect(subAdd.status).toBe(201);
    const subtaskId = subAdd.body.data.task.subtasks[0]._id;

    const subToggle = await request(app)
      .patch(`/api/v1/tasks/${taskId}/subtasks/${subtaskId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isCompleted: true });
    expect(subToggle.status).toBe(200);
    expect(subToggle.body.data.task.subtasks[0].isCompleted).toBe(true);

    const subDel = await request(app)
      .delete(`/api/v1/tasks/${taskId}/subtasks/${subtaskId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(subDel.status).toBe(200);
    expect(subDel.body.data.task.subtasks).toHaveLength(0);

    // Duplicate & Bulk
    const dup = await request(app)
      .post(`/api/v1/tasks/${taskId}/duplicate`)
      .set('Authorization', `Bearer ${token}`);
    expect(dup.status).toBe(201);
    const dupId = dup.body.data.task._id;

    const bulk = await request(app)
      .patch('/api/v1/tasks/bulk')
      .set('Authorization', `Bearer ${token}`)
      .send({ taskIds: [taskId, dupId], action: 'UPDATE', updates: { priority: 'URGENT' } });
    expect(bulk.status).toBe(200);
    expect(bulk.body.data.modifiedCount).toBe(2);

    const filtered = await request(app)
      .get('/api/v1/tasks?priority=URGENT&tag=qa')
      .set('Authorization', `Bearer ${token}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.tasks).toHaveLength(2);
  });

  it('supports Calendar events, task scheduling, range validation, and deadline feeds', async () => {
    const { token } = await registerUser('calendar@lifeos.dev');

    // Invalid endAt < startAt
    const invalid = await request(app)
      .post('/api/v1/calendar')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Invalid Event',
        startAt: '2026-12-10T12:00:00.000Z',
        endAt: '2026-12-10T10:00:00.000Z',
      });
    expect(invalid.status).toBe(400);

    const taskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Architecture Review', dueDate: '2026-12-15T15:00:00.000Z' });
    const taskId = taskRes.body.data.task._id;

    const scheduled = await request(app)
      .post('/api/v1/calendar/schedule-task')
      .set('Authorization', `Bearer ${token}`)
      .send({
        taskId,
        startAt: '2026-12-15T14:00:00.000Z',
        endAt: '2026-12-15T15:00:00.000Z',
      });
    expect(scheduled.status).toBe(201);
    const eventId = scheduled.body.data.event._id;

    const list = await request(app)
      .get('/api/v1/calendar?includeTasks=true')
      .set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.data.events).toHaveLength(1);
    expect(list.body.data.taskDeadlines).toHaveLength(1);

    const del = await request(app)
      .delete(`/api/v1/calendar/${eventId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);
  });

  it('keeps Journal private, computes reflections, and powers Global Search', async () => {
    const userA = await registerUser('journal-a@lifeos.dev');
    const userB = await registerUser('journal-b@lifeos.dev');

    const jRes = await request(app)
      .post('/api/v1/journal')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Sprint Retrospective',
        content: 'Completed LifeOS modular backend architecture.',
        mood: 'PRODUCTIVE',
        tags: ['retro'],
      });
    expect(jRes.status).toBe(201);
    const entryId = jRes.body.data.entry._id;

    // Cross-user isolation
    const forbiddenRead = await request(app)
      .get(`/api/v1/journal/${entryId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(forbiddenRead.status).toBe(404);

    const reflections = await request(app)
      .get('/api/v1/journal/reflections')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(reflections.status).toBe(200);
    expect(reflections.body.data.weeklyEntriesCount).toBe(1);

    // Global search across modules
    await request(app)
      .post('/api/v1/notes')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'LifeOS Deployment Checklist', contentHtml: '<p>Docker + Render</p>' });

    const searchAll = await request(app)
      .get('/api/v1/search?q=LifeOS&type=ALL')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(searchAll.status).toBe(200);
    expect(searchAll.body.data.results.length).toBeGreaterThanOrEqual(2);
  });

  it('handles Notifications read/delete, Profile update, Account deletion, and Workers', async () => {
    const { token, user } = await registerUser('user-ops@lifeos.dev');

    await createNotification({
      userId: user.id,
      type: 'SYSTEM',
      title: 'Welcome to LifeOS',
      message: 'Your workspace is ready.',
    });

    const notifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${token}`);
    expect(notifs.status).toBe(200);
    expect(notifs.body.data.unreadCount).toBe(1);
    const notifId = notifs.body.data.notifications[0]._id;

    const markAll = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${token}`);
    expect(markAll.status).toBe(200);

    const delNotif = await request(app)
      .delete(`/api/v1/notifications/${notifId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delNotif.status).toBe(200);

    // Profile update & invalid timezone rejection
    const badTz = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ timezone: 'Mars/Olympus' });
    expect(badTz.status).toBe(400);

    const goodProfile = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated Name', timezone: 'Asia/Kolkata' });
    expect(goodProfile.status).toBe(200);
    expect(goodProfile.body.data.user.currency).toBeUndefined();

    // Background worker processors
    await Task.create({
      userId: user.id,
      title: 'Completed Recurring Task',
      status: 'COMPLETED',
      dueDate: new Date(),
      recurrence: { frequency: 'DAILY', interval: 1, nextRunAt: new Date(Date.now() - 1000) },
    });
    const recurResult = await processRecurringTaskJob({ name: 'scan-recurring-tasks' });
    expect(recurResult.spawned).toBe(1);

    await RefreshSession.create({
      userId: user.id,
      tokenHash: 'expired-hash-123',
      familyId: 'fam-1',
      expiresAt: new Date(Date.now() - 10000),
    });
    const maintResult = await processMaintenanceJob();
    expect(maintResult.deletedSessions).toBeGreaterThanOrEqual(1);

    const emailInfo = await processEmailJob({
      name: 'verify-email',
      data: { to: 'test@lifeos.dev', name: 'Test', verifyUrl: 'http://localhost/verify' },
    });
    expect(emailInfo).toBeDefined();

    const analyticsRes = await processAnalyticsJob({ name: 'weekly-analytics-precompute' });
    expect(analyticsRes.usersProcessed).toBeGreaterThanOrEqual(1);

    // Account deletion removes user and cascades owned documents
    const delAccount = await request(app)
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ password: 'Password123' });
    expect(delAccount.status).toBe(200);

    const remainingTasks = await Task.countDocuments({ userId: user.id });
    expect(remainingTasks).toBe(0);
  });
});
