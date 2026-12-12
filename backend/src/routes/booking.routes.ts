import { Router } from 'express';
import {
  cancelBookingHandler,
  getAllBookingsHandler,
  getMyBookingsHandler,
} from '../controllers/booking.controller';
import { authenticate, requireAdmin } from '../middleware/auth.middleware';

const router = Router();

// All booking endpoints require a valid JWT
router.use(authenticate);

// Admin-only endpoint to view all users' bookings
router.get('/', requireAdmin, getAllBookingsHandler);

// Authenticated user booking endpoints
router.get('/me', getMyBookingsHandler);
router.post('/:id/cancel', cancelBookingHandler);

export default router;
