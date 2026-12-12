import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  // Handle SQLite unique constraint errors gracefully if any slip past service checks
  if (err.message && err.message.includes('UNIQUE constraint failed')) {
    res.status(409).json({ error: 'A record with this unique value already exists.' });
    return;
  }

  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
}
