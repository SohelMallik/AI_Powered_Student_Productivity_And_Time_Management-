/**
 * API client — every call to the backend lives in this file.
 * A single wrapper function `apiFetch` handles JSON encoding,
 * CSRF tokens, cookies, timeouts and error messages. Higher-level
 * objects (TasksAPI, NotesAPI, etc.) are thin one-line wrappers
 * around apiFetch so pages never call fetch() directly.
 */

/* ============================================================
   API Client – all backend calls in one place
   ============================================================ */

// All endpoints live under /api (e.g. /api/tasks)
const API_BASE = '/api';

// ── CSRF cookie reader ────────────────────────────────────
/**
 * Read one cookie value from document.cookie by name.
 * Used to find the CSRF token the server set for us.
 * @param {string} name - Cookie name, e.g. 'csrftoken'.
 * @returns {string|null} Decoded cookie value, or null if missing.
 */
function getCookie(name) {
  // document.cookie is one string like "a=1; b=2" — regex out our cookie
  const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : null;
}

// ── Core fetch wrapper ────────────────────────────────────
/**
 * Central fetch helper for all API calls.
 * - Sends cookies with every request (credentials: 'include').
 * - Adds a CSRF token header for non-GET/HEAD requests.
 * - Aborts the request after 15 seconds and reports a timeout.
 * - Expects a JSON response; throws with a readable message on
 *   server errors, non-JSON responses, or { success: false } bodies.
 * @param {string} endpoint - Path after /api, e.g. '/tasks'.
 * @param {{method?: string, body?: string, headers?: Object}} [opts]
 * @returns {Promise<Object>} Parsed JSON response body.
 * @throws {Error} On network failure, timeout, or error response.
 */
async function apiFetch(endpoint, { method = 'GET', body, headers: extraHeaders } = {}) {
  // AbortController lets us cancel the request after a timeout
  const controller = new AbortController();
  const timeoutId  = setTimeout(() => controller.abort(), 15000);

  // CSRF protection: the server only accepts state-changing requests
  // (POST/PUT/PATCH/DELETE) if this header matches its csrf cookie
  const upperMethod = method.toUpperCase();
  const csrfToken   = (upperMethod !== 'GET' && upperMethod !== 'HEAD')
                      ? getCookie('csrftoken') : null;

  // Merge headers: default JSON type, then CSRF, then caller's extras last
  const headers = {
    'Content-Type': 'application/json',
    ...(csrfToken      ? { 'X-CSRFToken': csrfToken } : {}),
    ...(extraHeaders   || {}),
  };

  const fetchOpts = { method: upperMethod, headers, credentials: 'include', signal: controller.signal };
  if (body !== undefined) fetchOpts.body = body;

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, fetchOpts);
    clearTimeout(timeoutId);

    // If the server answers with HTML (e.g. an error page), the
    // JSON parse would fail — detect that and give a clear error
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(`Server error ${res.status}: ${res.statusText}`);
    }

    const data = await res.json();
    // Our API also signals failure inside a 200 body via success:false
    if (!res.ok || data.success === false) {
      throw new Error(data.message || `HTTP ${res.status}`);
    }
    return data;
  } catch (err) {
    clearTimeout(timeoutId);
    // Turn the browser's generic AbortError into a helpful message
    if (err.name === 'AbortError') throw new Error('Request timed out. Is the server running?');
    throw err;
  }
}

// ── Tasks ─────────────────────────────────────────────────
/** CRUD endpoints for study tasks. Each method returns the parsed JSON response. */
const TasksAPI = {
  getAll  : ()       => apiFetch('/tasks'),
  getById : (id)     => apiFetch(`/tasks/${id}`),
  create  : (body)   => apiFetch('/tasks',              { method: 'POST',  body: JSON.stringify(body) }),
  update  : (id, b)  => apiFetch(`/tasks/${id}`,        { method: 'PUT',   body: JSON.stringify(b) }),
  complete: (id)     => apiFetch(`/tasks/${id}/complete`,{ method: 'PATCH' }),
  delete  : (id)     => apiFetch(`/tasks/${id}`,        { method: 'DELETE' }),
};

// ── Schedule ──────────────────────────────────────────────
/** Endpoints for weekly schedule blocks (create, update, delete, list). */
const ScheduleAPI = {
  getAll : ()       => apiFetch('/schedule'),
  create : (body)   => apiFetch('/schedule',       { method: 'POST',   body: JSON.stringify(body) }),
  update : (id, b)  => apiFetch(`/schedule/${id}`, { method: 'PUT',    body: JSON.stringify(b) }),
  delete : (id)     => apiFetch(`/schedule/${id}`, { method: 'DELETE' }),
};

// ── Study Sessions ────────────────────────────────────────
/** Endpoints for logged study sessions, plus today's summary and analysis. */
const StudyAPI = {
  getAll      : ()     => apiFetch('/study-sessions'),
  getToday    : ()     => apiFetch('/study-sessions/today'),
  getAnalysis : ()     => apiFetch('/study-sessions/analysis'),
  create      : (body) => apiFetch('/study-sessions',       { method: 'POST',   body: JSON.stringify(body) }),
  delete      : (id)   => apiFetch(`/study-sessions/${id}`, { method: 'DELETE' }),
};

// ── Semester ──────────────────────────────────────────────
/** Endpoints for the semester planner: courses, events and goals. */
const SemesterAPI = {
  get          : ()       => apiFetch('/semester'),
  addCourse    : (body)   => apiFetch('/semester/courses',       { method: 'POST',  body: JSON.stringify(body) }),
  deleteCourse : (id)     => apiFetch(`/semester/courses/${id}`, { method: 'DELETE' }),
  addEvent     : (body)   => apiFetch('/semester/events',        { method: 'POST',  body: JSON.stringify(body) }),
  addGoal      : (body)   => apiFetch('/semester/goals',         { method: 'POST',  body: JSON.stringify(body) }),
  updateGoal   : (id, b)  => apiFetch(`/semester/goals/${id}`,   { method: 'PATCH', body: JSON.stringify(b) }),
};

// ── Analytics ─────────────────────────────────────────────
/** Read-only endpoints for dashboard/analytics statistics. */
const AnalyticsAPI = {
  overview          : () => apiFetch('/analytics/overview'),
  weekly            : () => apiFetch('/analytics/weekly'),
  productivityTrend : () => apiFetch('/analytics/productivity-trend'),
};

// ── AI ────────────────────────────────────────────────────
/** Endpoints for AI-generated insights and the user study profile. */
const AIAPI = {
  insights           : ()     => apiFetch('/ai/insights'),
  analyze            : ()     => apiFetch('/ai/analyze',   { method: 'POST' }),
  procrastination    : ()     => apiFetch('/ai/procrastination'),
  distractionAnalysis: ()     => apiFetch('/ai/distraction-analysis'),
  timeOptimization   : ()     => apiFetch('/ai/time-optimization'),
  semesterProgress   : ()     => apiFetch('/ai/semester-progress'),
  getProfile         : ()     => apiFetch('/ai/profile'),
  updateProfile      : (body) => apiFetch('/ai/profile',   { method: 'PUT', body: JSON.stringify(body) }),
};

// ── Auth ──────────────────────────────────────────────────
/** Register / login / logout, plus `me()` which reports the current session. */
const AuthAPI = {
  register : (body) => apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login    : (body) => apiFetch('/auth/login',    { method: 'POST', body: JSON.stringify(body) }),
  logout   : ()     => apiFetch('/auth/logout',   { method: 'POST' }),
  me       : ()     => apiFetch('/auth/me'),
};

// ── Notes ─────────────────────────────────────────────────
/**
 * Endpoints for study notes. `getAll` accepts optional filters
 * (e.g. { subject: 'Math', q: 'search' }) and turns them into a
 * URL query string, skipping empty/undefined values.
 */
const NotesAPI = {
  getAll  : (params = {}) => {
    // Build "?subject=Math&q=…" from non-empty filter values only
    const qs = new URLSearchParams(Object.entries(params).filter(([,v]) => v !== undefined && v !== '')).toString();
    return apiFetch(`/notes${qs ? '?' + qs : ''}`);
  },
  getById : (id)       => apiFetch(`/notes/${id}`),
  create  : (body)     => apiFetch('/notes',           { method: 'POST',  body: JSON.stringify(body) }),
  update  : (id, body) => apiFetch(`/notes/${id}`,     { method: 'PUT',   body: JSON.stringify(body) }),
  pin     : (id)       => apiFetch(`/notes/${id}/pin`, { method: 'PATCH' }),
  delete  : (id)       => apiFetch(`/notes/${id}`,     { method: 'DELETE' }),
};

// ── Flashcards ────────────────────────────────────────────
const FlashcardsAPI = {
  getAll      : ()            => apiFetch('/flashcards'),
  getDeck     : (id)          => apiFetch(`/flashcards/${id}`),
  createDeck  : (body)        => apiFetch('/flashcards',                        { method: 'POST',  body: JSON.stringify(body) }),
  deleteDeck  : (id)          => apiFetch(`/flashcards/${id}`,                  { method: 'DELETE' }),
  addCard     : (deckId, body)=> apiFetch(`/flashcards/${deckId}/cards`,         { method: 'POST',  body: JSON.stringify(body) }),
  reviewCard  : (deckId, cardId, body) =>
                  apiFetch(`/flashcards/${deckId}/cards/${cardId}/review`,       { method: 'PATCH', body: JSON.stringify(body) }),
  deleteCard  : (deckId, cardId) =>
                  apiFetch(`/flashcards/${deckId}/cards/${cardId}`,              { method: 'DELETE' }),
};

// ── Health ────────────────────────────────────────────────
const HealthAPI = {
  check: () => fetch(`${API_BASE}/health`, { credentials: 'include' }).then(r => r.json()),
};
