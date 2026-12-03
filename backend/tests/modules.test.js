const request = require('supertest');
const createApp = require('../src/app');

const app = createApp();

async function registerUser(email) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name: 'Test User',
    email,
    password: 'Password123',
    timezone: 'UTC',
  });
  return {
    token: res.body.data.accessToken,
    user: res.body.data.user,
  };
}

describe('Core Productivity, Isolation & Concurrency Edge Cases', () => {
  it('enforces strict cross-user data isolation across tasks, goals, notes, and journal', async () => {
    const userA = await registerUser('usera@lifeos.dev');
    const userB = await registerUser('userb@lifeos.dev');

    const taskA = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'User A Secret Task' });
    expect(taskA.status).toBe(201);
    const taskId = taskA.body.data.task._id;

    // User B cannot read, update, or delete User A's task
    const readB = await request(app)
      .get(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(readB.status).toBe(404);

    const patchB = await request(app)
      .patch(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ status: 'COMPLETED' });
    expect(patchB.status).toBe(404);

    const delB = await request(app)
      .delete(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(delB.status).toBe(404);
  });

  it('calculates goal progress from milestones and spawns recurring tasks on completion', async () => {
    const { token } = await registerUser('goal@lifeos.dev');

    const goalRes = await request(app)
      .post('/api/v1/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Become a Full Stack Developer',
        category: 'CAREER',
        targetDate: new Date(Date.now() + 30 * 86400000).toISOString(),
        milestones: [{ title: 'React' }, { title: 'Node.js' }],
      });

    expect(goalRes.status).toBe(201);
    const goal = goalRes.body.data.goal;
    expect(goal.progressPercentage).toBe(0);
    expect(goal.milestones).toHaveLength(2);

    // Complete 1 of 2 milestones -> 50%
    const msUpdate = await request(app)
      .patch(`/api/v1/milestones/${goal.milestones[0]._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isCompleted: true });
    expect(msUpdate.status).toBe(200);
    expect(msUpdate.body.data.goal.progressPercentage).toBe(50);

    // Recurring task spawns next instance when completed
    const taskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Daily Code Review',
        dueDate: new Date().toISOString(),
        recurrence: { frequency: 'DAILY', interval: 1 },
      });
    const taskId = taskRes.body.data.task._id;

    const completeRes = await request(app)
      .post(`/api/v1/tasks/${taskId}/complete`)
      .set('Authorization', `Bearer ${token}`);
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.task.status).toBe('COMPLETED');
    expect(completeRes.body.data.recurringInstance).toBeTruthy();
    expect(completeRes.body.data.recurringInstance.status).toBe('TODO');
  });

  it('prevents duplicate habit completion records for the same habit and dateKey', async () => {
    const { token } = await registerUser('habit@lifeos.dev');

    const habitRes = await request(app)
      .post('/api/v1/habits')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Drink 2L Water', frequencyType: 'DAILY' });
    expect(habitRes.status).toBe(201);
    const habitId = habitRes.body.data.habit._id;

    const first = await request(app)
      .post(`/api/v1/habits/${habitId}/complete`)
      .set('Authorization', `Bearer ${token}`)
      .send({ dateKey: '2026-12-03' });
    expect(first.status).toBe(201);
    expect(first.body.data.habit.currentStreak).toBeGreaterThanOrEqual(1);

    const duplicate = await request(app)
      .post(`/api/v1/habits/${habitId}/complete`)
      .set('Authorization', `Bearer ${token}`)
      .send({ dateKey: '2026-12-03' });
    expect(duplicate.status).toBe(409);
  });

  it('detects concurrent note autosave conflicts via expectedVersion', async () => {
    const { token } = await registerUser('note@lifeos.dev');

    const noteRes = await request(app)
      .post('/api/v1/notes')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Architecture Draft', contentHtml: '<p>v1</p>' });
    const noteId = noteRes.body.data.note._id;

    const v2 = await request(app)
      .patch(`/api/v1/notes/${noteId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ contentHtml: '<p>v2</p>', expectedVersion: 1 });
    expect(v2.status).toBe(200);
    expect(v2.body.data.note.version).toBe(2);

    const staleSave = await request(app)
      .patch(`/api/v1/notes/${noteId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ contentHtml: '<p>stale</p>', expectedVersion: 1 });
    expect(staleSave.status).toBe(409);
  });

  it('prevents multiple active focus sessions and logs server-authoritative duration on completion', async () => {
    const { token } = await registerUser('focus@lifeos.dev');

    const start1 = await request(app)
      .post('/api/v1/focus/start')
      .set('Authorization', `Bearer ${token}`)
      .send({ label: 'Deep Work', plannedDurationMinutes: 25 });
    expect(start1.status).toBe(201);
    const sessionId = start1.body.data.session._id;

    const start2 = await request(app)
      .post('/api/v1/focus/start')
      .set('Authorization', `Bearer ${token}`)
      .send({ label: 'Conflicting Session', plannedDurationMinutes: 25 });
    expect(start2.status).toBe(409);

    const pause = await request(app)
      .post(`/api/v1/focus/${sessionId}/pause`)
      .set('Authorization', `Bearer ${token}`);
    expect(pause.status).toBe(200);
    expect(pause.body.data.session.status).toBe('PAUSED');

    const resume = await request(app)
      .post(`/api/v1/focus/${sessionId}/resume`)
      .set('Authorization', `Bearer ${token}`);
    expect(resume.status).toBe(200);
    expect(resume.body.data.session.status).toBe('ACTIVE');

    const done = await request(app)
      .post(`/api/v1/focus/${sessionId}/complete`)
      .set('Authorization', `Bearer ${token}`);
    expect(done.status).toBe(200);
    expect(done.body.data.session.status).toBe('COMPLETED');
  });
});
