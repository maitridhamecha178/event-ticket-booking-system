import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useToast } from '../context.jsx';
import { CoverImage, Empty, EventId, Spinner, fmtDate, hasStarted, money } from '../ui.jsx';

/** Lists the logged-in user's bookings; confirmed future bookings can be cancelled. */
export default function BookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = () =>
    api.myBookings().then(setBookings).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cancel = async (b) => {
    if (!window.confirm(`Cancel your booking for ${b.event.name}?`)) return;
    setBusyId(b.id);
    try {
      await api.cancelBooking(b.id);
      toast('Booking cancelled. Seats were released.');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <Spinner />;

  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold">My bookings</h1>
      {bookings.length === 0 ? (
        <Empty icon="🎫" title="No bookings yet" text="Head to the events page to grab your first tickets." />
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const cancellable = b.status === 'confirmed' && !hasStarted(b.event.dateTime);
            return (
              <div key={b.id} className="group flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm sm:flex-row sm:items-center">
                <CoverImage category={b.event.category} seed={b.event.eventCode} width={300}
                  className={`h-28 w-full shrink-0 rounded-xl sm:w-36 ${b.status === 'cancelled' ? 'grayscale' : ''}`} />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold">{b.event.name}</h3>
                    <EventId code={b.event.eventCode} />
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${b.status === 'confirmed' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>
                      {b.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">📍 {b.event.venue} · 🗓️ {fmtDate(b.event.dateTime)}</p>
                  <p className="text-xs text-slate-400">Booking #{b.id} · booked {fmtDate(b.bookedAt)}</p>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-indigo-600">{money(b.totalPrice)}</div>
                    <div className="text-xs text-slate-400">{b.tickets} ticket{b.tickets > 1 && 's'}</div>
                  </div>
                  {cancellable && (
                    <button className="btn-danger" disabled={busyId === b.id} onClick={() => cancel(b)}>
                      {busyId === b.id ? '…' : 'Cancel'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
