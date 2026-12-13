import { getDatabase } from '../db/database';
import { BookingItem, BookingRow, EventRow } from '../types';
import { AppError } from '../utils/AppError';
import { parsePositiveInteger } from '../utils/validators';

/**
 * Maps a raw SQLite booking row (with optional joined user/event fields) to a clean API model.
 */
function toBookingItem(row: BookingRow): BookingItem {
  const booking: BookingItem = {
    id: Number(row.id),
    userId: Number(row.user_id),
    user_id: Number(row.user_id),
    eventId: Number(row.event_id),
    event_id: Number(row.event_id),
    tickets: Number(row.tickets),
    totalPrice: Number(row.total_price),
    total_price: Number(row.total_price),
    bookedAt: row.booked_at,
    booked_at: row.booked_at,
    status: row.status,
  };

  if (row.user_email !== undefined && row.user_email !== null) {
    booking.user = {
      id: Number(row.user_id),
      name: row.user_name!,
      email: row.user_email,
    };
  }

  if (row.event_code !== undefined && row.event_code !== null) {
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
 * Books tickets for an event inside an atomic transaction.
 */
export async function bookEventTickets(
  userId: number,
  eventId: number,
  rawTickets: unknown
): Promise<BookingItem> {
  const tickets = parsePositiveInteger(rawTickets, 'tickets');
  const db = getDatabase();
  const tx = await db.transaction('write');

  try {
    const eventResult = await tx.execute({
      sql: 'SELECT * FROM events WHERE id = ?',
      args: [eventId],
    });
    const event = eventResult.rows[0] as unknown as EventRow | undefined;

    if (!event) {
      throw new AppError(`Event with ID ${eventId} not found.`, 404);
    }

    const eventTimeMs = Date.parse(event.date_time);
    if (eventTimeMs <= Date.now()) {
      throw new AppError('Cannot book tickets for an event that has already passed.', 400);
    }

    if (tickets > Number(event.seats_available)) {
      throw new AppError(
        `Only ${event.seats_available} seat(s) available, cannot book ${tickets} ticket(s).`,
        400
      );
    }

    const totalPrice = Number((Number(event.ticket_price) * tickets).toFixed(2));
    const nowIso = new Date().toISOString();

    await tx.execute({
      sql: `UPDATE events
            SET seats_available = seats_available - ?,
                updated_at = ?
            WHERE id = ?`,
      args: [tickets, nowIso, eventId],
    });

    const insertResult = await tx.execute({
      sql: `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status)
            VALUES (?, ?, ?, ?, ?, 'confirmed')`,
      args: [userId, eventId, tickets, totalPrice, nowIso],
    });

    const createdResult = await tx.execute({
      sql: `SELECT b.*,
                   e.event_code,
                   e.name AS event_name,
                   e.venue AS event_venue,
                   e.category AS event_category,
                   e.date_time AS event_date_time
            FROM bookings b
            INNER JOIN events e ON e.id = b.event_id
            WHERE b.id = ?`,
      args: [Number(insertResult.lastInsertRowid)],
    });

    await tx.commit();
    const createdRow = createdResult.rows[0] as unknown as BookingRow;
    return toBookingItem(createdRow);
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      // ignore rollback error if transaction already closed
    }
    throw err;
  }
}

/**
 * Returns all bookings belonging to the authenticated user, ordered newest to oldest.
 */
export async function listUserBookings(userId: number): Promise<BookingItem[]> {
  const db = getDatabase();

  const result = await db.execute({
    sql: `SELECT b.*,
                 e.event_code,
                 e.name AS event_name,
                 e.venue AS event_venue,
                 e.category AS event_category,
                 e.date_time AS event_date_time
          FROM bookings b
          INNER JOIN events e ON e.id = b.event_id
          WHERE b.user_id = ?
          ORDER BY b.booked_at DESC, b.id DESC`,
    args: [userId],
  });

  const rows = result.rows as unknown as BookingRow[];
  return rows.map(toBookingItem);
}

/**
 * Returns all bookings across all users (Admin only), ordered newest to oldest.
 */
export async function listAllBookings(): Promise<BookingItem[]> {
  const db = getDatabase();

  const result = await db.execute(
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
  );

  const rows = result.rows as unknown as BookingRow[];
  return rows.map(toBookingItem);
}

/**
 * Cancels an existing booking inside an atomic transaction.
 */
export async function cancelUserBooking(
  userId: number,
  bookingId: number
): Promise<BookingItem> {
  const db = getDatabase();
  const tx = await db.transaction('write');

  try {
    const bookingResult = await tx.execute({
      sql: `SELECT b.*,
                   e.event_code,
                   e.name AS event_name,
                   e.venue AS event_venue,
                   e.category AS event_category,
                   e.date_time AS event_date_time
            FROM bookings b
            INNER JOIN events e ON e.id = b.event_id
            WHERE b.id = ?`,
      args: [bookingId],
    });
    const booking = bookingResult.rows[0] as unknown as BookingRow | undefined;

    if (!booking) {
      throw new AppError(`Booking with ID ${bookingId} not found.`, 404);
    }

    if (Number(booking.user_id) !== userId) {
      throw new AppError('You are not authorized to cancel this booking.', 403);
    }

    if (booking.status === 'cancelled') {
      throw new AppError('This booking has already been cancelled.', 400);
    }

    const eventTimeMs = Date.parse(booking.event_date_time!);
    if (eventTimeMs <= Date.now()) {
      throw new AppError('Cannot cancel a booking after the event has started.', 400);
    }

    const updatedAt = new Date().toISOString();

    await tx.execute({
      sql: `UPDATE bookings SET status = 'cancelled' WHERE id = ?`,
      args: [bookingId],
    });

    await tx.execute({
      sql: `UPDATE events
            SET seats_available = seats_available + ?,
                updated_at = ?
            WHERE id = ?`,
      args: [Number(booking.tickets), updatedAt, Number(booking.event_id)],
    });

    const updatedResult = await tx.execute({
      sql: `SELECT b.*,
                   e.event_code,
                   e.name AS event_name,
                   e.venue AS event_venue,
                   e.category AS event_category,
                   e.date_time AS event_date_time
            FROM bookings b
            INNER JOIN events e ON e.id = b.event_id
            WHERE b.id = ?`,
      args: [bookingId],
    });

    await tx.commit();
    const updatedRow = updatedResult.rows[0] as unknown as BookingRow;
    return toBookingItem(updatedRow);
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      // ignore rollback error if transaction already closed
    }
    throw err;
  }
}