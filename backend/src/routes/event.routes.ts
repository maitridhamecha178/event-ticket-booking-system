import { Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { EventController } from '../controllers/event.controller';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware';

export function createEventRouter(
  eventController: EventController,
  bookingController: BookingController
): Router {
  const router = Router();

  // All event endpoints are protected by JWT authentication
  router.use(requireAuth);

  router.get('/', eventController.listUpcoming);
  router.get('/search', eventController.search);
  router.post('/', requireAdmin, eventController.create);
  router.put('/:id', requireAdmin, eventController.update);
  router.delete('/:id', requireAdmin, eventController.delete);
  router.post('/:id/add-seats', requireAdmin, eventController.addSeats);
  router.post('/:id/book', bookingController.book);

  return router;
}
