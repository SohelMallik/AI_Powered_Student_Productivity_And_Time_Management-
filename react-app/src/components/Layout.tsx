// ============================================================
// Layout Component – Sidebar + Topbar
// ============================================================
// This component builds the "frame" around every page: a dark
// sidebar with navigation links, a topbar with the app title and
// an AI Insights button, and a simple login/register form. Whatever
// page you navigate to is rendered in the {children} spot below.
import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { authApi } from '@/services/api';
// CSS Modules: class names are scoped to this file to avoid collisions.
import styles from './Layout.module.css';

/** The list of sidebar links: URL path, emoji icon, and display label. */
const NAV_ITEMS = [
  { path: '/dashboard',   icon: '⊞',  label: 'Dashboard' },
  { path: '/tasks',       icon: '✓',  label: 'Tasks' },
  { path: '/schedule',    icon: '⊙',  label: 'Schedule' },
  { path: '/study',       icon: '⏱', label: 'Study Tracker' },
  { path: '/semester',    icon: '📅', label: 'Semester Planner' },
  { path: '/analytics',   icon: '📊', label: 'Analytics' },
  { path: '/ai-insights', icon: '🤖', label: 'AI Insights' },
  { path: '/notes',       icon: '📝', label: 'Notes' },
  { path: '/flashcards',  icon: '🃏', label: 'Flashcards' },
  { path: '/settings',    icon: '⚙',  label: 'Settings' },
];

/** Props for Layout: the current page content to render inside the frame. */
interface LayoutProps { children: React.ReactNode; }

/**
 * The app shell: sidebar navigation + topbar + login/logout panel,
 * with the active page rendered as {children} in the content area.
 */
export default function Layout({ children }: LayoutProps) {
  // Whether the sidebar is slid open on small screens (mobile menu).
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // The logged-in user; null means nobody is logged in and the form shows.
  const [user, setUser] = useState<{ username: string } | null>(null);
  // Which mode the small auth form is in: logging in or signing up.
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  // The username/email/password fields of the auth form.
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  // One-line feedback shown to the user after login/register/logout.
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  // On first render, quietly ask the server who we are (session cookie).
  // If the request fails we're not logged in, so keep `user` as null.
  useEffect(() => {
    authApi.me().then(res => {
      if (res.data?.success) setUser({ username: res.data.data.username });
    }).catch(() => setUser(null));
  }, []);

  /** Submit the login or register form, depending on `authMode`. */
  const handleSubmit = async (e: React.FormEvent) => {
    // Stop the browser from reloading the page on form submit.
    e.preventDefault();
    setMessage('');

    try {
      // Register includes the email; login only sends username + password.
      const res = authMode === 'register'
        ? await authApi.register(form)
        : await authApi.login({ username: form.username, password: form.password });

      if (res.data?.success) {
        // Success: remember the user and clear the form fields.
        setUser({ username: res.data.data.username });
        setForm({ username: '', email: '', password: '' });
        setMessage(`${authMode === 'register' ? 'Registered' : 'Logged in'} successfully`);
      }
    } catch (error: any) {
      // Prefer the server's error message; fall back to a generic one.
      setMessage(error?.response?.data?.message || 'Authentication failed');
    }
  };

  /** Log out on the server and clear the local user state. */
  const handleLogout = async () => {
    try {
      await authApi.logout();
    } finally {
      // Clear the UI even if the server call fails.
      setUser(null);
      setMessage('Logged out');
    }
  };

  return (
    <div className={styles.appShell}>
      {/* Sidebar */}
      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.open : ''}`}>
        <div className={styles.brand}>
          <svg className={styles.brandIcon} viewBox="0 0 32 32" fill="none">
            <circle cx="16" cy="16" r="16" fill="#3b82d4"/>
            <path d="M10 22 L16 10 L22 22 M13 18 H19" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"/>
          </svg>
          <span className={styles.brandName}>StudyAI</span>
        </div>

        <nav className={styles.nav}>
          {/* Render one NavLink per entry; NavLink gets an "active" state
              when the current URL matches its path. */}
          {NAV_ITEMS.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              // `isActive` comes from NavLink; highlight the current page's link.
              className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
              // On mobile, choosing a page should also close the sidebar.
              onClick={() => setSidebarOpen(false)}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.streakBadge}>
            <span>🔥</span>
            <span id="streakCount">0</span> day streak
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className={styles.main}>
        {/* Topbar */}
        <header className={styles.topbar}>
          <button
            className={styles.menuToggle}
            // Flips true/false so the hamburger opens AND closes the sidebar.
            onClick={() => setSidebarOpen(prev => !prev)}
            aria-label="Toggle menu"
          >☰</button>
          <div className={styles.topbarTitle}>AI Student Productivity</div>
          <div className={styles.topbarActions}>
            <button
              className={styles.analyzeBtn}
              onClick={() => navigate('/ai-insights')}
            >🤖 AI Insights</button>
          </div>
        </header>

        {/* Auth Panel: show "Hello, name" when logged in, otherwise
            the small login/register form. */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '12px 16px 0' }}>
          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontWeight: 600 }}>Hello, {user.username}</span>
              <button className={styles.analyzeBtn} onClick={handleLogout}>Logout</button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                value={form.username}
                onChange={e => setForm({ ...form, username: e.target.value })}
                placeholder="Username"
                style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
              {/* The email field only appears in register mode (&&). */}
              {authMode === 'register' && (
                <input
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  placeholder="Email"
                  style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                />
              )}
              <input
                type="password"
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                placeholder="Password"
                style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
              <button className={styles.analyzeBtn} type="submit">{authMode === 'register' ? 'Register' : 'Login'}</button>
              {/* Swaps the form between login and register modes. */}
              <button type="button" className={styles.menuToggle} onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>
                {authMode === 'login' ? 'Register' : 'Login'}
              </button>
            </form>
          )}
        </div>
        {message ? <div style={{ padding: '0 16px', color: '#2563eb' }}>{message}</div> : null}

        {/* Page Content */}
        <div className={styles.content}>
          {children}
        </div>
      </main>

      {/* Dark full-screen backdrop behind the mobile sidebar;
          tapping it closes the menu. */}
      {sidebarOpen && (
        <div className={styles.overlay} onClick={() => setSidebarOpen(false)} />
      )}
    </div>
  );
}
