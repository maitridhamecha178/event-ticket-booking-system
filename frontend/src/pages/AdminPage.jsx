import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useToast } from '../context.jsx';
import { EventForm, SeatsForm } from '../EventModals.jsx';
import { Empty, EventId, hasStarted, Spinner, fmtDate, money } from '../ui.jsx';

/** Admin console: manage events (create/edit/delete/add seats) and view all users' bookings. */
export default function AdminPage() {
  const toast = useToast();
  const [tab, setTab] = useState('events'); // 'events' | 'bookings'
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);   // null | 'new' | event object
  const [seatsFor, setSeatsFor] = useState(null); // event receiving extra seats

  const loadAll = async () => {
    setLoading(true);
    try {
      const [evList, bkList] = await Promise.all([api.allEvents(), api.allBookings()]);
      setEvents(evList);
      setBookings(bkList);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (ev) => {
    if (!window.confirm(`Delete "${ev.name}"? This cannot be undone.`)) return;
    try {
      await api.deleteEvent(ev.id);
      toast('Event deleted.');
      loadAll();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Admin console</h1>
        <div className="flex items-center gap-2">
          <button className="btn-ghost" onClick={loadAll}>Refresh</button>
          <button className="btn-primary" onClick={() => setEditing('new')}>+ New event</button>
        </div>
      </div>

      {/* Tab switcher: Manage Events vs. All Users' Bookings */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-200/70 p-1 text-sm font-semibold">
          <button
            type="button"
            onClick={() => setTab('events')}
            className={`rounded-lg px-4 py-2 transition ${tab === 'events' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Manage events ({events.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('bookings')}
            className={`rounded-lg px-4 py-2 transition ${tab === 'bookings' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            All bookings ({bookings.length})
          </button>
        </div>
        <Link to="/" className="text-sm font-semibold text-indigo-600 hover:underline">
          View events dashboard →
        </Link>
      </div>

      {loading ? <Spinner /> : tab === 'events' ? (
        events.length === 0 ? (
          <Empty icon="📅" title="No events yet" text="Click '+ New event' to publish your first event." />
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>{['Event', 'When', 'Price', 'Seats', 'Status', ''].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{ev.name}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                        <EventId code={ev.eventCode} /> {ev.venue} · {ev.category}
                      </div>
                    </td>
                    <td className="px-4 py-3">{fmtDate(ev.dateTime)}</td>
                    <td className="px-4 py-3">{money(ev.ticketPrice)}</td>
                    <td className="px-4 py-3 font-semibold">{ev.seatsAvailable}</td>
                    <td className="px-4 py-3"><StatusBadge ev={ev} /></td>
                    <td className="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                      <button className="btn-ghost !px-3 !py-1.5" onClick={() => setSeatsFor(ev)}>+ Seats</button>
                      <button className="btn-ghost !px-3 !py-1.5" onClick={() => setEditing(ev)}>Edit</button>
                      <button className="btn-danger !px-3 !py-1.5" onClick={() => remove(ev)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : bookings.length === 0 ? (
        <Empty icon="🎫" title="No bookings yet" text="User bookings will appear here as soon as tickets are booked." />
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {['Booking', 'User', 'Event', 'Tickets', 'Total', 'Booked at', 'Status'].map((h) => (
                  <th key={h} className="px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-500">#{b.id}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{b.user?.name || `User #${b.userId}`}</div>
                    {b.user?.email && <div className="text-xs text-slate-400">{b.user.email}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{b.event?.name || `Event #${b.eventId}`}</div>
                    {b.event && (
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                        <EventId code={b.event.eventCode} /> {fmtDate(b.event.dateTime)}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold">{b.tickets}</td>
                  <td className="px-4 py-3 font-bold text-indigo-600">{money(b.totalPrice)}</td>
                  <td className="px-4 py-3 text-slate-500">{fmtDate(b.bookedAt)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${b.status === 'confirmed' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>
                      {b.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <EventForm
          event={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); loadAll(); }}
        />
      )}
      {seatsFor && (
        <SeatsForm
          event={seatsFor}
          onClose={() => setSeatsFor(null)}
          onSaved={() => { setSeatsFor(null); loadAll(); }}
        />
      )}
    </>
  );
}

/** Live / Sold out / Ended indicator, mirroring what users see. */
function StatusBadge({ ev }) {
  const [label, cls] = hasStarted(ev.dateTime) ? ['Ended', 'bg-slate-200 text-slate-600']
    : ev.seatsAvailable === 0 ? ['Sold out', 'bg-rose-100 text-rose-700']
    : ['Live', 'bg-emerald-100 text-emerald-700'];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${cls}`}>{label}</span>;
}
