const request = require('supertest');
const createApp = require('../src/app');
const CalendarEvent = require('../src/modules/calendar/calendarEvent.model');
const Note = require('../src/modules/notes/note.model');

const app = createApp();

async function registerUser(email) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name: 'Security Tester',
    email,
    password: 'Password123',
    timezone: 'UTC',
  });
  return {
    token: res.body.data.accessToken,
    user: res.body.data.user,
    cookies: res.headers['set-cookie'],
  };
}

describe('Security Hardening & Regression Tests', () => {
  it('strips stored XSS vectors (unquoted event handlers, svg, iframe, javascript URIs) in Notes', async () => {
    const { token } = await registerUser('xss@lifeos.dev');

    const res = await request(app)
      .post('/api/v1/notes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'XSS Test',
        contentHtml:
          '<p>Safe</p><img src=x onerror=alert(1)><svg onload=alert(1)><iframe src="https://evil.test"></iframe><a href="javascript:alert(1)">click</a>',
      });

    expect(res.status).toBe(201);
    const html = res.body.data.note.contentHtml;
    expect(html).toContain('<p>Safe</p>');
    expect(html).not.toMatch(/onerror/i);
    expect(html).not.toMatch(/onload/i);
    expect(html).not.toMatch(/<svg/i);
    expect(html).not.toMatch(/<iframe/i);
    expect(html).not.toMatch(/javascript:/i);
  });

  it('safely escapes regex metacharacters in search queries without 500 or ReDoS', async () => {
    const { token } = await registerUser('regex@lifeos.dev');
    const weirdQuery = '(a+)+[test*\\';

    await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Literal (a+)+[test*\\ task' });

    const taskSearch = await request(app)
      .get('/api/v1/tasks')
      .query({ search: weirdQuery })
      .set('Authorization', `Bearer ${token}`);
    expect(taskSearch.status).toBe(200);
    expect(taskSearch.body.data.tasks).toHaveLength(1);

    const globalSearch = await request(app)
      .get('/api/v1/search')
      .query({ q: weirdQuery })
      .set('Authorization', `Bearer ${token}`);
    expect(globalSearch.status).toBe(200);
    expect(globalSearch.body.data.results).toHaveLength(1);
  });

  it('rejects cross-origin cookie refresh/logout requests (CSRF protection) and cookie-only API auth', async () => {
    const { cookies } = await registerUser('csrf@lifeos.dev');

    const evilRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://evil-attacker.example')
      .set('Cookie', cookies);
    expect(evilRefresh.status).toBe(403);

    const validRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', cookies);
    expect(validRefresh.status).toBe(200);

    // Cookie named accessToken without Bearer header must be rejected
    const cookieOnlyAuth = await request(app)
      .get('/api/v1/tasks')
      .set('Cookie', [`accessToken=${validRefresh.body.data.accessToken}`]);
    expect(cookieOnlyAuth.status).toBe(401);
  });

  it('validates notification and calendar upcoming query parameters', async () => {
    const { token } = await registerUser('validators@lifeos.dev');

    const badNotif = await request(app)
      .get('/api/v1/notifications?limit=9999')
      .set('Authorization', `Bearer ${token}`);
    expect(badNotif.status).toBe(400);

    const badUpcoming = await request(app)
      .get('/api/v1/calendar/upcoming?limit=0')
      .set('Authorization', `Bearer ${token}`);
    expect(badUpcoming.status).toBe(400);
  });

  it('recalculates goal progress on bulk task updates and cleans dangling references on delete', async () => {
    const { token, user } = await registerUser('cascade@lifeos.dev');

    const goalRes = await request(app)
      .post('/api/v1/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Task-Driven Goal',
        category: 'CAREER',
        targetDate: new Date(Date.now() + 10 * 86400000).toISOString(),
      });
    const goalId = goalRes.body.data.goal._id;

    const t1 = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'T1', goalId });
    const t2 = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'T2', goalId });

    const t1Id = t1.body.data.task._id;
    const t2Id = t2.body.data.task._id;

    await request(app)
      .post('/api/v1/calendar/schedule-task')
      .set('Authorization', `Bearer ${token}`)
      .send({
        taskId: t1Id,
        startAt: '2026-12-20T10:00:00.000Z',
        endAt: '2026-12-20T11:00:00.000Z',
      });

    await request(app)
      .post('/api/v1/notes')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Linked Note', goalId, taskId: t1Id });

    // Bulk complete t1 -> Goal progress should become 50%
    await request(app)
      .patch('/api/v1/tasks/bulk')
      .set('Authorization', `Bearer ${token}`)
      .send({ taskIds: [t1Id], action: 'UPDATE', updates: { status: 'COMPLETED' } });

    const goalMid = await request(app)
      .get(`/api/v1/goals/${goalId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(goalMid.body.data.goal.progressPercentage).toBe(50);

    // Delete t1 -> calendar & note taskId should be cleared, goal recalculated against remaining t2 (0%)
    await request(app)
      .delete(`/api/v1/tasks/${t1Id}`)
      .set('Authorization', `Bearer ${token}`);

    const ev = await CalendarEvent.findOne({ userId: user.id }).lean();
    expect(ev.taskId).toBeNull();

    const noteAfterTaskDel = await Note.findOne({ userId: user.id }).lean();
    expect(noteAfterTaskDel.taskId).toBeNull();
    expect(String(noteAfterTaskDel.goalId)).toBe(goalId);

    // Delete goal -> note.goalId should also be cleared
    await request(app)
      .delete(`/api/v1/goals/${goalId}`)
      .set('Authorization', `Bearer ${token}`);

    const noteAfterGoalDel = await Note.findOne({ userId: user.id }).lean();
    expect(noteAfterGoalDel.goalId).toBeNull();
    expect(t2Id).toBeDefined();
  });
});
