/**
 * Custom operational error class for predictable HTTP error responses.
 * Throwing AppError in services/controllers lets the centralized error middleware
 * return the exact HTTP status code and a clean JSON message.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;

    // Restore prototype chain so `err instanceof AppError` works reliably in TypeScript
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}
