import { NextFunction, Request, Response } from 'express';
import {
  bookEventTickets,
  cancelUserBooking,
  listAllBookings,
  listUserBookings,
} from '../services/booking.service';
import { AuthenticatedRequest } from '../types';
import { parsePositiveIntParam } from '../utils/validators';

/**
 * POST /api/events/:id/book (Protected)
 * Books the requested number of tickets for the authenticated user.
 */
export function bookTicketsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    const eventId = parsePositiveIntParam(req.params.id, 'event id');
    const booking = bookEventTickets(req.user!.userId, eventId, req.body?.tickets);
    res.status(201).json({ booking });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/bookings (Admin only)
 * Returns all bookings across all users.
 */
export function getAllBookingsHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  try {
    const bookings = listAllBookings();
    res.status(200).json({ bookings });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/bookings/me (Protected)
 * Returns all bookings created by the currently logged-in user.
 */
export function getMyBookingsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    const bookings = listUserBookings(req.user!.userId);
    res.status(200).json({ bookings });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/bookings/:id/cancel (Protected)
 * Cancels a booking owned by the logged-in user before the event starts.
 */
export function cancelBookingHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    const bookingId = parsePositiveIntParam(req.params.id, 'booking id');
    const booking = cancelUserBooking(req.user!.userId, bookingId);
    res.status(200).json({ booking });
  } catch (err) {
    next(err);
  }
}
