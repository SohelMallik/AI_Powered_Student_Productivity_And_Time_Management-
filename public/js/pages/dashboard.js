/**
 * Dashboard Page — the main "home" screen of the app.
 *
 * It shows a personal greeting, four quick stat cards (tasks, study time,
 * streak, completion rate), a daily study-goal progress bar, AI alerts and
 * suggestions, a list of priority tasks, a Pomodoro timer, and a 7-day
 * study bar chart. All the data is fetched from the API in parallel and
 * rendered as HTML strings injected into the #dashboard-root element.
 */

/* ============================================================
   Dashboard Page  —  Natural, Warm, Human-Feel Layout
   ============================================================ */

/**
 * Renders the whole dashboard page.
 * Fetches analytics overview, AI alerts, today's study minutes, time
 * optimization tips and the user profile (all at once), then builds the
 * HTML layout, the priority-task list, the weekly chart and the Pomodoro
 * timer. On failure it shows an error state with a retry button.
 * @returns {Promise<void>} resolves when the dashboard is on screen
 */
async function renderDashboard() {
  const root = document.getElementById('dashboard-root');

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;padding:60px 24px;gap:14px">
      <div class="spinner" style="width:36px;height:36px;border-width:3px"></div>
      <p style="color:#6366f1;font-weight:600;font-size:14px">Loading your dashboard…</p>
    </div>`;

  try {
    // Fetch all dashboard data in parallel — much faster than one request at a time.
    const [overview, aiRes, studyToday, timeOpt] = await Promise.all([
      AnalyticsAPI.overview(),
      AIAPI.procrastination(),
      StudyAPI.getToday(),
      AIAPI.timeOptimization(),
    ]);

    const d        = overview.data;
    const procs    = aiRes.data || [];
    const todayMin = studyToday.totalMinutes || 0;
    const profile  = await AIAPI.getProfile();
    const goalMin  = (profile.data.studyGoalHours || 6) * 60;
    // How much of today's study goal is complete (0–100, never above 100).
    const goalPct  = Math.min(100, Math.round((todayMin / goalMin) * 100));

    // Pick a greeting based on the current hour of the day.
    const hr     = new Date().getHours();
    const greet  = hr < 5 ? 'Still up?' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    const name   = profile.data.name || profile.data.username || 'Student';
    const today  = new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});

    /* completion & streak helpers */
    // Completion rate in %; the ternary guard avoids dividing by zero when there are no tasks.
    const compRate = d.totalTasks ? Math.round((d.completedTasks/d.totalTasks)*100) : 0;
    const streak   = d.streakDays || 0;

    root.innerHTML = `

      <!-- ── hidden SVG defs for charts ──────────────────── -->
      <svg width="0" height="0" style="position:absolute;pointer-events:none">
        <defs>
          <linearGradient id="barGrad"   x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%"   stop-color="#818cf8"/>
            <stop offset="100%" stop-color="#6366f1"/>
          </linearGradient>
          <linearGradient id="pomGrad2"  x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%"   stop-color="#6366f1"/>
            <stop offset="100%" stop-color="#a855f7"/>
          </linearGradient>
          <linearGradient id="breakGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%"   stop-color="#10b981"/>
            <stop offset="100%" stop-color="#34d399"/>
          </linearGradient>
        </defs>
      </svg>

      <!-- ════════════════════════════════════════════════════
           GREETING HEADER  (warm, personal, human feel)
      ════════════════════════════════════════════════════ -->
      <div class="db-greeting-bar">
        <div class="db-greeting-left">
          <div class="db-greet-text">${greet}, <span class="db-greet-name">${name} 👋</span></div>
          <div class="db-greet-date">${today}</div>
          <div class="db-greet-summary">
            ${streak > 0
              ? `<span class="db-chip fire">🔥 ${streak}-day streak</span>`
              : '<span class="db-chip">Start your streak today!</span>'}
            ${procs.length > 0
              ? `<span class="db-chip warn">⚠️ ${procs.length} task${procs.length>1?'s':''} need attention</span>`
              : '<span class="db-chip ok">✅ All tasks on track</span>'}
          </div>
        </div>
        <div class="db-greeting-actions">
          <button class="btn btn-primary btn-sm" onclick="navigateTo('ai-insights')">🤖 AI Insights</button>
          <button class="btn btn-outline btn-sm" onclick="refreshDashboard()">↻ Refresh</button>
        </div>
      </div>

      <!-- ════════════════════════════════════════════════════
           STAT CARDS  (4 across)
      ════════════════════════════════════════════════════ -->
      <div class="stats-grid">
        ${statCard('📚','blue',  'Total Tasks',   d.totalTasks || 0,
            `<span style="color:#4338ca;font-weight:700">✓ ${d.completedTasks||0} done</span>`)}
        ${statCard('⏱','green', 'Study Today',   minutesToHM(todayMin),
            `<span style="color:#047857">Goal: <b>${minutesToHM(goalMin)}</b></span>`)}
        ${statCard('🔥','orange','Day Streak',    streak + (streak===1?' day':' days'),
            '<span style="color:#d97706">Keep going 💪</span>')}
        ${statCard('✅','teal',  'Completion',    compRate + '%',
            `<span style="color:#0f766e">${d.totalTasks||0} total tasks</span>`)}
      </div>

      <!-- ════════════════════════════════════════════════════
           TODAY'S GOAL PROGRESS
      ════════════════════════════════════════════════════ -->
      <div class="db-goal-banner">
        <div class="db-goal-top">
          <div>
            <div class="db-goal-title">📈 Today's Study Goal</div>
            <div class="db-goal-sub">
              <b>${minutesToHM(todayMin)}</b> of <b>${minutesToHM(goalMin)}</b> completed
            </div>
          </div>
          <div class="db-goal-badge ${goalPct>=100?'done':goalPct>=50?'half':'low'}">
            ${goalPct >= 100 ? '🎉 Done!' : goalPct + '%'}
          </div>
        </div>
        <div class="db-goal-track">
          <div class="db-goal-fill" style="width:${goalPct}%;background:${goalPct>=100?'linear-gradient(90deg,#10b981,#34d399)':goalPct>=50?'linear-gradient(90deg,#6366f1,#a855f7)':'linear-gradient(90deg,#f59e0b,#fbbf24)'}"></div>
        </div>
        <div class="db-goal-milestones">
          ${[25,50,75,100].map(m=>`
            <div class="db-milestone ${goalPct>=m?'reached':''}">
              <div class="db-ms-dot">${goalPct>=m?'✓':''}</div>
              <div class="db-ms-label">${m}%</div>
            </div>`).join('')}
        </div>
      </div>

      <!-- ════════════════════════════════════════════════════
           MAIN TWO-COLUMN GRID
      ════════════════════════════════════════════════════ -->
      <div class="dashboard-grid">

        <!-- ── LEFT COLUMN ── -->
        <div style="display:flex;flex-direction:column;gap:20px">

          <!-- AI ALERTS (only if there are any) -->
          ${procs.length ? `
          <div class="card" style="border-left:4px solid #ef4444;animation-delay:.06s">
            <div class="card-header">
              <div class="card-title" style="color:#b91c1c">🚨 Procrastination Alerts</div>
              <span class="badge badge-red">${procs.length} item${procs.length>1?'s':''}</span>
            </div>
            ${procs.slice(0,3).map((p,i)=>`
              <div class="ai-alert ${p.procrastinationScore>70?'critical':'high'}"
                   style="animation-delay:${.05+i*.07}s">
                <span>${p.procrastinationScore>70?'🚨':'🔶'}</span>
                <span>${p.suggestion}</span>
              </div>`).join('')}
          </div>` : ''}

          <!-- AI TIME SUGGESTIONS -->
          <div class="card" style="animation-delay:.10s">
            <div class="card-header">
              <div class="card-title">💡 Smart Suggestions</div>
              <button class="btn btn-outline btn-sm" onclick="refreshDashboard()"
                style="font-size:12px;padding:4px 10px">↻</button>
            </div>
            <div id="timeSuggestions">
              ${(timeOpt.data||[]).slice(0,4).map((s,i)=>`
                <div class="ai-alert ${s.priority}" style="animation-delay:${.05+i*.07}s">
                  <span>${s.priority==='critical'?'🚨':s.priority==='high'?'🔶':'💡'}</span>
                  <span>${s.message}</span>
                </div>`).join('')
              || `<div class="db-all-good">
                    <span style="font-size:22px">🎉</span>
                    <span>You're perfectly on track — no suggestions!</span>
                  </div>`}
            </div>
          </div>

          <!-- PRIORITY TASKS -->
          <div class="card" style="animation-delay:.14s">
            <div class="card-header">
              <div class="card-title">📋 Priority Tasks</div>
              <button class="btn btn-primary btn-sm" onclick="navigateTo('tasks')"
                style="font-size:12px;padding:5px 12px">View all →</button>
            </div>
            <div id="priorityTasksList"></div>
          </div>

        </div>

        <!-- ── RIGHT COLUMN ── -->
        <div style="display:flex;flex-direction:column;gap:20px">

          <!-- POMODORO TIMER -->
          <div class="db-pom-card">
            <div class="db-pom-header">
              <div class="db-pom-title">⏱ Pomodoro Timer</div>
              <span class="badge badge-purple" id="pomStatusBadge">Ready</span>
            </div>
            <div class="pomodoro-widget" id="pomodoroWidget">
              <div class="pomodoro-ring" id="pomodoroRing">
                <svg viewBox="0 0 150 150">
                  <circle class="ring-bg"   cx="75" cy="75" r="64"/>
                  <circle class="ring-fill" cx="75" cy="75" r="64" id="pomodoroArc"
                    stroke-dasharray="402.1" stroke-dashoffset="0"/>
                </svg>
                <div class="ring-label" id="pomodoroLabel">25:00</div>
              </div>
              <div class="pomodoro-phase work" id="pomodoroPhase">FOCUS</div>
              <div class="pomodoro-cycles" id="pomodoroCycles">🔁 Cycles: 0</div>
              <div class="pomodoro-controls">
                <button class="btn btn-primary btn-sm" id="pomodoroStart">▶ Start</button>
                <button class="btn btn-outline btn-sm" id="pomodoroStop">■ Stop</button>
              </div>
            </div>
          </div>

          <!-- 7-DAY STUDY CHART -->
          <div class="card" style="animation-delay:.16s">
            <div class="card-header">
              <div class="card-title">📊 7-Day Study</div>
              <span class="badge badge-blue">${d.last7Days?.length||0} days</span>
            </div>
            <div id="weeklyChartContainer" style="min-height:185px"></div>
          </div>

        </div>
      </div>
    `;

    await renderPriorityTasks();
    renderWeeklyChart(d.last7Days || []);
    initPomodoroUI(profile.data);

  } catch (err) {
    root.innerHTML = `
      <div class="empty-state" style="padding:80px 24px">
        <span class="empty-state-icon">⚠️</span>
        <h3>Couldn't load dashboard</h3>
        <p style="font-size:14px;color:#64748b;margin:8px 0 22px">${err.message}</p>
        <button class="btn btn-primary" onclick="renderDashboard()">↻ Try again</button>
      </div>`;
  }
}

/* ──────────────────────────────────────────────────────────
   STAT CARD
────────────────────────────────────────────────────────── */
/**
 * Builds the HTML for one small stat card used in the top grid.
 * @param {string} icon  - emoji shown in the colored icon square
 * @param {string} color - color theme class for the icon (e.g. 'blue')
 * @param {string} label - small text above the value (e.g. 'Total Tasks')
 * @param {string|number} value - the big number/text for the card
 * @param {string} sub   - smaller helper line under the value
 * @returns {string} HTML markup for the stat card
 */
function statCard(icon, color, label, value, sub) {
  return `
    <div class="stat-card">
      <div class="stat-icon ${color}">${icon}</div>
      <div class="stat-info">
        <div class="stat-label">${label}</div>
        <div class="stat-value">${value}</div>
        <div class="stat-sub">${sub}</div>
      </div>
    </div>`;
}

/* ──────────────────────────────────────────────────────────
   PRIORITY TASKS
────────────────────────────────────────────────────────── */
/**
 * Loads tasks from the API and fills the "Priority Tasks" card
 * (#priorityTasksList) with the 5 most recent unfinished tasks,
 * each showing its deadline badge and priority. Shows a friendly
 * "all caught up" state when there is nothing pending.
 * @returns {Promise<void>}
 */
async function renderPriorityTasks() {
  const list = document.getElementById('priorityTasksList');
  if (!list) return; // the card isn't on screen (e.g. error state) — nothing to fill
  try {
    const res   = await TasksAPI.getAll();
    // Keep only unfinished tasks and cap the list at 5 so the card stays short.
    const tasks = (res.data || []).filter(t => !t.completed).slice(0, 5);

    if (!tasks.length) {
      list.innerHTML = `
        <div class="empty-state" style="padding:24px 16px">
          <span class="empty-state-icon">✅</span>
          <h3 style="color:#059669">All caught up!</h3>
          <p style="font-size:13px;color:#64748b;margin-top:4px">No pending tasks 🎉</p>
        </div>`;
      return;
    }

    list.innerHTML = `
      <div class="task-list">
        ${tasks.map((task, idx) => {
          const dl  = deadlineLabel(task.deadline);
          const pri = priorityLabel(task.priority || 0);
          return `
            <div class="task-item" onclick="navigateTo('tasks')" style="animation-delay:${idx*.07}s">
              <div class="task-priority-bar ${pri.bar}"></div>
              <div class="task-info">
                <div class="task-title-text">${task.title}</div>
                <div class="task-meta">${task.course||'—'} · ${task.type||'Task'}</div>
              </div>
              <div style="text-align:right;flex-shrink:0;min-width:72px">
                <div class="task-deadline ${dl.cls}">${dl.label}</div>
                <span class="task-score ${pri.bar}">${pri.label}</span>
              </div>
            </div>`;
        }).join('')}
      </div>`;
  } catch {
    list.innerHTML = `<p style="color:#64748b;font-size:13px;padding:10px 0">Unable to load tasks</p>`;
  }
}

/* ──────────────────────────────────────────────────────────
   WEEKLY BAR CHART
────────────────────────────────────────────────────────── */
/**
 * Draws the 7-day study bar chart inside #weeklyChartContainer using the
 * shared renderBarChart helper. Minutes are converted to hours for the
 * labels, and the bars are filled with the purple SVG gradient defined
 * at the top of the dashboard HTML.
 * @param {Array<{date: string, studyMinutes: number}>} last7 - one record per day
 * @returns {void}
 */
function renderWeeklyChart(last7) {
  const container = document.getElementById('weeklyChartContainer');
  if (!container) return;

  if (!last7.length) {
    container.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;
        height:185px;color:#94a3b8;font-size:13px;gap:10px;font-weight:600">
        <span style="font-size:36px">📊</span>
        No study data yet — start a session!
      </div>`;
    return;
  }

  renderBarChart(container, last7.map(d => ({
    label: d.date ? d.date.slice(5) : '',       // 'MM-DD' part of the date, e.g. '11-16'
    value: d.studyMinutes || 0,                 // raw minutes; the formatters below convert to hours
    color: 'url(#barGrad)',                     // reference the SVG gradient defined above
  })), {
    height    : 185,
    formatY   : v => `${Math.round(v/60)}h`,    // axis labels show hours instead of raw minutes
    formatVal : v => `${Math.round(v/60)}h`,    // tooltip/value label in hours too
    animated  : true,
    gridColor : 'rgba(99,102,241,.1)',
    labelColor: '#64748b',
    valColor  : '#6366f1',
  });
}

/* ──────────────────────────────────────────────────────────
   POMODORO   (r=64 → C ≈ 402.1)
────────────────────────────────────────────────────────── */
// Timer state kept in module-level variables so any function can read/update it.
let pomodoroInterval = null;      // the setInterval handle (needed to stop the timer)
let pomodoroState    = {
  running: false, phase: 'work',  // phase alternates between 'work' and 'break'
  elapsed: 0, cycles: 0,          // seconds elapsed in the current phase; completed work rounds
  workMin: 25, breakMin: 5,       // phase lengths in minutes (overridden from profile)
};

/**
 * Wires up the Pomodoro widget: reads the user's preferred work/break
 * lengths from their profile, resets the display, and attaches the
 * Start/Stop button handlers.
 * @param {object} profile - the user profile with pomodoroWork / pomodoroBreak values
 * @returns {void}
 */
function initPomodoroUI(profile) {
  // Fall back to the classic 25/5 defaults if the profile has no values yet.
  pomodoroState.workMin  = profile.pomodoroWork  || 25;
  pomodoroState.breakMin = profile.pomodoroBreak || 5;
  updatePomodoroDisplay();
  document.getElementById('pomodoroStart').onclick = startPomodoro;
  document.getElementById('pomodoroStop').onclick  = stopPomodoro;
}

/**
 * Starts the Pomodoro timer. Does nothing if it is already running.
 * Marks the Start button/badge as "active" and ticks once every second.
 * @returns {void}
 */
function startPomodoro() {
  if (pomodoroState.running) return; // guard: don't start a second timer
  pomodoroState.running = true;
  pomodoroState.elapsed = 0;         // start counting from zero for this run
  const btn   = document.getElementById('pomodoroStart');
  const badge = document.getElementById('pomStatusBadge');
  if (btn)   btn.innerHTML   = '⏸ Running';
  if (badge) { badge.textContent = '● Active'; badge.className = 'badge badge-green'; }
  // setInterval returns an id; tickPomodoro runs every 1000 ms (1 second).
  pomodoroInterval = setInterval(tickPomodoro, 1000);
}

/**
 * Stops the timer and fully resets it: clears the interval, resets state
 * to a fresh 25/5 "work" phase with zero cycles, and restores the UI.
 * @returns {void}
 */
function stopPomodoro() {
  clearInterval(pomodoroInterval);
  // Spread the old state so we get a brand-new object, not a mutated one.
  pomodoroState = { ...pomodoroState, running: false, elapsed: 0, cycles: 0, phase: 'work' };
  const btn   = document.getElementById('pomodoroStart');
  const badge = document.getElementById('pomStatusBadge');
  if (btn)   btn.innerHTML   = '▶ Start';
  if (badge) { badge.textContent = 'Ready'; badge.className = 'badge badge-purple'; }
  updatePomodoroDisplay();
}

/**
 * Runs once per second while the timer is active. Increments the elapsed
 * seconds and, when the current phase's total is reached, switches
 * between work and break (counting a completed cycle after each work
 * phase) and shows a toast. Then refreshes the on-screen display.
 * @returns {void}
 */
function tickPomodoro() {
  pomodoroState.elapsed++;  // one more second done in this phase
  // Total length of the current phase, converted from minutes to seconds.
  const total = (pomodoroState.phase === 'work'
    ? pomodoroState.workMin : pomodoroState.breakMin) * 60;
  if (pomodoroState.elapsed >= total) {
    if (pomodoroState.phase === 'work') {
      // A full work session finished → count it and give the user a break.
      pomodoroState.cycles++;
      pomodoroState.phase = 'break';
      showToast('🎉 Focus session done! Take a break.', 'success');
    } else {
      // Break over → back to the next work session.
      pomodoroState.phase = 'work';
      showToast('💪 Break over! Back to focus.', 'info');
    }
    pomodoroState.elapsed = 0;  // restart the countdown for the new phase
  }
  updatePomodoroDisplay();
}

/**
 * Updates the Pomodoro widget's numbers and ring for the current state:
 * the mm:ss countdown label, the FOCUS/BREAK phase text, the cycle count,
 * and how much of the SVG ring is filled (via stroke-dashoffset).
 * @returns {void}
 */
function updatePomodoroDisplay() {
  const total     = (pomodoroState.phase === 'work'
    ? pomodoroState.workMin : pomodoroState.breakMin) * 60;
  const remaining = total - pomodoroState.elapsed;
  // padStart(2,'0') keeps the clock looking like "05:09" instead of "5:9".
  const m  = String(Math.floor(remaining / 60)).padStart(2,'0');
  const s  = String(remaining % 60).padStart(2,'0');

  const label  = document.getElementById('pomodoroLabel');
  const phase  = document.getElementById('pomodoroPhase');
  const cycles = document.getElementById('pomodoroCycles');
  const arc    = document.getElementById('pomodoroArc');
  if (!label) return;

  label.textContent  = `${m}:${s}`;
  phase.textContent  = pomodoroState.phase === 'work' ? 'FOCUS' : 'BREAK';
  phase.className    = `pomodoro-phase ${pomodoroState.phase}`;
  cycles.textContent = `🔁 Cycles: ${pomodoroState.cycles}`;

  // The ring is an SVG circle with circumference ≈ 402.1 (2π × r=64).
  // Shrinking the dashoffset reveals more of the ring as time passes.
  const CIRC = 402.1;
  const pct  = pomodoroState.elapsed / total;
  arc.setAttribute('stroke-dasharray',  CIRC);
  arc.setAttribute('stroke-dashoffset', CIRC * (1 - pct));
  // Purple gradient while focusing, green gradient while on break.
  arc.setAttribute('stroke', pomodoroState.phase === 'work'
    ? 'url(#pomGrad2)' : 'url(#breakGrad)');
}

/**
 * Re-renders the dashboard from scratch. Used by the "Refresh" button
 * and the ↻ icon on the suggestions card to pull the latest data.
 * @returns {Promise<void>}
 */
async function refreshDashboard() { await renderDashboard(); }
