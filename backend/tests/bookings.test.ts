import request from 'supertest';
import {
  createTestContext,
  futureIso,
  pastIso,
  registerAndGetToken,
  TestContext,
} from './helpers/testApp';

describe('Bookings API & Business Rules', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userOneToken: string;
  let userTwoToken: string;
  let upcomingEventId: number;

  beforeEach(async () => {
    ctx = createTestContext();
    adminToken = (await registerAndGetToken(ctx.app, { role: 'ADMIN' })).token;
    userOneToken = (await registerAndGetToken(ctx.app, { role: 'USER' })).token;
    userTwoToken = (await registerAndGetToken(ctx.app, { role: 'USER' })).token;

    const created = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'BK-2026',
        name: 'Comedy Gala',
        venue: 'Grand Auditorium',
        category: 'theatre',
        date_time: futureIso(10),
        ticket_price: 400,
        seats_available: 10,
      });

    upcomingEventId = created.body.event.id;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  it('books tickets, deducts seats, and locks total_price at booking time', async () => {
    const bookRes = await request(ctx.app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 3 });

    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking).toMatchObject({
      event_id: upcomingEventId,
      tickets: 3,
      total_price: 1200,
      status: 'confirmed',
    });
    expect(bookRes.body.booking.booked_at).toBeDefined();

    // Even if admin updates ticket_price later, booking total_price remains 1200
    await request(ctx.app)
      .put(`/api/events/${upcomingEventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticket_price: 999 });

    const myBookings = await request(ctx.app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userOneToken}`);

    expect(myBookings.status).toBe(200);
    expect(myBookings.body.bookings).toHaveLength(1);
    expect(myBookings.body.bookings[0].total_price).toBe(1200);

    const eventsRes = await request(ctx.app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userOneToken}`);
    expect(eventsRes.body.events[0].seats_available).toBe(7);
  });

  it('rejects invalid ticket counts (0, negative, float, exceeding seats) without changing seats', async () => {
    for (const invalidTickets of [0, -2, 1.5, 11]) {
      const res = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: invalidTickets });

      expect(res.status).toBe(400);
    }

    const eventsRes = await request(ctx.app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userOneToken}`);
    expect(eventsRes.body.events[0].seats_available).toBe(10);
  });

  it('rejects booking for an event whose date_time has already passed', async () => {
    const pastEvent = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'PAST-BK',
        name: 'Expired Concert',
        venue: 'Old Venue',
        category: 'concert',
        date_time: pastIso(1),
        ticket_price: 300,
        seats_available: 50,
      });

    const res = await request(ctx.app)
      .post(`/api/events/${pastEvent.body.event.id}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already started|passed/i);
  });

  it('allows only the booking owner to cancel, restores seats, and rejects double cancel', async () => {
    const bookRes = await request(ctx.app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 4 });
    const bookingId = bookRes.body.booking.id;

    // Another user cannot cancel
    const forbidden = await request(ctx.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userTwoToken}`);
    expect(forbidden.status).toBe(403);

    // Owner cancels successfully
    const cancelRes = await request(ctx.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userOneToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('cancelled');

    // Seats restored back to 10
    const eventsRes = await request(ctx.app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userOneToken}`);
    expect(eventsRes.body.events[0].seats_available).toBe(10);

    // Second cancel attempt rejected
    const secondCancel = await request(ctx.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userOneToken}`);
    expect(secondCancel.status).toBe(400);
    expect(secondCancel.body.error).toMatch(/already been cancelled/i);
  });

  it('rejects cancellation after the event has started', async () => {
    const bookRes = await request(ctx.app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 2 });
    const bookingId = bookRes.body.booking.id;

    // Move event start time into the past to simulate event having started
    ctx.db
      .prepare('UPDATE events SET date_time = ? WHERE id = ?')
      .run(pastIso(1), upcomingEventId);

    const cancelRes = await request(ctx.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userOneToken}`);

    expect(cancelRes.status).toBe(400);
    expect(cancelRes.body.error).toMatch(/after the event has started/i);
  });
});
