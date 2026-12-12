import Database from 'better-sqlite3';
import {
  CreateEventInput,
  EventRecord,
  EventSearchFilters,
  UpdateEventInput,
} from '../types';

export class EventRepository {
  constructor(private readonly db: Database.Database) {}

  findById(id: number): EventRecord | undefined {
    return this.db
      .prepare('SELECT * FROM events WHERE id = ?')
      .get(id) as EventRecord | undefined;
  }

  findByEventCode(eventCode: string): EventRecord | undefined {
    return this.db
      .prepare('SELECT * FROM events WHERE event_code = ?')
      .get(eventCode.trim()) as EventRecord | undefined;
  }

  findUpcoming(nowIso: string): EventRecord[] {
    return this.db
      .prepare('SELECT * FROM events WHERE date_time > ? ORDER BY date_time ASC')
      .all(nowIso) as EventRecord[];
  }

  findAll(): EventRecord[] {
    return this.db
      .prepare('SELECT * FROM events ORDER BY date_time ASC')
      .all() as EventRecord[];
  }

  search(filters: EventSearchFilters): EventRecord[] {
    const conditions: string[] = [];
    const params: unknown[] = [];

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
      conditions.push('date_time >= ?');
      params.push(filters.startDate);
    }
    if (filters.endDate) {
      conditions.push('date_time <= ?');
      params.push(filters.endDate);
    }
    if (filters.minPrice !== undefined) {
      conditions.push('ticket_price >= ?');
      params.push(filters.minPrice);
    }
    if (filters.maxPrice !== undefined) {
      conditions.push('ticket_price <= ?');
      params.push(filters.maxPrice);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return this.db
      .prepare(`SELECT * FROM events ${whereClause} ORDER BY date_time ASC`)
      .all(...params) as EventRecord[];
  }

  create(input: CreateEventInput): EventRecord {
    const result = this.db
      .prepare(`
        INSERT INTO events
          (event_code, name, venue, category, date_time, ticket_price, seats_available)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        (input.eventCode ?? input.event_code)!.trim(),
        input.name.trim(),
        input.venue.trim(),
        input.category.trim().toLowerCase(),
        (input.dateTime ?? input.date_time)!,
        (input.ticketPrice ?? input.ticket_price)!,
        (input.seatsAvailable ?? input.seats_available)!
      );

    return this.findById(Number(result.lastInsertRowid))!;
  }

  update(id: number, input: UpdateEventInput): EventRecord | undefined {
    const existing = this.findById(id);
    if (!existing) return undefined;

    const merged = {
      event_code:
        input.eventCode !== undefined
          ? input.eventCode.trim()
          : input.event_code !== undefined
            ? input.event_code.trim()
            : existing.event_code,
      name: input.name !== undefined ? input.name.trim() : existing.name,
      venue: input.venue !== undefined ? input.venue.trim() : existing.venue,
      category:
        input.category !== undefined ? input.category.trim().toLowerCase() : existing.category,
      date_time:
        input.dateTime !== undefined
          ? input.dateTime
          : input.date_time !== undefined
            ? input.date_time
            : existing.date_time,
      ticket_price:
        input.ticketPrice !== undefined
          ? input.ticketPrice
          : input.ticket_price !== undefined
            ? input.ticket_price
            : existing.ticket_price,
      seats_available:
        input.seatsAvailable !== undefined
          ? input.seatsAvailable
          : input.seats_available !== undefined
            ? input.seats_available
            : existing.seats_available,
    };

    this.db
      .prepare(`
        UPDATE events
        SET event_code = ?,
            name = ?,
            venue = ?,
            category = ?,
            date_time = ?,
            ticket_price = ?,
            seats_available = ?,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ?
      `)
      .run(
        merged.event_code,
        merged.name,
        merged.venue,
        merged.category,
        merged.date_time,
        merged.ticket_price,
        merged.seats_available,
        id
      );

    return this.findById(id);
  }

  delete(id: number): boolean {
    const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return result.changes > 0;
  }

  addSeats(id: number, seatsToAdd: number): EventRecord | undefined {
    const result = this.db
      .prepare(`
        UPDATE events
        SET seats_available = seats_available + ?,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ?
      `)
      .run(seatsToAdd, id);

    if (result.changes === 0) return undefined;
    return this.findById(id);
  }
}
