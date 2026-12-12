import Database from 'better-sqlite3';
import { BookingRecord, BookingWithEvent } from '../types';

export class BookingRepository {
  constructor(private readonly db: Database.Database) {}

  findById(id: number): BookingRecord | undefined {
    return this.db
      .prepare('SELECT * FROM bookings WHERE id = ?')
      .get(id) as BookingRecord | undefined;
  }

  findByUserId(userId: number): BookingWithEvent[] {
    return this.db
      .prepare(`
        SELECT
          b.id,
          b.user_id,
          b.event_id,
          b.tickets,
          b.total_price,
          b.booked_at,
          b.status,
          e.event_code,
          e.name AS event_name,
          e.venue,
          e.category,
          e.date_time AS event_date_time,
          e.ticket_price AS current_ticket_price
        FROM bookings b
        INNER JOIN events e ON e.id = b.event_id
        WHERE b.user_id = ?
        ORDER BY b.booked_at DESC
      `)
      .all(userId) as BookingWithEvent[];
  }

  /**
   * Atomically deducts seats from the event and inserts a confirmed booking.
   */
  createBookingAtomically(
    userId: number,
    eventId: number,
    tickets: number,
    totalPrice: number
  ): BookingRecord {
    const runTx = this.db.transaction(() => {
      const updateResult = this.db
        .prepare(`
          UPDATE events
          SET seats_available = seats_available - ?,
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          WHERE id = ? AND seats_available >= ?
        `)
        .run(tickets, eventId, tickets);

      if (updateResult.changes === 0) {
        throw new Error('INSUFFICIENT_SEATS');
      }

      const insertResult = this.db
        .prepare(`
          INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
          VALUES (?, ?, ?, ?, 'confirmed')
        `)
        .run(userId, eventId, tickets, totalPrice);

      return this.findById(Number(insertResult.lastInsertRowid))!;
    });

    return runTx();
  }

  /**
   * Atomically marks a booking as cancelled and restores its tickets to seats_available.
   */
  cancelBookingAtomically(bookingId: number, eventId: number, tickets: number): BookingRecord {
    const runTx = this.db.transaction(() => {
      const cancelResult = this.db
        .prepare(`
          UPDATE bookings
          SET status = 'cancelled'
          WHERE id = ? AND status = 'confirmed'
        `)
        .run(bookingId);

      if (cancelResult.changes === 0) {
        throw new Error('ALREADY_CANCELLED');
      }

      this.db
        .prepare(`
          UPDATE events
          SET seats_available = seats_available + ?,
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          WHERE id = ?
        `)
        .run(tickets, eventId);

      return this.findById(bookingId)!;
    });

    return runTx();
  }
}
