import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { tokenStore } from './api.js';

/* ---------- Toasts: small success/error notifications ---------- */
const ToastCtx = createContext();
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const toast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className={`rounded-xl px-4 py-3 text-sm font-medium text-white shadow-xl ${t.type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'}`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Auth: current user, persisted with the JWT ---------- */
const AuthCtx = createContext();
export const useAuth = () => useContext(AuthCtx);

function readStoredUser() {
  try {
    const raw = localStorage.getItem('eh_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    localStorage.removeItem('eh_user');
    tokenStore.clear();
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);

  const login = ({ user, token }) => {
    tokenStore.set(token);
    localStorage.setItem('eh_user', JSON.stringify(user));
    setUser(user);
  };
  const logout = useCallback(() => {
    tokenStore.clear();
    localStorage.removeItem('eh_user');
    setUser(null);
  }, []);

  // Auto-logout when the API reports an expired token.
  useEffect(() => {
    window.addEventListener('eh:unauthorized', logout);
    return () => window.removeEventListener('eh:unauthorized', logout);
  }, [logout]);

  return <AuthCtx.Provider value={{ user, login, logout }}>{children}</AuthCtx.Provider>;
}
