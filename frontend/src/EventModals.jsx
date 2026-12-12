import { useState } from 'react';
import { api } from './api.js';
import { useToast } from './context.jsx';
import { CoverImage, Field, Modal, money, toLocalInput } from './ui.jsx';

const BLANK = {
  eventCode: '',
  name: '',
  venue: '',
  category: '',
  dateTime: '',
  ticketPrice: '',
  seatsAvailable: '',
};

/** Shared create/update event modal (updates when `event` is provided). */
export function EventForm({ event, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(
    event ? { ...event, dateTime: toLocalInput(event.dateTime) } : BLANK
  );
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // Builds an ID like "CONC-2026-4821" from the category + a random number.
  const generateCode = () => {
    const prefix = (form.category || 'EVNT')
      .replace(/[^a-z]/gi, '')
      .slice(0, 4)
      .toUpperCase()
      .padEnd(4, 'X');
    setForm({
      ...form,
      eventCode: `${prefix}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const payload = {
      eventCode: form.eventCode,
      name: form.name,
      venue: form.venue,
      category: form.category,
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

/** Shared modal for adding seats to an event (Admin only). */
export function SeatsForm({ event, onClose, onSaved }) {
  const toast = useToast();
  const [seats, setSeats] = useState(10);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.addSeats(event.id, Number(seats));
      toast(`Added ${seats} seats.`);
      onSaved();
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  };

  return (
    <Modal title="Add seats" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-500">{event.name} currently has <b>{event.seatsAvailable}</b> seats available.</p>
        <Field label="Seats to add">
          <input required type="number" min="1" step="1" className="input" value={seats} onChange={(e) => setSeats(e.target.value)} />
        </Field>
        <button disabled={busy} className="btn-primary w-full">{busy ? 'Adding…' : 'Add seats'}</button>
      </form>
    </Modal>
  );
}
