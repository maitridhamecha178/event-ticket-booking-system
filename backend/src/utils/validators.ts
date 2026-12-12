import { AppError } from './AppError';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates that a string field is present and non-empty after trimming.
 */
export function requireNonEmptyString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new AppError(`${fieldName} is required and must be a non-empty string.`, 400);
  }
  return value.trim();
}

/**
 * Validates and normalizes an email address to lowercase.
 */
export function validateEmail(value: unknown): string {
  const email = requireNonEmptyString(value, 'email').toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    throw new AppError('Please provide a valid email address.', 400);
  }
  return email;
}

/**
 * Validates that a route parameter (e.g. :id) is a positive whole number.
 */
export function parsePositiveIntParam(rawId: string, paramName = 'id'): number {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new AppError(`Invalid ${paramName}: must be a positive integer.`, 400);
  }
  return parsed;
}

/**
 * Validates an ISO-8601 date/time string and normalizes it to UTC ISO format
 * so SQLite lexicographical comparisons match chronological order.
 */
export function parseIsoDateTime(value: unknown, fieldName = 'dateTime'): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new AppError(`${fieldName} is required and must be a valid ISO date-time string.`, 400);
  }
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    throw new AppError(`${fieldName} must be a valid date and time.`, 400);
  }
  return new Date(timestamp).toISOString();
}

/**
 * Validates a non-negative finite number (used for ticket prices and price filters).
 */
export function parseNonNegativeNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new AppError(`${fieldName} must be a non-negative number.`, 400);
  }
  return Number(value.toFixed(2));
}

/**
 * Validates a non-negative whole number (used for initial seats available on an event).
 */
export function parseNonNegativeInteger(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new AppError(`${fieldName} must be a whole number of 0 or greater.`, 400);
  }
  return value;
}

/**
 * Validates a positive whole number >= 1 (used for ticket counts and adding seats).
 */
export function parsePositiveInteger(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new AppError(`${fieldName} must be a whole number of at least 1.`, 400);
  }
  return value;
}
