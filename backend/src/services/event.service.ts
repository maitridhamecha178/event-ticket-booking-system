import { getDatabase } from '../db/database';
import {
  CreateEventInput,
  EventItem,
  EventRow,
  EventSearchFilters,
  UpdateEventInput,
} from '../types';
import { AppError } from '../utils/AppError';
import {
  parseIsoDateTime,
  parseNonNegativeInteger,
  parseNonNegativeNumber,
  parsePositiveInteger,
  requireNonEmptyString,
} from '../utils/validators';

/**
 * Maps a raw SQLite events row into the camelCase API response model.
 */
export function toEventItem(row: EventRow): EventItem {
  return {
    id: Number(row.id),
    eventCode: row.event_code,
    event_code: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: row.date_time,
    date_time: row.date_time,
    ticketPrice: Number(row.ticket_price),
    ticket_price: Number(row.ticket_price),
    seatsAvailable: Number(row.seats_available),
    seats_available: Number(row.seats_available),
    createdAt: row.created_at,
    created_at: row.created_at,
    updatedAt: row.updated_at,
    updated_at: row.updated_at,
  };
}

/**
 * Creates a new event (Admin only).
 * Business Rule: Event codes must be unique across all events.
 */
export async function createEvent(raw: Record<string, unknown>): Promise<EventItem> {
  const input = {
    eventCode: requireNonEmptyString(
      raw.eventCode !== undefined ? raw.eventCode : raw.event_code,
      'eventCode'
    ),
    name: requireNonEmptyString(raw.name, 'name'),
    venue: requireNonEmptyString(raw.venue, 'venue'),
    category: requireNonEmptyString(raw.category, 'category'),
    dateTime: parseIsoDateTime(
      raw.dateTime !== undefined ? raw.dateTime : raw.date_time,
      'dateTime'
    ),
    ticketPrice: parseNonNegativeNumber(
      raw.ticketPrice !== undefined ? raw.ticketPrice : raw.ticket_price,
      'ticketPrice'
    ),
    seatsAvailable: parseNonNegativeInteger(
      raw.seatsAvailable !== undefined ? raw.seatsAvailable : raw.seats_available,
      'seatsAvailable'
    ),
  };

  const db = getDatabase();

  const duplicateResult = await db.execute({
    sql: 'SELECT id FROM events WHERE event_code = ?',
    args: [input.eventCode],
  });
  if (duplicateResult.rows.length > 0) {
    throw new AppError(
      `Event code '${input.eventCode}' already exists. Please use a unique event code.`,
      409
    );
  }

  const result = await db.execute({
    sql: `INSERT INTO events (
            event_code, name, venue, category, date_time, ticket_price, seats_available
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [
      input.eventCode,
      input.name,
      input.venue,
      input.category,
      input.dateTime,
      input.ticketPrice,
      input.seatsAvailable,
    ],
  });

  const createdResult = await db.execute({
    sql: 'SELECT * FROM events WHERE id = ?',
    args: [Number(result.lastInsertRowid)],
  });
  const created = createdResult.rows[0] as unknown as EventRow;

  return toEventItem(created);
}

/**
 * Returns all upcoming events (date_time in the future), ordered chronologically.
 */
export async function listUpcomingEvents(): Promise<EventItem[]> {
  const db = getDatabase();
  const nowIso = new Date().toISOString();

  const result = await db.execute({
    sql: `SELECT * FROM events
          WHERE date_time > ?
          ORDER BY date_time ASC`,
    args: [nowIso],
  });

  const rows = result.rows as unknown as EventRow[];
  return rows.map(toEventItem);
}

/**
 * Searches events by any combination of name, venue, category, date range, and price range.
 */
export async function searchEvents(filters: EventSearchFilters): Promise<EventItem[]> {
  const db = getDatabase();
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filters.name) {
    conditions.push('LOWER(name) LIKE ?');
    params.push(`%${filters.name.trim().toLowerCase()}%`);
  }

  if (filters.venue) {
    conditions.push('LOWER(venue) LIKE ?');
    params.push(`%${filters.venue.trim().toLowerCase()}%`);
  }

  if (filters.category) {
    conditions.push('LOWER(category) = ?');
    params.push(filters.category.trim().toLowerCase());
  }

  if (filters.startDate) {
    const startIso = parseIsoDateTime(filters.startDate, 'startDate');
    conditions.push('date_time >= ?');
    params.push(startIso);
  }

  if (filters.endDate) {
    const endIso = parseIsoDateTime(filters.endDate, 'endDate');
    conditions.push('date_time <= ?');
    params.push(endIso);
  }

  if (filters.minPrice !== undefined) {
    conditions.push('ticket_price >= ?');
    params.push(filters.minPrice);
  }

  if (filters.maxPrice !== undefined) {
    conditions.push('ticket_price <= ?');
    params.push(filters.maxPrice);
  }

  if (
    filters.minPrice !== undefined &&
    filters.maxPrice !== undefined &&
    filters.minPrice > filters.maxPrice
  ) {
    throw new AppError('minPrice cannot be greater than maxPrice.', 400);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const query = `SELECT * FROM events ${whereClause} ORDER BY date_time ASC`;

  const result = await db.execute({ sql: query, args: params });
  const rows = result.rows as unknown as EventRow[];
  return rows.map(toEventItem);
}

/**
 * Updates an existing event's details (Admin only).
 */
export async function updateEvent(
  eventId: number,
  raw: Record<string, unknown>
): Promise<EventItem> {
  const db = getDatabase();
  const existingResult = await db.execute({
    sql: 'SELECT * FROM events WHERE id = ?',
    args: [eventId],
  });
  const existing = existingResult.rows[0] as unknown as EventRow | undefined;

  if (!existing) {
    throw new AppError(`Event with ID ${eventId} not found.`, 404);
  }

  const updates: UpdateEventInput = {};

  if (raw.eventCode !== undefined || raw.event_code !== undefined) {
    updates.eventCode = requireNonEmptyString(
      raw.eventCode !== undefined ? raw.eventCode : raw.event_code,
      'eventCode'
    );
  }
  if (raw.name !== undefined) {
    updates.name = requireNonEmptyString(raw.name, 'name');
  }
  if (raw.venue !== undefined) {
    updates.venue = requireNonEmptyString(raw.venue, 'venue');
  }
  if (raw.category !== undefined) {
    updates.category = requireNonEmptyString(raw.category, 'category');
  }
  if (raw.dateTime !== undefined || raw.date_time !== undefined) {
    updates.dateTime = parseIsoDateTime(
      raw.dateTime !== undefined ? raw.dateTime : raw.date_time,
      'dateTime'
    );
  }
  if (raw.ticketPrice !== undefined || raw.ticket_price !== undefined) {
    updates.ticketPrice = parseNonNegativeNumber(
      raw.ticketPrice !== undefined ? raw.ticketPrice : raw.ticket_price,
      'ticketPrice'
    );
  }
  if (raw.seatsAvailable !== undefined || raw.seats_available !== undefined) {
    updates.seatsAvailable = parseNonNegativeInteger(
      raw.seatsAvailable !== undefined ? raw.seatsAvailable : raw.seats_available,
      'seatsAvailable'
    );
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError('Provide at least one field to update.', 400);
  }

  if (updates.eventCode !== undefined) {
    const duplicateResult = await db.execute({
      sql: 'SELECT id FROM events WHERE event_code = ? AND id != ?',
      args: [updates.eventCode, eventId],
    });
    if (duplicateResult.rows.length > 0) {
      throw new AppError(
        `Event code '${updates.eventCode}' is already in use by another event.`,
        409
      );
    }
  }

  const nextEventCode = updates.eventCode ?? existing.event_code;
  const nextName = updates.name ?? existing.name;
  const nextVenue = updates.venue ?? existing.venue;
  const nextCategory = updates.category ?? existing.category;
  const nextDateTime = updates.dateTime ?? existing.date_time;
  const nextTicketPrice = updates.ticketPrice ?? Number(existing.ticket_price);
  const nextSeatsAvailable = updates.seatsAvailable ?? Number(existing.seats_available);
  const updatedAt = new Date().toISOString();

  await db.execute({
    sql: `UPDATE events
          SET event_code = ?,
              name = ?,
              venue = ?,
              category = ?,
              date_time = ?,
              ticket_price = ?,
              seats_available = ?,
              updated_at = ?
          WHERE id = ?`,
    args: [
      nextEventCode,
      nextName,
      nextVenue,
      nextCategory,
      nextDateTime,
      nextTicketPrice,
      nextSeatsAvailable,
      updatedAt,
      eventId,
    ],
  });

  const updatedResult = await db.execute({
    sql: 'SELECT * FROM events WHERE id = ?',
    args: [eventId],
  });
  const updatedRow = updatedResult.rows[0] as unknown as EventRow;
  return toEventItem(updatedRow);
}

/**
 * Deletes an event by ID (Admin only).
 */
export async function deleteEvent(eventId: number): Promise<void> {
  const db = getDatabase();
  const result = await db.execute({
    sql: 'DELETE FROM events WHERE id = ?',
    args: [eventId],
  });

  if (result.rowsAffected === 0) {
    throw new AppError(`Event with ID ${eventId} not found.`, 404);
  }
}

/**
 * Adds additional seats to an existing event (Admin only).
 */
export async function addSeatsToEvent(eventId: number, rawSeats: unknown): Promise<EventItem> {
  const seatsToAdd = parsePositiveInteger(rawSeats, 'seats');
  const db = getDatabase();

  const existingResult = await db.execute({
    sql: 'SELECT * FROM events WHERE id = ?',
    args: [eventId],
  });
  const existing = existingResult.rows[0] as unknown as EventRow | undefined;

  if (!existing) {
    throw new AppError(`Event with ID ${eventId} not found.`, 404);
  }

  const updatedAt = new Date().toISOString();
  await db.execute({
    sql: `UPDATE events
          SET seats_available = seats_available + ?,
              updated_at = ?
          WHERE id = ?`,
    args: [seatsToAdd, updatedAt, eventId],
  });

  const updatedResult = await db.execute({
    sql: 'SELECT * FROM events WHERE id = ?',
    args: [eventId],
  });
  const updatedRow = updatedResult.rows[0] as unknown as EventRow;
  return toEventItem(updatedRow);
}