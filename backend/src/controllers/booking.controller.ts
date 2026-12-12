import { NextFunction, Response } from 'express';
import { AppError } from '../errors/AppError';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { BookingService } from '../services/booking.service';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      const eventId = this.parseId(req.params.id, 'event ID');
      const userId = req.user!.userId;
      const booking = this.bookingService.bookTickets(userId, eventId, req.body?.tickets);
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  };

  myBookings = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      const bookings = this.bookingService.getUserBookings(req.user!.userId);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  };

  cancel = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      const bookingId = this.parseId(req.params.id, 'booking ID');
      const booking = this.bookingService.cancelBooking(req.user!.userId, bookingId);
      res.status(200).json({ booking });
    } catch (err) {
      next(err);
    }
  };

  private parseId(rawId: string, label: string): number {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id < 1) {
      throw new AppError(`Invalid ${label}.`, 400);
    }
    return id;
  }
}
