import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useAuth, useToast } from '../context.jsx';
import { EventForm, SeatsForm } from '../EventModals.jsx';
import { CoverImage, Empty, EventId, Field, Modal, Spinner, fmtDate, hasStarted, money } from '../ui.jsx';

const EMPTY_FILTERS = { name: '', venue: '', category: '', minPrice: '', maxPrice: '', startDate: '', endDate: '' };

/** Dashboard: upcoming events + search/filter + booking (plus inline admin controls). */
export default function EventsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role?.toLowerCase() === 'admin';
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(null);   // event currently being booked
  const [editing, setEditing] = useState(null);   // null | 'new' | event object (admin)
  const [seatsFor, setSeatsFor] = useState(null); // event receiving extra seats (admin)
  const requestIdRef = useRef(0);

  const load = async () => {
    const reqId = ++requestIdRef.current;
    try {
      // Date inputs are plain dates; make endDate inclusive of the whole day.
      const f = { ...filters };
      if (f.startDate) f.startDate = new Date(`${f.startDate}T00:00:00`).toISOString();
      if (f.endDate) f.endDate = new Date(`${f.endDate}T23:59:59`).toISOString();
      const list = await api.events(f);
      if (reqId !== requestIdRef.current) return;
      setEvents(list);
      // Remember every category seen so the dropdown doesn't shrink after filtering.
      setCategories((c) => [...new Set([...c, ...list.map((e) => e.category)])].sort());
    } catch (err) {
      if (reqId === requestIdRef.current) toast(err.message, 'error');
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  };

  // Debounce: re-query the API shortly after the user stops typing.
  useEffect(() => {
    const t = setTimeout(load, 350);
    // Refresh every 30s and when the tab regains focus so newly published events appear.
    const poll = setInterval(load, 30000);
    window.addEventListener('focus', load);
    return () => { clearTimeout(t); clearInterval(poll); window.removeEventListener('focus', load); };
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (ev) => {
    if (!window.confirm(`Delete "${ev.name}"? This cannot be undone.`)) return;
    try {
      await api.deleteEvent(ev.id);
      toast('Event deleted.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });
  const isFiltered = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  return (
    <>
      <CoverImage category="concert" seed="hero" width={1400} className="mb-8 rounded-3xl">
        <section className="p-8 pt-14 text-white sm:pt-20">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-4xl font-extrabold">Upcoming events</h1>
              <p className="mt-1 text-slate-200">Find something worth leaving the house for.</p>
            </div>
            {isAdmin && (
              <button className="btn-primary" onClick={() => setEditing('new')}>+ New event</button>
            )}
          </div>
          <input className="input mt-5 max-w-xl !border-transparent !text-slate-800" placeholder="🔍  Search events by name…"
            value={filters.name} onChange={set('name')} />
        </section>
      </CoverImage>

      {/* Filters */}
      <section className="mb-8 grid gap-3 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6">
        <Field label="Venue"><input className="input" value={filters.venue} onChange={set('venue')} placeholder="Any" /></Field>
        <Field label="Category">
          <select className="input" value={filters.category} onChange={set('category')}>
            <option value="">All</option>
            {categories.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
          </select>
        </Field>
        <Field label="Min ₹"><input type="number" min="0" className="input" value={filters.minPrice} onChange={set('minPrice')} /></Field>
        <Field label="Max ₹"><input type="number" min="0" className="input" value={filters.maxPrice} onChange={set('maxPrice')} /></Field>
        <Field label="From"><input type="date" className="input" value={filters.startDate} onChange={set('startDate')} /></Field>
        <Field label="To"><input type="date" className="input" value={filters.endDate} onChange={set('endDate')} /></Field>
        {isFiltered && (
          <button onClick={() => setFilters(EMPTY_FILTERS)} className="btn-ghost sm:col-span-2 lg:col-span-6">Clear all filters</button>
        )}
      </section>

      {loading ? <Spinner /> : events.length === 0 ? (
        <Empty icon="🎭" title="No events found" text="Try adjusting your search or filters." />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => (
            <EventCard
              key={ev.id}
              ev={ev}
              isAdmin={isAdmin}
              onBook={() => setBooking(ev)}
              onEdit={() => setEditing(ev)}
              onAddSeats={() => setSeatsFor(ev)}
              onDelete={() => remove(ev)}
            />
          ))}
        </div>
      )}

      {booking && (
        <BookModal ev={booking} onClose={() => setBooking(null)}
          onDone={() => { setBooking(null); load(); }} />
      )}
      {editing && (
        <EventForm
          event={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
      {seatsFor && (
        <SeatsForm
          event={seatsFor}
          onClose={() => setSeatsFor(null)}
          onSaved={() => { setSeatsFor(null); load(); }}
        />
      )}
    </>
  );
}

function EventCard({ ev, isAdmin, onBook, onEdit, onAddSeats, onDelete }) {
  const started = hasStarted(ev.dateTime);
  const soldOut = ev.seatsAvailable === 0;
  // Button is disabled when the event is sold out or already started.
  const label = started ? 'Event started' : soldOut ? 'Sold out' : 'Book now';

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
      <CoverImage category={ev.category} seed={ev.eventCode} className="h-48">
        <div className="flex h-full items-end justify-between p-4">
          <span className="rounded-full bg-white/25 px-3 py-1 text-xs font-bold capitalize text-white backdrop-blur">{ev.category}</span>
          {(started || soldOut) && (
            <span className="rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white">{started ? 'Started' : 'Sold out'}</span>
          )}
        </div>
      </CoverImage>
      <div className="flex flex-1 flex-col p-5">
        <EventId code={ev.eventCode} className="self-start" />
        <h3 className="mt-2 text-lg font-bold leading-snug">{ev.name}</h3>
        <p className="mt-2 text-sm text-slate-500">📍 {ev.venue}</p>
        <p className="text-sm text-slate-500">🗓️ {fmtDate(ev.dateTime)}</p>
        <div className="mt-auto flex items-end justify-between pt-5">
          <div>
            <div className="text-xl font-extrabold text-indigo-600">{money(ev.ticketPrice)}</div>
            <div className={`text-xs font-semibold ${ev.seatsAvailable <= 10 ? 'text-rose-500' : 'text-slate-400'}`}>
              {soldOut ? 'No seats left' : `${ev.seatsAvailable} seats left`}
            </div>
          </div>
          <button className="btn-primary" disabled={started || soldOut} onClick={onBook}>{label}</button>
        </div>
        {isAdmin && (
          <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
            <button type="button" className="btn-ghost flex-1 !px-2.5 !py-1.5 !text-xs" onClick={onAddSeats}>+ Seats</button>
            <button type="button" className="btn-ghost flex-1 !px-2.5 !py-1.5 !text-xs" onClick={onEdit}>Edit</button>
            <button type="button" className="btn-danger flex-1 !px-2.5 !py-1.5 !text-xs" onClick={onDelete}>Delete</button>
          </div>
        )}
      </div>
    </article>
  );
}

/** Lets the user pick a ticket quantity up to seatsAvailable and confirms the booking. */
function BookModal({ ev, onClose, onDone }) {
  const toast = useToast();
  const max = ev.seatsAvailable;
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);

  const clampQty = (val) => {
    const parsed = Math.floor(Number(val));
    if (!Number.isFinite(parsed) || parsed < 1) return 1;
    return Math.min(parsed, max);
  };

  const confirm = async () => {
    setBusy(true);
    try {
      await api.book(ev.id, qty);
      toast(`Booked ${qty} ticket${qty > 1 ? 's' : ''} for ${ev.name}!`);
      onDone();
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  };

  return (
    <Modal title="Book tickets" onClose={onClose}>
      <CoverImage category={ev.category} seed={ev.eventCode} className="mb-4 h-32 rounded-2xl" />
      <p className="font-semibold">{ev.name}</p>
      <p className="text-sm text-slate-500">{ev.venue} · {fmtDate(ev.dateTime)}</p>
      {/* Unique event ID section */}
      <div className="mt-3 flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-2.5">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-indigo-500">Unique event ID</div>
          <div className="font-mono text-sm font-bold text-indigo-700">{ev.eventCode}</div>
        </div>
        <EventId code={ev.eventCode} />
      </div>
      <div className="my-6 flex items-center justify-center gap-4">
        <button type="button" className="btn-ghost !h-11 !w-11 !text-xl" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
        <input
          type="number"
          min={1}
          max={max}
          step={1}
          aria-label="Number of tickets"
          className="input w-20 text-center text-2xl font-extrabold"
          value={qty}
          onChange={(e) => setQty(clampQty(e.target.value))}
        />
        <button type="button" className="btn-ghost !h-11 !w-11 !text-xl" disabled={qty >= max} onClick={() => setQty(qty + 1)}>+</button>
      </div>
      <div className="mb-5 flex justify-between rounded-xl bg-slate-50 p-4 text-sm">
        <span>{qty} × {money(ev.ticketPrice)}</span>
        <span className="text-lg font-extrabold text-indigo-600">{money(qty * ev.ticketPrice)}</span>
      </div>
      <button className="btn-primary w-full" disabled={busy} onClick={confirm}>{busy ? 'Booking…' : 'Confirm booking'}</button>
    </Modal>
  );
}
