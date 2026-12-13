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
export async function createEventHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await createEvent(req.body ?? {});
    res.status(201).json({ event });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/events (Protected)
 * Lists all upcoming events.
 */
export async function listEventsHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const events = await listUpcomingEvents();
    res.status(200).json({ events });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/events/search (Protected)
 * Filters events by name, venue, category, date range, and/or price range.
 */
export async function searchEventsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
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

    const events = await searchEvents(filters);
    res.status(200).json({ events });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/events/:id (Admin only)
 */
export async function updateEventHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const eventId = parsePositiveIntParam(req.params.id, 'event id');
    const event = await updateEvent(eventId, req.body ?? {});
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/events/:id (Admin only)
 */
export async function deleteEventHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const eventId = parsePositiveIntParam(req.params.id, 'event id');
    await deleteEvent(eventId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/events/:id/add-seats (Admin only)
 */
export async function addSeatsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const eventId = parsePositiveIntParam(req.params.id, 'event id');
    const event = await addSeatsToEvent(eventId, req.body?.seats);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}