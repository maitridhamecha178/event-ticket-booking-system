import { AppError } from '../errors/AppError';
import { BookingRepository } from '../repositories/booking.repository';
import { EventRepository } from '../repositories/event.repository';
import { BookingRecord, BookingWithEvent } from '../types';

export class BookingService {
  constructor(
    private readonly bookingRepo: BookingRepository,
    private readonly eventRepo: EventRepository
  ) {}

  bookTickets(userId: number, eventId: number, tickets: unknown): BookingRecord {
    // Business rule: Ticket count must be a whole number >= 1
    if (typeof tickets !== 'number' || !Number.isInteger(tickets) || tickets < 1) {
      throw new AppError('Ticket count must be a whole number of at least 1.', 400);
    }

    const event = this.eventRepo.findById(eventId);
    if (!event) {
      throw new AppError('Event not found.', 404);
    }

    // Business rule: No past events can be booked
    if (Date.parse(event.date_time) <= Date.now()) {
      throw new AppError('Cannot book tickets for an event that has already started or passed.', 400);
    }

    // Business rule: Ticket count must not exceed seats available
    if (tickets > event.seats_available) {
      throw new AppError(
        `Only ${event.seats_available} seat(s) available for this event.`,
        400
      );
    }

    // Business rule: Store total_price = ticket price at time of booking * tickets
    const totalPrice = Number((event.ticket_price * tickets).toFixed(2));

    try {
      return this.bookingRepo.createBookingAtomically(userId, eventId, tickets, totalPrice);
    } catch (err) {
      if (err instanceof Error && err.message === 'INSUFFICIENT_SEATS') {
        throw new AppError('Insufficient seats available for this event.', 400);
      }
      throw err;
    }
  }

  getUserBookings(userId: number): BookingWithEvent[] {
    return this.bookingRepo.findByUserId(userId);
  }

  cancelBooking(userId: number, bookingId: number): BookingRecord {
    const booking = this.bookingRepo.findById(bookingId);
    if (!booking) {
      throw new AppError('Booking not found.', 404);
    }

    // Business rule: Only the user who made a booking can cancel it
    if (booking.user_id !== userId) {
      throw new AppError('You are not authorized to cancel this booking.', 403);
    }

    // Business rule: A booking cannot be cancelled twice
    if (booking.status === 'cancelled') {
      throw new AppError('This booking has already been cancelled.', 400);
    }

    const event = this.eventRepo.findById(booking.event_id);
    if (!event) {
      throw new AppError('Associated event not found.', 404);
    }

    // Business rule: Can only cancel before the event starts
    if (Date.parse(event.date_time) <= Date.now()) {
      throw new AppError('Cannot cancel a booking after the event has started.', 400);
    }

    try {
      return this.bookingRepo.cancelBookingAtomically(
        booking.id,
        booking.event_id,
        booking.tickets
      );
    } catch (err) {
      if (err instanceof Error && err.message === 'ALREADY_CANCELLED') {
        throw new AppError('This booking has already been cancelled.', 400);
      }
      throw err;
    }
  }
}
