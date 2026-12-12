import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';

/**
 * Handles requests to undefined API routes with a consistent JSON 404 response.
 */
export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Centralized Express error handler.
 * Converts AppError instances and malformed JSON syntax errors into clean HTTP responses,
 * while hiding internal stack traces on unexpected 500 errors.
 */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
    });
    return;
  }

  // Handle invalid JSON payloads sent by clients
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      error: 'Invalid JSON payload in request body.',
    });
    return;
  }

  console.error('Unhandled server error:', err);
  res.status(500).json({
    error: 'Internal server error.',
  });
}
