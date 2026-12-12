import { useEffect, useState } from 'react';

/* ---------- Formatting helpers ---------- */
export const money = (n) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n);

export const fmtDate = (iso) =>
  new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export const hasStarted = (iso) => new Date(iso).getTime() <= Date.now();

// ISO (UTC) → value for <input type="datetime-local"> in the user's timezone.
export const toLocalInput = (iso) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

// Each category gets a stable gradient for its card banner.
const GRADIENTS = [
  'from-indigo-500 to-fuchsia-500', 'from-emerald-500 to-cyan-500',
  'from-orange-500 to-rose-500', 'from-sky-500 to-indigo-600', 'from-amber-500 to-pink-500',
];
export const gradientFor = (category = '') =>
  GRADIENTS[[...category].reduce((s, c) => s + c.charCodeAt(0), 0) % GRADIENTS.length];

/* ---------- Shared components ---------- */
export const Spinner = () => (
  <div className="flex justify-center py-16">
    <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
  </div>
);

export const Empty = ({ icon, title, text }) => (
  <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center">
    <div className="text-5xl">{icon}</div>
    <h3 className="mt-3 text-lg font-bold">{title}</h3>
    <p className="mt-1 text-sm text-slate-500">{text}</p>
  </div>
);

export const Field = ({ label, children }) => (
  <label className="block">
    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
    {children}
  </label>
);

/** Modal with backdrop; closes on Escape or backdrop click. */
export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-4 backdrop-blur-sm sm:items-center" onMouseDown={onClose}>
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-lg px-2 text-2xl leading-none text-slate-400 hover:text-slate-700" aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------- Event imagery ---------- */
// The backend stores no images, so a themed photo is chosen from the event's category.
const PHOTOS = {
  concert: 'photo-1501386761578-eac5c94b800a',
  music: 'photo-1514525253161-7a46d19cd819',
  conference: 'photo-1540575467063-178a50c2df87',
  sports: 'photo-1461896836934-ffe607ba8211',
  theatre: 'photo-1503095396549-807759245b35',
  festival: 'photo-1533174072545-7a4b6ad7a6c3',
  comedy: 'photo-1527224538127-2104bb71c51b',
};

export function imageUrl(category = '', seed = 'event', width = 700) {
  const key = Object.keys(PHOTOS).find((k) => category.toLowerCase().includes(k));
  // Unknown categories get a deterministic random photo based on the event code.
  return key
    ? `https://images.unsplash.com/${PHOTOS[key]}?auto=format&fit=crop&w=${width}&q=70`
    : `https://picsum.photos/seed/${encodeURIComponent(seed)}/${width}/450`;
}

/**
 * Photo background with a dark overlay for readable text.
 * If the image fails to load (offline, blocked), the category gradient shows instead.
 */
export function CoverImage({ category, seed, width, className = '', children }) {
  const [failed, setFailed] = useState(false);

  // Reset image error state whenever category or seed changes (e.g. live form preview).
  useEffect(() => {
    setFailed(false);
  }, [category, seed]);

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${gradientFor(category)} ${className}`}>
      {!failed && (
        <img src={imageUrl(category, seed, width)} alt="" loading="lazy" onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />
      <div className="relative h-full">{children}</div>
    </div>
  );
}

/** Unique event ID chip (the backend's eventCode) with click-to-copy. */
export function EventId({ code, className = '' }) {
  const [copied, setCopied] = useState(false);
  const copy = (e) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };
  return (
    <button type="button" onClick={copy} title="Copy event ID"
      className={`rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600 hover:bg-slate-200 ${className}`}>
      {copied ? '✓ Copied' : `# ${code}`}
    </button>
  );
}
