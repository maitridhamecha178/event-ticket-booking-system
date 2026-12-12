export type UserRole = 'USER' | 'ADMIN';

export interface User {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

export interface SafeUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface AuthTokenPayload {
  userId: number;
  email: string;
  role: UserRole;
}

export interface EventRecord {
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

export interface CreateEventInput {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
}

export interface UpdateEventInput {
  event_code?: string;
  name?: string;
  venue?: string;
  category?: string;
  date_time?: string;
  ticket_price?: number;
  seats_available?: number;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingRecord {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
}

export interface BookingWithEvent extends BookingRecord {
  event_code: string;
  event_name: string;
  venue: string;
  category: string;
  event_date_time: string;
  current_ticket_price: number;
}
