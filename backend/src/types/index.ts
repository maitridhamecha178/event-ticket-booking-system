import { Request } from 'express';

export type UserRole = 'user' | 'admin';
export type ApiUserRole = UserRole | 'USER' | 'ADMIN';

export type BookingStatus = 'confirmed' | 'cancelled';

/**
 * Public-safe user representation returned in API responses (never includes passwordHash).
 */
export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: ApiUserRole;
  createdAt: string;
}

/**
 * Raw SQLite row shape for the users table.
 */
export interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

/**
 * Payload embedded inside signed JWT access tokens.
 */
export interface JwtPayload {
  userId: number;
  email: string;
  role: ApiUserRole;
}

/**
 * Express Request extended with authenticated user metadata populated by auth middleware.
 */
export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
}

/**
 * Domain model for an event returned by the API.
 */
export interface EventItem {
  id: number;
  eventCode: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  date_time: string;
  ticketPrice: number;
  ticket_price: number;
  seatsAvailable: number;
  seats_available: number;
  createdAt: string;
  created_at: string;
  updatedAt: string;
  updated_at: string;
}

/**
 * Raw SQLite row shape for the events table.
 */
export interface EventRow {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

/**
 * Input payload for creating a new event.
 */
export interface CreateEventInput {
  eventCode?: string;
  event_code?: string;
  name: string;
  venue: string;
  category: string;
  dateTime?: string;
  date_time?: string;
  ticketPrice?: number;
  ticket_price?: number;
  seatsAvailable?: number;
  seats_available?: number;
}

/**
 * Input payload for partially or fully updating an existing event.
 */
export type UpdateEventInput = Partial<CreateEventInput>;

/**
 * Query filters supported by GET /api/events/search.
 */
export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
}

/**
 * Domain model for a booking record returned by the API.
 */
export interface BookingItem {
  id: number;
  userId: number;
  user_id: number;
  eventId: number;
  event_id: number;
  tickets: number;
  totalPrice: number;
  total_price: number;
  bookedAt: string;
  booked_at: string;
  status: BookingStatus;
  user?: {
    id: number;
    name: string;
    email: string;
  };
  event?: {
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: string;
  };
}

/**
 * Raw SQLite row shape for the bookings table (with optional joined user/event columns).
 */
export interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
  user_name?: string;
  user_email?: string;
  event_code?: string;
  event_name?: string;
  event_venue?: string;
  event_category?: string;
  event_date_time?: string;
}

export type User = UserRow;
export type EventRecord = EventRow;
export type BookingRecord = BookingRow;

export type BookingWithEvent = BookingRow & {
  event_code: string;
  event_name: string;
  venue: string;
  category: string;
  event_date_time: string;
  current_ticket_price?: number;
};
