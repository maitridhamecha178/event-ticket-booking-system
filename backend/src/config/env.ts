import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from .env file into process.env
dotenv.config();

/**
 * Centralized runtime configuration.
 * Keeping all environment parsing in one module prevents scattered process.env lookups.
 */
export const env = {
  port: Number(process.env.PORT) || 4000,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  dbPath: path.resolve(
    process.cwd(),
    process.env.DB_PATH || path.join('data', 'event_booking.sqlite')
  ),
};
