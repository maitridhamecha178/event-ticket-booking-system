import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { EventService } from '../services/event.service';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  listUpcoming = (_req: Request, res: Response, next: NextFunction): void => {
    try {
      const events = this.eventService.listUpcomingEvents();
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };

  search = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const { name, venue, category, startDate, endDate, minPrice, maxPrice } = req.query;

      const events = this.eventService.searchEvents({
        name: typeof name === 'string' && name.trim() ? name : undefined,
        venue: typeof venue === 'string' && venue.trim() ? venue : undefined,
        category: typeof category === 'string' && category.trim() ? category : undefined,
        startDate: typeof startDate === 'string' && startDate.trim() ? startDate : undefined,
        endDate: typeof endDate === 'string' && endDate.trim() ? endDate : undefined,
        minPrice:
          typeof minPrice === 'string' && minPrice.trim() !== ''
            ? Number(minPrice)
            : undefined,
        maxPrice:
          typeof maxPrice === 'string' && maxPrice.trim() !== ''
            ? Number(maxPrice)
            : undefined,
      });

      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };

  create = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const event = this.eventService.createEvent(req.body);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };

  update = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = this.parseId(req.params.id);
      const event = this.eventService.updateEvent(id, req.body);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  delete = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = this.parseId(req.params.id);
      this.eventService.deleteEvent(id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };

  addSeats = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = this.parseId(req.params.id);
      const event = this.eventService.addSeats(id, req.body?.seats);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  private parseId(rawId: string): number {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id < 1) {
      throw new AppError('Invalid event ID.', 400);
    }
    return id;
  }
}
