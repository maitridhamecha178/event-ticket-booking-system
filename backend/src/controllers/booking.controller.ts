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
export async function bookTicketsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const eventId = parsePositiveIntParam(req.params.id, 'event id');
    const booking = await bookEventTickets(req.user!.userId, eventId, req.body?.tickets);
    res.status(201).json({ booking });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/bookings (Admin only)
 * Returns all bookings across all users.
 */
export async function getAllBookingsHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const bookings = await listAllBookings();
    res.status(200).json({ bookings });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/bookings/me (Protected)
 * Returns all bookings created by the currently logged-in user.
 */
export async function getMyBookingsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const bookings = await listUserBookings(req.user!.userId);
    res.status(200).json({ bookings });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/bookings/:id/cancel (Protected)
 * Cancels a booking owned by the logged-in user before the event starts.
 */
export async function cancelBookingHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const bookingId = parsePositiveIntParam(req.params.id, 'booking id');
    const booking = await cancelUserBooking(req.user!.userId, bookingId);
    res.status(200).json({ booking });
  } catch (err) {
    next(err);
  }
}