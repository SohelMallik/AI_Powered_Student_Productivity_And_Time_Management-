/**
 * Utility helpers shared by every page of the app.
 * Contains small functions for formatting dates/times/numbers,
 * building and clearing DOM elements, picking colors for subjects
 * and scores, saving the dark-mode setting, and a tiny localStorage
 * cache with an expiry time (TTL). These are global functions —
 * no imports or exports are used.
 */

/* ============================================================
   Utility Helpers
   ============================================================ */

// ── Date helpers ──────────────────────────────────────────
/**
 * Format an ISO date string (e.g. "2026-01-05T10:30:00Z") as a short
 * US date like "Jan 5, 2026". Returns an em-dash "—" if no date given.
 * @param {string|null} iso - ISO date string (or null/empty).
 * @returns {string} Formatted date, or "—".
 */
function formatDate(iso) {
  if (!iso) return '—'; // nothing stored yet → show a placeholder
  return new Date(iso).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
}

/**
 * Format an ISO date string as a short time like "10:30 AM".
 * Returns "—" if no date given.
 * @param {string|null} iso - ISO date string (or null/empty).
 * @returns {string} Formatted time, or "—".
 */
function formatTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
}

/**
 * Turn an ISO timestamp into friendly relative text like "3d ago",
 * "5h ago", "12m ago" or "just now".
 * @param {string|null} iso - ISO date string in the past.
 * @returns {string} Relative time label, or "—" if empty.
 */
function timeAgo(iso) {
  if (!iso) return '—';
  // Work out how many minutes/hours/days have passed since the date
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000); // 60,000 ms in a minute
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  // Show the biggest unit that fits
  if (d > 0)  return `${d}d ago`;
  if (h > 0)  return `${h}h ago`;
  if (m > 0)  return `${m}m ago`;
  return 'just now';
}

/**
 * Build a label + CSS class for a task deadline.
 * Overdue deadlines, ones due within 72 hours, and later ones
 * each get a different label and color class.
 * @param {string|null} iso - ISO date of the deadline.
 * @returns {{label: string, cls: string}} Label text and CSS class name.
 */
function deadlineLabel(iso) {
  if (!iso) return { label: '—', cls: 'normal' };
  // Positive diff = time still left; negative = already past due
  const diff = new Date(iso).getTime() - Date.now();
  const hours = diff / 3600000; // ms → hours
  if (diff < 0)     return { label: 'Overdue',           cls: 'overdue' };
  if (hours < 24)   return { label: `${Math.floor(hours)}h left`, cls: 'soon' };
  if (hours < 72)   return { label: `${Math.floor(hours/24)}d left`, cls: 'soon' };
  // Far enough away → just show the plain date
  return { label: formatDate(iso), cls: 'normal' };
}

// ── Number helpers ────────────────────────────────────────
/**
 * Convert a number of minutes into a compact "Xh Ym" string,
 * e.g. 130 → "2h 10m". Skips hours when there are none.
 * @param {number} min - Total minutes.
 * @returns {string} Human-readable duration.
 */
function minutesToHM(min) {
  const h = Math.floor(min / 60);
  const m = min % 60; // leftover minutes after removing whole hours
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

/**
 * Clamp a number so it stays between min and max (inclusive).
 * @param {number} val - Value to constrain.
 * @param {number} min - Lowest allowed value.
 * @param {number} max - Highest allowed value.
 * @returns {number} val, or min/max if it fell outside the range.
 */
function clamp(val, min, max) { return Math.min(max, Math.max(min, val)); }

/**
 * Map a priority score (0-100) to a label plus matching CSS classes
 * for its badge and progress bar.
 * @param {number} score - Priority score.
 * @returns {{label: string, cls: string, bar: string}} Badge text, badge class, bar class.
 */
function priorityLabel(score) {
  if (score >= 80) return { label: 'Critical', cls: 'badge-red',    bar: 'critical' };
  if (score >= 60) return { label: 'High',     cls: 'badge-yellow', bar: 'high' };
  if (score >= 40) return { label: 'Medium',   cls: 'badge-blue',   bar: 'medium' };
  return               { label: 'Low',      cls: 'badge-green',  bar: 'low' };
}

// ── DOM helpers ───────────────────────────────────────────
/** Shorthand for document.querySelector — finds the first matching element. */
function qs(sel, ctx = document) { return ctx.querySelector(sel); }

/**
 * Shorthand for document.querySelectorAll — returns a real Array
 * (not a NodeList) so array methods like .map() work on it.
 */
function qsa(sel, ctx = document) { return [...ctx.querySelectorAll(sel)]; }

/**
 * Create a new DOM element in one call.
 * attrs keys: 'class' sets className, 'html' sets innerHTML,
 * 'text' sets textContent, anything else is set as an attribute.
 * Children can be strings (added as text) or Nodes (appended);
 * nested arrays are flattened.
 * @param {string} tag - HTML tag name, e.g. 'div'.
 * @param {Object} attrs - Attribute/property map.
 * @param {...(string|Node|Array)} children - Content to put inside.
 * @returns {HTMLElement} The new element.
 */
function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    // These keys map to JS properties instead of HTML attributes
    if (k === 'class')     e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v);
  }
  children.flat().forEach(c => {
    if (typeof c === 'string') e.insertAdjacentText('beforeend', c);
    else if (c instanceof Node) e.appendChild(c);
  });
  return e;
}

/** Empty out an element by removing all of its HTML content. */
function clearEl(element) { element.innerHTML = ''; }

// ── Color helpers ─────────────────────────────────────────
// Fixed palette of colors, assigned to subjects one by one.
const SUBJECT_COLORS = [
  '#3b82d4','#22c55e','#f59e0b','#ef4444','#7c5cd8',
  '#14b8a6','#f97316','#ec4899','#6366f1','#84cc16',
];
// Remembers which color each subject name already got, so the
// same subject always shows the same color.
const subjectColorMap = {};
let colorIdx = 0;
/**
 * Give a subject name a stable color: the first call picks the next
 * color from the palette, later calls return the remembered one.
 * When the palette runs out it wraps around to the start.
 * @param {string} name - Subject name.
 * @returns {string} Hex color string.
 */
function subjectColor(name) {
  if (!subjectColorMap[name]) {
    // % length makes the index wrap around after the last color
    subjectColorMap[name] = SUBJECT_COLORS[colorIdx % SUBJECT_COLORS.length];
    colorIdx++;
  }
  return subjectColorMap[name];
}

// ── Score color ───────────────────────────────────────────
/**
 * Pick a CSS variable color for a score: green ≥80, indigo ≥60,
 * orange ≥40, red below.
 * @param {number} score - Score from 0 to 100.
 * @returns {string} CSS color value (a CSS variable).
 */
function scoreColor(score) {
  if (score >= 80) return 'var(--color-success)';
  if (score >= 60) return 'var(--color-accent)';
  if (score >= 40) return 'var(--color-warning)';
  return 'var(--color-danger)';
}

// ── Dark Mode ─────────────────────────────────────────────
/**
 * Read the saved dark-mode flag from localStorage.
 * Wrapped in try/catch because localStorage can throw in
 * restricted (private) browsing modes.
 * @returns {boolean} True if dark mode is on.
 */
function isDarkMode() {
  try { return JSON.parse(localStorage.getItem('studyai-dark') || 'false'); }
  catch { return false; }
}

/**
 * Save the dark-mode flag and switch the page theme immediately
 * by setting data-theme on <html> (CSS reacts to this attribute).
 * @param {boolean} on - True to enable dark mode.
 */
function setDarkMode(on) {
  localStorage.setItem('studyai-dark', JSON.stringify(!!on));
  document.documentElement.setAttribute('data-theme', on ? 'dark' : 'light');
}

// Apply dark mode on script load (before first render)
setDarkMode(isDarkMode());

// ── Local storage cache ───────────────────────────────────
/**
 * Tiny cache stored in localStorage with an expiry time (TTL).
 * Values are saved as JSON: { val: <stored value>, exp: <expiry timestamp> }.
 * Use it to remember API results for a short time and avoid refetching.
 */
const Cache = {
  /**
   * Save a value under a key with a time-to-live.
   * @param {string} key - Cache key.
   * @param {*} val - Any JSON-serializable value.
   * @param {number} [ttlMs=60000] - Lifetime in ms (default 1 minute).
   */
  set(key, val, ttlMs = 60_000) {
    localStorage.setItem(key, JSON.stringify({ val, exp: Date.now() + ttlMs }));
  },
  /**
   * Read a value. Returns null if missing, expired, or corrupted —
   * expired entries are removed so they don't linger.
   * @param {string} key - Cache key.
   * @returns {*} The stored value, or null.
   */
  get(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const { val, exp } = JSON.parse(raw);
      // Past expiry → drop it and treat as a cache miss
      if (Date.now() > exp) { localStorage.removeItem(key); return null; }
      return val;
    } catch { return null; } // bad JSON or blocked storage → miss
  },
  /** Delete a cached key manually. @param {string} key - Cache key. */
  clear(key) { localStorage.removeItem(key); },
};
