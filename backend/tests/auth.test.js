const request = require('supertest');
const createApp = require('../src/app');

const app = createApp();

describe('Auth & Security Integration Tests', () => {
  const validUser = {
    name: 'Monish Kumar',
    email: 'monish@lifeos.dev',
    password: 'Password123',
    timezone: 'Asia/Kolkata',
  };

  it('registers, logs in, rotates refresh tokens, and detects refresh token reuse', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send(validUser);
    expect(regRes.status).toBe(201);
    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data.accessToken).toBeDefined();
    expect(regRes.body.data.user.passwordHash).toBeUndefined();

    const firstCookies = regRes.headers['set-cookie'];
    expect(firstCookies).toBeDefined();

    // Rotate token once
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstCookies);
    expect(refreshRes.status).toBe(200);
    const rotatedCookies = refreshRes.headers['set-cookie'];
    expect(rotatedCookies).toBeDefined();

    // Replaying the old (already rotated) refresh cookie must fail with 401 and revoke the family
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstCookies);
    expect(replayRes.status).toBe(401);

    // The previously rotated cookie is now also revoked due to family-wide revocation
    const afterReplayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', rotatedCookies);
    expect(afterReplayRes.status).toBe(401);
  });

  it('rejects unauthenticated requests and invalid validation payloads', async () => {
    const unauth = await request(app).get('/api/v1/tasks');
    expect(unauth.status).toBe(401);

    const badReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'weak' });
    expect(badReg.status).toBe(400);
    expect(badReg.body.success).toBe(false);
  });

  it('prevents NoSQL operator injection in login and query payloads', async () => {
    await request(app).post('/api/v1/auth/register').send(validUser);

    const injectRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $gt: '' }, password: 'Password123' });
    expect(injectRes.status).toBe(400);
  });

  it('supports listing active sessions and changing password', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/v1/auth/register').send(validUser);
    const token = reg.body.data.accessToken;

    const sessionsRes = await agent
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${token}`);
    expect(sessionsRes.status).toBe(200);
    expect(sessionsRes.body.data.sessions.length).toBe(1);
    expect(sessionsRes.body.data.sessions[0].isCurrent).toBe(true);

    const chgRes = await agent
      .post('/api/v1/users/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Password123', newPassword: 'NewPassword456' });
    expect(chgRes.status).toBe(200);

    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: validUser.email, password: 'Password123' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: validUser.email, password: 'NewPassword456' });
    expect(newLogin.status).toBe(200);
  });

  it('seeds full mock data and signs in via /auth/demo-login', async () => {
    const demoRes = await request(app).post('/api/v1/auth/demo-login');
    expect(demoRes.status).toBe(200);
    expect(demoRes.body.data.user.email).toBe('demo@lifeos.app');
    const token = demoRes.body.data.accessToken;

    const dash = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${token}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.activeGoals.length).toBeGreaterThanOrEqual(3);
    expect(dash.body.data.taskCounts.total).toBeGreaterThanOrEqual(8);
    expect(dash.body.data.habitsSummary.totalActive).toBeGreaterThanOrEqual(4);

    // Calling demo-login a second time is idempotent and does not duplicate records
    const demoRes2 = await request(app).post('/api/v1/auth/demo-login');
    expect(demoRes2.status).toBe(200);
    const dash2 = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${demoRes2.body.data.accessToken}`);
    expect(dash2.body.data.taskCounts.total).toBe(dash.body.data.taskCounts.total);
  });
});
