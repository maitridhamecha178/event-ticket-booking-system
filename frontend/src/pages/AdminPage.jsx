import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useToast } from '../context.jsx';
import { Link } from 'react-router-dom';
import { CoverImage, EventId, Field, hasStarted, Modal, Spinner, fmtDate, money, toLocalInput } from '../ui.jsx';

const BLANK = { eventCode: '', name: '', venue: '', category: '', dateTime: '', ticketPrice: '', seatsAvailable: '' };

/** Admin console: create, edit, delete events and add seats. */
export default function AdminPage() {
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);   // null | 'new' | event object
  const [seatsFor, setSeatsFor] = useState(null); // event receiving extra seats

  const load = () =>
    api.allEvents().then(setEvents).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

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

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Manage events</h1>
        <button className="btn-primary" onClick={() => setEditing('new')}>+ New event</button>
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
        <span>✅ Events you create go <b>live instantly</b> on the user dashboard while their date is in the future.</span>
        <Link to="/" className="font-semibold underline">View as user →</Link>
      </div>

      {loading ? <Spinner /> : (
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
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400"><EventId code={ev.eventCode} /> {ev.venue} · {ev.category}</div>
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
      )}

      {editing && (
        <EventForm event={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }} />
      )}
      {seatsFor && (
        <SeatsForm event={seatsFor} onClose={() => setSeatsFor(null)} onSaved={() => { setSeatsFor(null); load(); }} />
      )}
    </>
  );
}

/** Shared create/update form (update when `event` is provided). */
function EventForm({ event, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(event ? { ...event, dateTime: toLocalInput(event.dateTime) } : BLANK);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // Builds an ID like "CONC-2026-4821" from the category + a random number.
  const generateCode = () => {
    const prefix = (form.category || 'EVNT').replace(/[^a-z]/gi, '').slice(0, 4).toUpperCase().padEnd(4, 'X');
    setForm({ ...form, eventCode: `${prefix}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}` });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    // Convert form strings to the types / ISO format the API validates.
    const payload = {
      eventCode: form.eventCode, name: form.name, venue: form.venue, category: form.category,
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      seatsAvailable: Number(form.seatsAvailable),
    };
    try {
      event ? await api.updateEvent(event.id, payload) : await api.createEvent(payload);
      toast(event ? 'Event updated.' : 'Event published — now visible to all users!');
      onSaved();
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  };

  return (
    <Modal title={event ? 'Edit event' : 'New event'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Unique event ID">
          <div className="flex gap-2">
            <input required className="input font-mono" value={form.eventCode} onChange={set('eventCode')} placeholder="CONC-2027-0512" />
            <button type="button" className="btn-ghost shrink-0" onClick={generateCode}>Generate</button>
          </div>
        </Field>
        <Field label="Name"><input required className="input" value={form.name} onChange={set('name')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Venue"><input required className="input" value={form.venue} onChange={set('venue')} /></Field>
          <Field label="Category"><input required className="input" value={form.category} onChange={set('category')} placeholder="concert" /></Field>
        </div>
        <Field label="Date & time"><input required type="datetime-local" className="input" value={form.dateTime} onChange={set('dateTime')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ticket price (₹)"><input required type="number" min="0" step="0.01" className="input" value={form.ticketPrice} onChange={set('ticketPrice')} /></Field>
          <Field label="Seats"><input required type="number" min="0" step="1" className="input" value={form.seatsAvailable} onChange={set('seatsAvailable')} /></Field>
        </div>
        {/* Live preview of the cover users will see */}
        {form.name && (
          <CoverImage category={form.category} seed={form.eventCode || form.name} className="h-28 rounded-2xl">
            <div className="flex h-full flex-col justify-end p-3 text-white">
              <div className="font-bold">{form.name}</div>
              <div className="text-xs opacity-90">{form.venue} {form.ticketPrice && `· ${money(form.ticketPrice)}`}</div>
            </div>
          </CoverImage>
        )}
        <button disabled={busy} className="btn-primary w-full">{busy ? 'Saving…' : event ? 'Save changes' : 'Publish event'}</button>
      </form>
    </Modal>
  );
}

/** Live / Sold out / Ended indicator, mirroring what users see. */
function StatusBadge({ ev }) {
  const [label, cls] = hasStarted(ev.dateTime) ? ['Ended', 'bg-slate-200 text-slate-600']
    : ev.seatsAvailable === 0 ? ['Sold out', 'bg-rose-100 text-rose-700']
    : ['Live', 'bg-emerald-100 text-emerald-700'];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${cls}`}>{label}</span>;
}

function SeatsForm({ event, onClose, onSaved }) {
  const toast = useToast();
  const [seats, setSeats] = useState(10);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.addSeats(event.id, Number(seats));
      toast(`Added ${seats} seats.`);
      onSaved();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <Modal title="Add seats" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-500">{event.name} currently has <b>{event.seatsAvailable}</b> seats available.</p>
        <Field label="Seats to add">
          <input required type="number" min="1" step="1" className="input" value={seats} onChange={(e) => setSeats(e.target.value)} />
        </Field>
        <button className="btn-primary w-full">Add seats</button>
      </form>
    </Modal>
  );
}
