import { Router } from 'express';
import { bookTicketsHandler } from '../controllers/booking.controller';
import {
  addSeatsHandler,
  createEventHandler,
  deleteEventHandler,
  listEventsHandler,
  searchEventsHandler,
  updateEventHandler,
} from '../controllers/event.controller';
import { authenticate, requireAdmin } from '../middleware/auth.middleware';

const router = Router();

// All event endpoints require a valid JWT
router.use(authenticate);

// NOTE: '/search' is registered before '/:id' so Express does not match 'search' as an :id param
router.get('/search', searchEventsHandler);
router.get('/', listEventsHandler);

// Admin-only event management endpoints
router.post('/', requireAdmin, createEventHandler);
router.put('/:id', requireAdmin, updateEventHandler);
router.delete('/:id', requireAdmin, deleteEventHandler);
router.post('/:id/add-seats', requireAdmin, addSeatsHandler);

// Authenticated user booking endpoint
router.post('/:id/book', bookTicketsHandler);

export default router;
