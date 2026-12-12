// Thin fetch wrapper around the EventHub REST API.
const BASE = import.meta.env.VITE_API_URL || '/api';

export const tokenStore = {
  get: () => localStorage.getItem('eh_token'),
  set: (t) => localStorage.setItem('eh_token', t),
  clear: () => localStorage.removeItem('eh_token'),
};

async function request(path, { method = 'GET', body } = {}) {
  const token = tokenStore.get();
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // An expired/invalid token on a protected call → tell the app to log out.
    if (res.status === 401 && token) window.dispatchEvent(new Event('eh:unauthorized'));
    throw new Error(data.error || 'Something went wrong.');
  }
  return data;
}

export const api = {
  login: (b) => request('/auth/login', { method: 'POST', body: b }),
  register: (b) => request('/auth/register', { method: 'POST', body: b }),

  // No filters → upcoming events only; with filters → /search (which also returns past events).
  events: (filters = {}) => {
    const qs = new URLSearchParams(
      Object.entries(filters).filter(([, v]) => v !== '' && v != null)
    ).toString();
    return request(qs ? `/events/search?${qs}` : '/events').then((d) => d.events);
  },
  // Admin view: every event, including past ones (empty search = no conditions).
  allEvents: () => request('/events/search').then((d) => d.events),
  createEvent: (b) => request('/events', { method: 'POST', body: b }),
  updateEvent: (id, b) => request(`/events/${id}`, { method: 'PUT', body: b }),
  deleteEvent: (id) => request(`/events/${id}`, { method: 'DELETE' }),
  addSeats: (id, seats) => request(`/events/${id}/add-seats`, { method: 'POST', body: { seats } }),

  book: (id, tickets) => request(`/events/${id}/book`, { method: 'POST', body: { tickets } }),
  allBookings: () => request('/bookings').then((d) => d.bookings),
  myBookings: () => request('/bookings/me').then((d) => d.bookings),
  cancelBooking: (id) => request(`/bookings/${id}/cancel`, { method: 'POST' }),
};
