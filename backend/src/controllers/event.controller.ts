import { NextFunction, Request, Response } from 'express';
import {
  addSeatsToEvent,
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} from '../services/event.service';
import { EventSearchFilters } from '../types';
import { AppError } from '../utils/AppError';
import { parsePositiveIntParam } from '../utils/validators';

/**
 * Helper to safely parse optional numeric query parameters (e.g. minPrice, maxPrice).
 */
function parseOptionalQueryNumber(raw: unknown, fieldName: string): number | undefined {
  if (raw === undefined || raw === '') {
    return undefined;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new AppError(`${fieldName} must be a valid non-negative number.`, 400);
  }
  return value;
}

/**
 * POST /api/events (Admin only)
 */
export function createEventHandler(req: Request, res: Response, next: NextFunction): void {
  try {
    const event = createEvent(req.body ?? {});
    res.status(201).json({ event });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/events (Protected)
 * Lists all upcoming events.
 */
export function listEventsHandler(_req: Request, res: Response, next: NextFunction): void {
  try {
    const events = listUpcomingEvents();
    res.status(200).json({ events });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/events/search (Protected)
 * Filters events by name, venue, category, date range, and/or price range.
 */
export function searchEventsHandler(req: Request, res: Response, next: NextFunction): void {
  try {
    const filters: EventSearchFilters = {
      name: typeof req.query.name === 'string' ? req.query.name : undefined,
      venue: typeof req.query.venue === 'string' ? req.query.venue : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
      endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
      minPrice: parseOptionalQueryNumber(req.query.minPrice, 'minPrice'),
      maxPrice: parseOptionalQueryNumber(req.query.maxPrice, 'maxPrice'),
    };

    const events = searchEvents(filters);
    res.status(200).json({ events });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/events/:id (Admin only)
 */
export function updateEventHandler(req: Request, res: Response, next: NextFunction): void {
  try {
    const eventId = parsePositiveIntParam(req.params.id, 'event id');
    const event = updateEvent(eventId, req.body ?? {});
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/events/:id (Admin only)
 */
export function deleteEventHandler(req: Request, res: Response, next: NextFunction): void {
  try {
    const eventId = parsePositiveIntParam(req.params.id, 'event id');
    deleteEvent(eventId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/events/:id/add-seats (Admin only)
 */
export function addSeatsHandler(req: Request, res: Response, next: NextFunction): void {
  try {
    const eventId = parsePositiveIntParam(req.params.id, 'event id');
    const event = addSeatsToEvent(eventId, req.body?.seats);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}
