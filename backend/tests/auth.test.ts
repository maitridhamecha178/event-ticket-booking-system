import request from 'supertest';
import { createTestContext, TestContext } from './helpers/testApp';

describe('Auth API (/api/auth)', () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = createTestContext();
  });

  afterEach(() => {
    ctx.cleanup();
  });

  it('registers a new user and returns a JWT token', async () => {
    const res = await request(ctx.app).post('/api/auth/register').send({
      name: 'Alice Patel',
      email: 'alice@example.com',
      password: 'secretPassword',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user).toMatchObject({
      name: 'Alice Patel',
      email: 'alice@example.com',
      role: 'USER',
    });
    expect(res.body.user.password_hash).toBeUndefined();
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(ctx.app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123',
    });

    const dup = await request(ctx.app).post('/api/auth/register').send({
      name: 'Alice Duplicate',
      email: 'ALICE@example.com',
      password: 'password123',
    });

    expect(dup.status).toBe(409);
    expect(dup.body.error).toMatch(/already exists/i);
  });

  it('logs in an existing user with valid credentials', async () => {
    await request(ctx.app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'password123',
    });

    const res = await request(ctx.app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'password123',
    });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('bob@example.com');
  });

  it('rejects invalid password with 401', async () => {
    await request(ctx.app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'password123',
    });

    const res = await request(ctx.app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'wrongPassword',
    });

    expect(res.status).toBe(401);
  });

  it('blocks unauthenticated access to protected routes', async () => {
    const res = await request(ctx.app).get('/api/events');
    expect(res.status).toBe(401);
  });
});
