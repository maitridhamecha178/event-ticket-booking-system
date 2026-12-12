import Database from 'better-sqlite3';
import cors from 'cors';
import express, { Express } from 'express';
import { env } from './config/env';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { errorHandler } from './middleware/error.middleware';
import { BookingRepository } from './repositories/booking.repository';
import { EventRepository } from './repositories/event.repository';
import { UserRepository } from './repositories/user.repository';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';
import { AuthService } from './services/auth.service';
import { BookingService } from './services/booking.service';
import { EventService } from './services/event.service';

export function createApp(db: Database.Database): Express {
  const app = express();

  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json());

  // Dependency Injection (SOLID: Dependency Inversion)
  const userRepo = new UserRepository(db);
  const eventRepo = new EventRepository(db);
  const bookingRepo = new BookingRepository(db);

  const authService = new AuthService(userRepo);
  const eventService = new EventService(eventRepo);
  const bookingService = new BookingService(bookingRepo, eventRepo);

  const authController = new AuthController(authService);
  const eventController = new EventController(eventService);
  const bookingController = new BookingController(bookingService);

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authController));
  app.use('/api/events', createEventRouter(eventController, bookingController));
  app.use('/api/bookings', createBookingRouter(bookingController));

  app.use(errorHandler);

  return app;
}
