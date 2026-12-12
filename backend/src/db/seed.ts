import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { createDatabase } from './database';

function seed(): void {
  const db = createDatabase(env.dbPath);

  const adminPasswordHash = bcrypt.hashSync('Admin@123', 10);
  const userPasswordHash = bcrypt.hashSync('User@123', 10);

  db.prepare(`
    INSERT OR IGNORE INTO users (name, email, password_hash, role)
    VALUES (?, ?, ?, ?)
  `).run('System Admin', 'admin@eventhub.local', adminPasswordHash, 'ADMIN');

  db.prepare(`
    INSERT OR IGNORE INTO users (name, email, password_hash, role)
    VALUES (?, ?, ?, ?)
  `).run('Demo Attendee', 'user@eventhub.local', userPasswordHash, 'USER');

  const futureDate = (daysAhead: number, hour = 19): string => {
    const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
    d.setUTCHours(hour, 0, 0, 0);
    return d.toISOString();
  };

  const sampleEvents = [
    {
      event_code: 'CON-2026-01',
      name: 'Symphony Under the Stars',
      venue: 'Riverfront Amphitheatre',
      category: 'concert',
      date_time: futureDate(14, 19),
      ticket_price: 750,
      seats_available: 120,
    },
    {
      event_code: 'CONF-2026-02',
      name: 'Full-Stack Craft Summit',
      venue: 'Science City Convention Hall',
      category: 'conference',
      date_time: futureDate(21, 10),
      ticket_price: 1500,
      seats_available: 250,
    },
    {
      event_code: 'SPT-2026-03',
      name: 'Premier T20 Night Clash',
      venue: 'Narendra Modi Stadium',
      category: 'sports',
      date_time: futureDate(30, 18),
      ticket_price: 1200,
      seats_available: 500,
    },
    {
      event_code: 'THT-2026-04',
      name: 'The Midnight Playwright',
      venue: 'Tagore Memorial Theatre',
      category: 'theatre',
      date_time: futureDate(10, 20),
      ticket_price: 450,
      seats_available: 40,
    },
  ];

  const insertEvent = db.prepare(`
    INSERT OR IGNORE INTO events
      (event_code, name, venue, category, date_time, ticket_price, seats_available)
    VALUES
      (@event_code, @name, @venue, @category, @date_time, @ticket_price, @seats_available)
  `);

  for (const event of sampleEvents) {
    insertEvent.run(event);
  }

  console.log('Database seeded successfully.');
  console.log('Admin login: admin@eventhub.local / Admin@123');
  console.log('User login:  user@eventhub.local / User@123');
  db.close();
}

seed();
