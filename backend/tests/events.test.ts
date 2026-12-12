import request from 'supertest';
import {
  createTestContext,
  futureIso,
  pastIso,
  registerAndGetToken,
  TestContext,
} from './helpers/testApp';

describe('Events API (/api/events)', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    ctx = createTestContext();
    adminToken = (await registerAndGetToken(ctx.app, { role: 'ADMIN' })).token;
    userToken = (await registerAndGetToken(ctx.app, { role: 'USER' })).token;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  it('allows Admin to create an event and forbids regular users', async () => {
    const payload = {
      event_code: 'EVT-100',
      name: 'Indie Rock Night',
      venue: 'City Arena',
      category: 'concert',
      date_time: futureIso(10),
      ticket_price: 500,
      seats_available: 100,
    };

    const userRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(payload);
    expect(userRes.status).toBe(403);

    const adminRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
    expect(adminRes.status).toBe(201);
    expect(adminRes.body.event).toMatchObject({
      event_code: 'EVT-100',
      name: 'Indie Rock Night',
      seats_available: 100,
    });
  });

  it('rejects duplicate event_code on create and update with 409', async () => {
    const e1 = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'UNIQUE-01',
        name: 'First Event',
        venue: 'Hall A',
        category: 'conference',
        date_time: futureIso(5),
        ticket_price: 300,
        seats_available: 50,
      });

    const dupCreate = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'UNIQUE-01',
        name: 'Second Event',
        venue: 'Hall B',
        category: 'conference',
        date_time: futureIso(8),
        ticket_price: 400,
        seats_available: 60,
      });
    expect(dupCreate.status).toBe(409);

    const e2 = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'UNIQUE-02',
        name: 'Second Event',
        venue: 'Hall B',
        category: 'conference',
        date_time: futureIso(8),
        ticket_price: 400,
        seats_available: 60,
      });

    const dupUpdate = await request(ctx.app)
      .put(`/api/events/${e2.body.event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ event_code: e1.body.event.event_code });
    expect(dupUpdate.status).toBe(409);
  });

  it('lists only upcoming events on GET /api/events', async () => {
    await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'PAST-01',
        name: 'Past Show',
        venue: 'Old Hall',
        category: 'theatre',
        date_time: pastIso(3),
        ticket_price: 200,
        seats_available: 20,
      });

    await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'FUTURE-01',
        name: 'Future Show',
        venue: 'New Hall',
        category: 'theatre',
        date_time: futureIso(5),
        ticket_price: 250,
        seats_available: 40,
      });

    const res = await request(ctx.app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(1);
    expect(res.body.events[0].event_code).toBe('FUTURE-01');
  });

  it('searches events by name, venue, category, date range, and price range', async () => {
    await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'SRCH-1',
        name: 'Jazz Evening',
        venue: 'Blue Note Club',
        category: 'concert',
        date_time: futureIso(5),
        ticket_price: 500,
        seats_available: 80,
      });

    await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'SRCH-2',
        name: 'Tech Expo',
        venue: 'Metro Center',
        category: 'conference',
        date_time: futureIso(20),
        ticket_price: 2000,
        seats_available: 200,
      });

    const byCategoryAndPrice = await request(ctx.app)
      .get('/api/events/search?category=concert&minPrice=300&maxPrice=700')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byCategoryAndPrice.status).toBe(200);
    expect(byCategoryAndPrice.body.events).toHaveLength(1);
    expect(byCategoryAndPrice.body.events[0].event_code).toBe('SRCH-1');

    const byVenue = await request(ctx.app)
      .get('/api/events/search?venue=metro')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byVenue.body.events).toHaveLength(1);
    expect(byVenue.body.events[0].event_code).toBe('SRCH-2');
  });

  it('allows Admin to add seats, update, and delete an event', async () => {
    const created = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'ADMIN-01',
        name: 'Championship Match',
        venue: 'National Stadium',
        category: 'sports',
        date_time: futureIso(12),
        ticket_price: 900,
        seats_available: 100,
      });
    const id = created.body.event.id;

    const addRes = await request(ctx.app)
      .post(`/api/events/${id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });
    expect(addRes.status).toBe(200);
    expect(addRes.body.event.seats_available).toBe(150);

    const updRes = await request(ctx.app)
      .put(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticket_price: 1100 });
    expect(updRes.status).toBe(200);
    expect(updRes.body.event.ticket_price).toBe(1100);

    const delRes = await request(ctx.app)
      .delete(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(204);
  });
});
