import { getDatabase } from '../db/database';
import { BookingItem, BookingRow, EventRow } from '../types';
import { AppError } from '../utils/AppError';
import { parsePositiveInteger } from '../utils/validators';

/**
 * Maps a raw SQLite booking row (with optional joined user/event fields) to a clean API model.
 */
function toBookingItem(row: BookingRow): BookingItem {
  const booking: BookingItem = {
    id: row.id,
    userId: row.user_id,
    user_id: row.user_id,
    eventId: row.event_id,
    event_id: row.event_id,
    tickets: row.tickets,
    totalPrice: row.total_price,
    total_price: row.total_price,
    bookedAt: row.booked_at,
    booked_at: row.booked_at,
    status: row.status,
  };

  if (row.user_email !== undefined) {
    booking.user = {
      id: row.user_id,
      name: row.user_name!,
      email: row.user_email,
    };
  }

  if (row.event_code !== undefined) {
    booking.event = {
      eventCode: row.event_code,
      name: row.event_name!,
      venue: row.event_venue!,
      category: row.event_category!,
      dateTime: row.event_date_time!,
    };
  }

  return booking;
}

/**
 * Books tickets for an event inside an atomic SQLite transaction.
 *
 * Enforced Business Rules:
 * 1. Ticket count must be a whole number >= 1.
 * 2. Past events (dateTime <= now) cannot be booked.
 * 3. Requested tickets cannot exceed seats_available; failures leave seats unchanged.
 * 4. Booking record snapshots ticket price at the time of booking (totalPrice = ticketPrice * tickets).
 */
export function bookEventTickets(
  userId: number,
  eventId: number,
  rawTickets: unknown
): BookingItem {
  // Validate ticket count before entering DB write transaction
  const tickets = parsePositiveInteger(rawTickets, 'tickets');
  const db = getDatabase();

  const executeBooking = db.transaction((): BookingItem => {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as
      | EventRow
      | undefined;

    if (!event) {
      throw new AppError(`Event with ID ${eventId} not found.`, 404);
    }

    // Rule: No past events may be booked
    const eventTimeMs = Date.parse(event.date_time);
    if (eventTimeMs <= Date.now()) {
      throw new AppError('Cannot book tickets for an event that has already passed.', 400);
    }

    // Rule: Ticket count must not exceed available seats
    if (tickets > event.seats_available) {
      throw new AppError(
        `Only ${event.seats_available} seat(s) available, cannot book ${tickets} ticket(s).`,
        400
      );
    }

    const totalPrice = Number((event.ticket_price * tickets).toFixed(2));
    const nowIso = new Date().toISOString();

    // Decrement available seats
    db.prepare(
      `UPDATE events
       SET seats_available = seats_available - ?,
           updated_at = ?
       WHERE id = ?`
    ).run(tickets, nowIso, eventId);

    // Record the confirmed booking with price snapshotted at booking time
    const insertResult = db
      .prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status)
         VALUES (?, ?, ?, ?, ?, 'confirmed')`
      )
      .run(userId, eventId, tickets, totalPrice, nowIso);

    const createdRow = db
      .prepare(
        `SELECT b.*,
                e.event_code,
                e.name AS event_name,
                e.venue AS event_venue,
                e.category AS event_category,
                e.date_time AS event_date_time
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.id = ?`
      )
      .get(insertResult.lastInsertRowid) as BookingRow;

    return toBookingItem(createdRow);
  });

  return executeBooking();
}

/**
 * Returns all bookings (confirmed and cancelled) belonging to the authenticated user,
 * ordered from newest to oldest.
 */
export function listUserBookings(userId: number): BookingItem[] {
  const db = getDatabase();

  const rows = db
    .prepare(
      `SELECT b.*,
              e.event_code,
              e.name AS event_name,
              e.venue AS event_venue,
              e.category AS event_category,
              e.date_time AS event_date_time
       FROM bookings b
       INNER JOIN events e ON e.id = b.event_id
       WHERE b.user_id = ?
       ORDER BY b.booked_at DESC, b.id DESC`
    )
    .all(userId) as BookingRow[];

  return rows.map(toBookingItem);
}

/**
 * Returns all bookings across all users (Admin only), including user and event metadata,
 * ordered from newest to oldest.
 */
export function listAllBookings(): BookingItem[] {
  const db = getDatabase();

  const rows = db
    .prepare(
      `SELECT b.*,
              u.name AS user_name,
              u.email AS user_email,
              e.event_code,
              e.name AS event_name,
              e.venue AS event_venue,
              e.category AS event_category,
              e.date_time AS event_date_time
       FROM bookings b
       INNER JOIN users u ON u.id = b.user_id
       INNER JOIN events e ON e.id = b.event_id
       ORDER BY b.booked_at DESC, b.id DESC`
    )
    .all() as BookingRow[];

  return rows.map(toBookingItem);
}

/**
 * Cancels an existing booking inside an atomic SQLite transaction.
 *
 * Enforced Business Rules:
 * 1. Only the user who made the booking can cancel it.
 * 2. A booking cannot be cancelled twice.
 * 3. A booking can only be cancelled before the event starts.
 * 4. Cancelling marks the booking as 'cancelled' and restores its tickets to seats_available.
 */
export function cancelUserBooking(userId: number, bookingId: number): BookingItem {
  const db = getDatabase();

  const executeCancellation = db.transaction((): BookingItem => {
    const booking = db
      .prepare(
        `SELECT b.*,
                e.event_code,
                e.name AS event_name,
                e.venue AS event_venue,
                e.category AS event_category,
                e.date_time AS event_date_time
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.id = ?`
      )
      .get(bookingId) as BookingRow | undefined;

    if (!booking) {
      throw new AppError(`Booking with ID ${bookingId} not found.`, 404);
    }

    // Rule: Only the owner of the booking may cancel it
    if (booking.user_id !== userId) {
      throw new AppError('You are not authorized to cancel this booking.', 403);
    }

    // Rule: Prevent double cancellation
    if (booking.status === 'cancelled') {
      throw new AppError('This booking has already been cancelled.', 400);
    }

    // Rule: Only allow cancellation before the event starts
    const eventTimeMs = Date.parse(booking.event_date_time!);
    if (eventTimeMs <= Date.now()) {
      throw new AppError('Cannot cancel a booking after the event has started.', 400);
    }

    const updatedAt = new Date().toISOString();

    // Mark booking as cancelled
    db.prepare(`UPDATE bookings SET status = 'cancelled' WHERE id = ?`).run(bookingId);

    // Return the booked tickets back to the event's available seats
    db.prepare(
      `UPDATE events
       SET seats_available = seats_available + ?,
           updated_at = ?
       WHERE id = ?`
    ).run(booking.tickets, updatedAt, booking.event_id);

    const updatedRow = db
      .prepare(
        `SELECT b.*,
                e.event_code,
                e.name AS event_name,
                e.venue AS event_venue,
                e.category AS event_category,
                e.date_time AS event_date_time
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.id = ?`
      )
      .get(bookingId) as BookingRow;

    return toBookingItem(updatedRow);
  });

  return executeCancellation();
}
