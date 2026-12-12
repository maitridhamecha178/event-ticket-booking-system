import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context.jsx';
import AuthPage from './pages/AuthPage.jsx';
import EventsPage from './pages/EventsPage.jsx';
import BookingsPage from './pages/BookingsPage.jsx';
import AdminPage from './pages/AdminPage.jsx';

const isAdminUser = (user) => user?.role?.toLowerCase() === 'admin';

const navCls = ({ isActive }) =>
  `rounded-lg px-3 py-1.5 text-sm font-semibold transition ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:text-slate-900'}`;

function Navbar() {
  const { user, logout } = useAuth();
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link to="/" className="bg-gradient-to-r from-indigo-600 to-fuchsia-600 bg-clip-text text-xl font-extrabold text-transparent">
          🎟️ EventHub
        </Link>
        <nav className="flex items-center gap-1">
          <NavLink to="/" end className={navCls}>Events</NavLink>
          <NavLink to="/bookings" className={navCls}>My Bookings</NavLink>
          {isAdminUser(user) && <NavLink to="/admin" className={navCls}>Admin</NavLink>}
          <span className="mx-2 hidden text-sm text-slate-500 sm:inline">Hi, {user.name.split(' ')[0]}</span>
          <button onClick={logout} className="btn-ghost !px-3 !py-1.5">Logout</button>
        </nav>
      </div>
    </header>
  );
}

/** Wraps pages that require login (and optionally the admin role). */
function Protected({ adminOnly, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/auth" replace />;
  if (adminOnly && !isAdminUser(user)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <>
      {user && <Navbar />}
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Routes>
          <Route path="/auth" element={user ? <Navigate to="/" replace /> : <AuthPage />} />
          <Route path="/" element={<Protected><EventsPage /></Protected>} />
          <Route path="/bookings" element={<Protected><BookingsPage /></Protected>} />
          <Route path="/admin" element={<Protected adminOnly><AdminPage /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
