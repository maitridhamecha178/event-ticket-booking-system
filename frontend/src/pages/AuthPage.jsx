import { useState } from 'react';
import { api } from '../api.js';
import { useAuth, useToast } from '../context.jsx';
import { CoverImage, Field } from '../ui.jsx';

/** Combined login / registration screen. */
export default function AuthPage() {
  const { login } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', admin: false });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const data = mode === 'login'
        ? await api.login({ email: form.email, password: form.password })
        : await api.register({ name: form.name, email: form.email, password: form.password, role: form.admin ? 'admin' : 'user' });
      login(data);
      toast(`Welcome, ${data.user.name}!`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl shadow-indigo-900/10 md:grid-cols-2">
      {/* Brand panel */}
      <CoverImage category="concert" seed="auth" width={900} className="hidden md:block">
        <div className="flex h-full flex-col justify-between p-10 text-white">
          <div className="text-2xl font-extrabold">🎟️ EventHub</div>
          <div>
            <h1 className="text-3xl font-extrabold leading-tight">Your next unforgettable night starts here.</h1>
            <p className="mt-3 text-slate-200">Concerts, conferences, sports & theatre — book in seconds.</p>
          </div>
        </div>
      </CoverImage>

      <form onSubmit={submit} className="space-y-4 p-8">
        <div className="flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
          {['login', 'register'].map((m) => (
            <button type="button" key={m} onClick={() => setMode(m)}
              className={`flex-1 rounded-lg py-2 capitalize transition ${mode === m ? 'bg-white shadow' : 'text-slate-500'}`}>
              {m === 'login' ? 'Sign in' : 'Register'}
            </button>
          ))}
        </div>

        {mode === 'register' && (
          <Field label="Full name"><input required className="input" value={form.name} onChange={set('name')} /></Field>
        )}
        <Field label="Email"><input required type="email" className="input" value={form.email} onChange={set('email')} /></Field>
        <Field label="Password">
          <input required type="password" minLength={6} className="input" value={form.password} onChange={set('password')} />
        </Field>
        {mode === 'register' && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={form.admin} onChange={set('admin')} /> Create as admin (demo)
          </label>
        )}
        <button disabled={busy} className="btn-primary w-full">{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <p className="text-center text-xs text-slate-400">Demo: admin@eventhub.com / Admin@123 · user@eventhub.com / User@123</p>
      </form>
    </div>
  );
}
