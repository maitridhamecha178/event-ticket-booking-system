import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { createApp } from '../src/app';
import { closeDatabase, initDatabase } from '../src/db/database';

const app = createApp();
let testDbPath: string;

// Helper to create ISO timestamps relative to now
const offsetHours = (hours: number): string =>
  new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

beforeEach(() => {
  // Use a real temporary SQLite file on disk (never :memory:) isolated per test
  testDbPath = path.join(
    os.tmpdir(),
    `eventhub-test-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`
  );
  initDatabase(testDbPath);
});

afterEach(() => {
  closeDatabase();
  for (const suffix of ['', '-wal', '-shm']) {
    const file = `${testDbPath}${suffix}`;
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
    }
  }
});

/**
 * Helper to register an account and return its JWT token and user object.
 */
async function registerAccount(
  name: string,
  email: string,
  password: string,
  role: 'user' | 'admin' = 'user'
) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password,
    role,
  });
  return res;
}

describe('Auth API', () => {
  it('registers a user, prevents duplicate emails, and logs in with valid credentials', async () => {
    const reg = await registerAccount('Alice', 'alice@example.com', 'Secret123');
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeDefined();
    expect(reg.body.user.email).toBe('alice@example.com');
    expect(reg.body.user.passwordHash).toBeUndefined();

    const dup = await registerAccount('Alice 2', 'alice@example.com', 'Secret123');
    expect(dup.status).toBe(409);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'Secret123' });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeDefined();

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'WrongPassword' });
    expect(badLogin.status).toBe(401);
  });
});

describe('Events API', () => {
  it('blocks unauthenticated requests and enforces admin-only mutations', async () => {
    const unauth = await request(app).get('/api/events');
    expect(unauth.status).toBe(401);

    const userRes = await registerAccount('Bob', 'bob@example.com', 'Secret123', 'user');
    const userToken = userRes.body.token;

    const createAttempt = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: 'EVT-001',
        name: 'Rock Concert',
        venue: 'Main Arena',
        category: 'concert',
        dateTime: offsetHours(48),
        ticketPrice: 100,
        seatsAvailable: 50,
      });
    expect(createAttempt.status).toBe(403);
  });

  it('enforces unique event codes on create and update, and lists only upcoming events', async () => {
    const adminRes = await registerAccount('Admin', 'admin@example.com', 'Admin123', 'admin');
    const adminToken = adminRes.body.token;

    // Create an upcoming event
    const evt1 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CONF-2027',
        name: 'Tech Conference',
        venue: 'Expo Hall',
        category: 'conference',
        dateTime: offsetHours(72),
        ticketPrice: 250,
        seatsAvailable: 100,
      });
    expect(evt1.status).toBe(201);

    // Reject duplicate event code on create
    const dupCreate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'conf-2027',
        name: 'Duplicate Conference',
        venue: 'Expo Hall',
        category: 'conference',
        dateTime: offsetHours(96),
        ticketPrice: 300,
        seatsAvailable: 40,
      });
    expect(dupCreate.status).toBe(409);

    // Create a past event and second upcoming event
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PAST-2025',
        name: 'Old Concert',
        venue: 'City Hall',
        category: 'concert',
        dateTime: offsetHours(-24),
        ticketPrice: 80,
        seatsAvailable: 20,
      });

    const evt2 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SPRT-2027',
        name: 'Derby Finals',
        venue: 'Central Stadium',
        category: 'sports',
        dateTime: offsetHours(120),
        ticketPrice: 150,
        seatsAvailable: 200,
      });
    expect(evt2.status).toBe(201);

    // Reject updating evt2 to evt1's code
    const dupUpdate = await request(app)
      .put(`/api/events/${evt2.body.event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'CONF-2027' });
    expect(dupUpdate.status).toBe(409);

    // GET /api/events returns only upcoming events (2, not the past one)
    const upcoming = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(upcoming.status).toBe(200);
    expect(upcoming.body.events).toHaveLength(2);

    // Search by category and price range
    const search = await request(app)
      .get('/api/events/search')
      .query({ category: 'sports', minPrice: 100, maxPrice: 200 })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(search.status).toBe(200);
    expect(search.body.events).toHaveLength(1);
    expect(search.body.events[0].eventCode).toBe('SPRT-2027');

    // Add seats (Admin only)
    const added = await request(app)
      .post(`/api/events/${evt2.body.event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });
    expect(added.status).toBe(200);
    expect(added.body.event.seatsAvailable).toBe(250);

    // Delete event
    const del = await request(app)
      .delete(`/api/events/${evt2.body.event.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(204);
  });
});

describe('Bookings API & Business Rules', () => {
  it('books tickets, validates counts and past events, lists all bookings for admin, and handles owner-only cancellation', async () => {
    const adminRes = await registerAccount('Admin', 'admin@example.com', 'Admin123', 'admin');
    const user1Res = await registerAccount('User1', 'u1@example.com', 'Pass1234', 'user');
    const user2Res = await registerAccount('User2', 'u2@example.com', 'Pass1234', 'user');

    const adminToken = adminRes.body.token;
    const user1Token = user1Res.body.token;
    const user2Token = user2Res.body.token;

    // Create upcoming event with 5 seats at price 120
    const upcomingEvent = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'THTR-01',
        name: 'Hamlet Live',
        venue: 'Royal Theatre',
        category: 'theatre',
        dateTime: offsetHours(48),
        ticketPrice: 120,
        seatsAvailable: 5,
      });
    const eventId = upcomingEvent.body.event.id;

    // Create past event
    const pastEvent = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'THTR-OLD',
        name: 'Past Play',
        venue: 'Royal Theatre',
        category: 'theatre',
        dateTime: offsetHours(-5),
        ticketPrice: 100,
        seatsAvailable: 10,
      });

    // Reject booking a past event
    const pastBook = await request(app)
      .post(`/api/events/${pastEvent.body.event.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 1 });
    expect(pastBook.status).toBe(400);

    // Reject invalid ticket counts (0, negative, decimal, exceeding seats)
    for (const invalidTickets of [0, -2, 1.5, 6]) {
      const invalidRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: invalidTickets });
      expect(invalidRes.status).toBe(400);
    }

    // Valid booking of 2 tickets
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.tickets).toBe(2);
    expect(bookRes.body.booking.totalPrice).toBe(240);
    expect(bookRes.body.booking.status).toBe('confirmed');

    const bookingId = bookRes.body.booking.id;

    // Verify seats decreased from 5 to 3
    const afterBook = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(afterBook.body.events[0].seatsAvailable).toBe(3);

    // Verify GET /api/bookings/me returns user1's booking
    const myBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(myBookings.status).toBe(200);
    expect(myBookings.body.bookings).toHaveLength(1);

    // Verify GET /api/bookings is admin-only and includes user + event info
    const userAllBookings = await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(userAllBookings.status).toBe(403);

    const adminAllBookings = await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminAllBookings.status).toBe(200);
    expect(adminAllBookings.body.bookings).toHaveLength(1);
    expect(adminAllBookings.body.bookings[0].user.email).toBe('u1@example.com');

    // Another user cannot cancel user1's booking
    const otherCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${user2Token}`);
    expect(otherCancel.status).toBe(403);

    // Owner cancels booking -> status becomes 'cancelled' and seats return to 5
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${user1Token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('cancelled');

    const afterCancel = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(afterCancel.body.events[0].seatsAvailable).toBe(5);

    // Cannot cancel the same booking twice
    const secondCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${user1Token}`);
    expect(secondCancel.status).toBe(400);
  });
});
