import cors from 'cors';
import Database from 'better-sqlite3';
import express, { Express, Request, Response } from 'express';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import authRoutes from './routes/auth.routes';
import bookingRoutes from './routes/booking.routes';
import eventRoutes from './routes/event.routes';

/**
 * Builds and configures the Express application.
 * Separating createApp() from server.ts allows integration tests to run
 * Supertest directly against the Express app without binding a network port.
 */
export function createApp(_db?: Database.Database): Express {
  const app = express();

  // Standard middleware
  app.use(cors());
  app.use(express.json());

  // Lightweight health check endpoint for uptime monitoring
  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Mount versioned API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/bookings', bookingRoutes);

  // Fallback 404 and centralized error handler (must be registered last)
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
