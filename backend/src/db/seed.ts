import bcrypt from 'bcryptjs';
import { closeDatabase, initDatabase } from './database';

/**
 * Seeds the database with a default admin account, a sample regular user,
 * and a few upcoming events. Safe to run multiple times (uses INSERT OR IGNORE).
 */
async function seed(): Promise<void> {
  const db = await initDatabase();

  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const userPasswordHash = await bcrypt.hash('User@123', 10);

  await db.execute({
    sql: `INSERT OR IGNORE INTO users (name, email, password_hash, role)
          VALUES (?, ?, ?, ?)`,
    args: ['System Admin', 'admin@eventhub.com', adminPasswordHash, 'admin'],
  });

  await db.execute({
    sql: `INSERT OR IGNORE INTO users (name, email, password_hash, role)
          VALUES (?, ?, ?, ?)`,
    args: ['Demo User', 'user@eventhub.com', userPasswordHash, 'user'],
  });

  const futureDate = (daysFromNow: number): string =>
    new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();

  const sampleEvents = [
    {
      eventCode: 'CONC-2027-01',
      name: 'Indie Acoustic Night',
      venue: 'Riverfront Amphitheatre',
      category: 'concert',
      dateTime: futureDate(14),
      ticketPrice: 499,
      seatsAvailable: 120,
    },
    {
      eventCode: 'CONF-2027-02',
      name: 'TypeScript & Cloud Summit',
      venue: 'Tech Convention Center',
      category: 'conference',
      dateTime: futureDate(30),
      ticketPrice: 1499,
      seatsAvailable: 250,
    },
    {
      eventCode: 'SPRT-2027-03',
      name: 'City Championship T20 Match',
      venue: 'Central Arena Stadium',
      category: 'sports',
      dateTime: futureDate(45),
      ticketPrice: 899,
      seatsAvailable: 500,
    },
    {
      eventCode: 'THTR-2027-04',
      name: 'Midnight Stage Drama',
      venue: 'Grand Civic Theatre',
      category: 'theatre',
      dateTime: futureDate(60),
      ticketPrice: 650,
      seatsAvailable: 80,
    },
  ];

  for (const event of sampleEvents) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO events (
              event_code, name, venue, category, date_time, ticket_price, seats_available
            ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        event.eventCode,
        event.name,
        event.venue,
        event.category,
        event.dateTime,
        event.ticketPrice,
        event.seatsAvailable,
      ],
    });
  }

  console.log('Database seeded successfully.');
  console.log('Admin login: admin@eventhub.com / Admin@123');
  console.log('User login:  user@eventhub.com  / User@123');

  closeDatabase();
}

seed().catch((err) => {
  console.error('Failed to seed database:', err);
  process.exit(1);
});