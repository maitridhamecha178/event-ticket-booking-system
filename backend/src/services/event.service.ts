import { AppError } from '../errors/AppError';
import { EventRepository } from '../repositories/event.repository';
import {
  CreateEventInput,
  EventRecord,
  EventSearchFilters,
  UpdateEventInput,
} from '../types';

export class EventService {
  constructor(private readonly eventRepo: EventRepository) {}

  listUpcomingEvents(): EventRecord[] {
    return this.eventRepo.findUpcoming(new Date().toISOString());
  }

  searchEvents(filters: EventSearchFilters): EventRecord[] {
    if (filters.minPrice !== undefined && Number.isNaN(filters.minPrice)) {
      throw new AppError('minPrice must be a valid number.', 400);
    }
    if (filters.maxPrice !== undefined && Number.isNaN(filters.maxPrice)) {
      throw new AppError('maxPrice must be a valid number.', 400);
    }
    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      throw new AppError('minPrice cannot exceed maxPrice.', 400);
    }
    return this.eventRepo.search(filters);
  }

  createEvent(input: CreateEventInput): EventRecord {
    this.validateCreateInput(input);

    const existing = this.eventRepo.findByEventCode(input.event_code);
    if (existing) {
      throw new AppError(`Event code "${input.event_code.trim()}" already exists.`, 409);
    }

    const normalizedIso = new Date(input.date_time).toISOString();
    return this.eventRepo.create({
      ...input,
      date_time: normalizedIso,
    });
  }

  updateEvent(id: number, input: UpdateEventInput): EventRecord {
    const existing = this.eventRepo.findById(id);
    if (!existing) {
      throw new AppError('Event not found.', 404);
    }

    if (input.event_code !== undefined) {
      if (!input.event_code.trim()) {
        throw new AppError('Event code cannot be empty.', 400);
      }
      const conflict = this.eventRepo.findByEventCode(input.event_code);
      if (conflict && conflict.id !== id) {
        throw new AppError(`Event code "${input.event_code.trim()}" already exists.`, 409);
      }
    }

    if (input.name !== undefined && !input.name.trim()) {
      throw new AppError('Event name cannot be empty.', 400);
    }
    if (input.venue !== undefined && !input.venue.trim()) {
      throw new AppError('Venue cannot be empty.', 400);
    }
    if (input.category !== undefined && !input.category.trim()) {
      throw new AppError('Category cannot be empty.', 400);
    }
    if (input.date_time !== undefined) {
      const parsed = Date.parse(input.date_time);
      if (Number.isNaN(parsed)) {
        throw new AppError('Invalid date_time format.', 400);
      }
      input = { ...input, date_time: new Date(parsed).toISOString() };
    }
    if (input.ticket_price !== undefined) {
      if (typeof input.ticket_price !== 'number' || Number.isNaN(input.ticket_price) || input.ticket_price < 0) {
        throw new AppError('Ticket price must be a non-negative number.', 400);
      }
    }
    if (input.seats_available !== undefined) {
      if (!Number.isInteger(input.seats_available) || input.seats_available < 0) {
        throw new AppError('Seats available must be a non-negative integer.', 400);
      }
    }

    return this.eventRepo.update(id, input)!;
  }

  deleteEvent(id: number): void {
    const deleted = this.eventRepo.delete(id);
    if (!deleted) {
      throw new AppError('Event not found.', 404);
    }
  }

  addSeats(id: number, seats: unknown): EventRecord {
    if (typeof seats !== 'number' || !Number.isInteger(seats) || seats < 1) {
      throw new AppError('Seats to add must be a whole number of at least 1.', 400);
    }

    const updated = this.eventRepo.addSeats(id, seats);
    if (!updated) {
      throw new AppError('Event not found.', 404);
    }
    return updated;
  }

  private validateCreateInput(input: CreateEventInput): void {
    if (!input.event_code || !input.event_code.trim()) {
      throw new AppError('Event code is required.', 400);
    }
    if (!input.name || !input.name.trim()) {
      throw new AppError('Event name is required.', 400);
    }
    if (!input.venue || !input.venue.trim()) {
      throw new AppError('Venue is required.', 400);
    }
    if (!input.category || !input.category.trim()) {
      throw new AppError('Category is required.', 400);
    }
    if (!input.date_time || Number.isNaN(Date.parse(input.date_time))) {
      throw new AppError('A valid ISO date_time is required.', 400);
    }
    if (typeof input.ticket_price !== 'number' || Number.isNaN(input.ticket_price) || input.ticket_price < 0) {
      throw new AppError('Ticket price must be a non-negative number.', 400);
    }
    if (typeof input.seats_available !== 'number' || !Number.isInteger(input.seats_available) || input.seats_available < 0) {
      throw new AppError('Seats available must be a non-negative whole number.', 400);
    }
  }
}
