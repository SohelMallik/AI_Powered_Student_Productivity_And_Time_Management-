// ============================================================
// Dashboard Page  ★ Full Animation + Vivid Colours
// ============================================================
// This is the main home page of the study app. It shows four quick
// stat cards (tasks, study time today, day streak, AI alerts), a
// progress bar for today's study goal, AI procrastination alerts and
// time suggestions, a list of upcoming tasks, and a working Pomodoro
// timer with a circular countdown ring. All data is fetched from the
// backend when the page loads.
import { useEffect, useState } from 'react';
import { analyticsApi, aiApi, studyApi, tasksApi } from '@/services/api';
import type { AnalyticsOverview, ProcrastinationItem, Task, TimeSuggestion, UserProfile } from '@/types';
import styles from './Dashboard.module.css';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

/**
 * Converts a number of minutes into a short, readable string.
 * Example: 135 -> "2h 15m", 45 -> "45m". Used in the stat cards.
 */
function minutesToHM(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/**
 * Returns a CSS gradient colour for a task's priority bar.
 * Higher priority scores get "hotter" colours (red for 80+,
 * orange for 60+, purple for 40+, green otherwise).
 */
function priorityGradient(score: number): string {
  if (score >= 80) return 'linear-gradient(135deg,#ef4444,#f97316)';
  if (score >= 60) return 'linear-gradient(135deg,#f59e0b,#fbbf24)';
  if (score >= 40) return 'linear-gradient(135deg,#6366f1,#8b5cf6)';
  return 'linear-gradient(135deg,#10b981,#34d399)';
}

/**
 * The Dashboard page component.
 * Loads analytics, AI alerts, tasks and the user profile from the API,
 * then renders stat cards, a goal progress bar, priority lists and an
 * interactive Pomodoro timer.
 */
export default function Dashboard() {
  // Data fetched from the backend on page load (null = not loaded yet).
  const [overview,   setOverview]   = useState<AnalyticsOverview | null>(null);
  // AI-detected procrastination warnings for unfinished tasks.
  const [procs,      setProcs]      = useState<ProcrastinationItem[]>([]);
  // The user's first 5 unfinished tasks, shown as "Priority Tasks".
  const [tasks,      setTasks]      = useState<Task[]>([]);
  // AI tips about how the user could better use their time.
  const [timeOpts,   setTimeOpts]   = useState<TimeSuggestion[]>([]);
  // User settings, used for study goal and Pomodoro durations.
  const [profile,    setProfile]    = useState<UserProfile | null>(null);
  // Minutes studied today (for the goal progress bar).
  const [todayMin,   setTodayMin]   = useState(0);
  // True while the initial data fetch is still running.
  const [loading,    setLoading]    = useState(true);
  // --- Pomodoro timer state ---
  // Whether we are in a focus ("work") or a break session.
  const [pomPhase,   setPomPhase]   = useState<'work' | 'break'>('work');
  // Seconds elapsed in the current phase (0 until the timer starts).
  const [pomElapsed, setPomElapsed] = useState(0);
  // Whether the countdown is currently ticking.
  const [pomRunning, setPomRunning] = useState(false);
  // How many complete work->break cycles the user has finished.
  const [pomCycles,  setPomCycles]  = useState(0);

  // Fetch all dashboard data in one go when the page first mounts.
  useEffect(() => {
    (async () => {
      try {
        const [ovRes, procRes, taskRes, timeRes, profRes, todayRes] = await Promise.all([
          analyticsApi.overview(),
          aiApi.procrastination(),
          tasksApi.getAll(),
          aiApi.timeOptimization(),
          aiApi.getProfile(),
          studyApi.getToday(),
        ]);
        setOverview(ovRes.data.data);
        setProcs(procRes.data.data || []);
        // Keep only unfinished tasks and show at most 5 of them.
        setTasks((taskRes.data.data || []).filter((t: Task) => !t.completed).slice(0, 5));
        setTimeOpts(timeRes.data.data || []);
        setProfile(profRes.data.data);
        // "totalMinutes" is minutes studied today; default to 0 if missing.
        setTodayMin((todayRes.data as any).totalMinutes || 0);
      } finally {
        // Always stop showing the loading screen, even if a request failed.
        setLoading(false);
      }
    })();
  }, []);

  // Pomodoro timer: ticks once per second while the timer is running.
  // Switches from work to break (or back) and counts finished cycles.
  useEffect(() => {
    if (!pomRunning || !profile) return; // do nothing when paused or profile not loaded
    const tick = setInterval(() => {
      // Advance the countdown by 1 second each tick.
      setPomElapsed(prev => {
        // How many seconds the current phase should last.
        const totalSec = (pomPhase === 'work' ? profile.pomodoroWork : profile.pomodoroBreak) * 60;
        if (prev + 1 >= totalSec) {
          // Phase finished: flip work<->break, bump the cycle counter
          // when a work phase just completed, and reset the countdown.
          setPomPhase(ph => ph === 'work' ? (setPomCycles(c => c + 1), 'break') : 'work');
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    // Stop the interval when the effect is cleaned up or re-created.
    return () => clearInterval(tick);
  }, [pomRunning, pomPhase, profile]);

  // Show a simple loading screen until the first data fetch finishes.
  if (loading) {
    return (
      <div className={styles.loadingScreen}>
        <div className={styles.loadingSpinner}/>
        <div className={styles.loadingText}>Loading your dashboard…</div>
      </div>
    );
  }

  // --- Values derived from the fetched data (recomputed every render) ---
  // Daily study goal converted to minutes (defaults to 6 hours).
  const goalMin   = (profile?.studyGoalHours || 6) * 60;
  // Percent of today's goal already reached, capped at 100.
  const goalPct   = Math.min(100, Math.round((todayMin / goalMin) * 100));
  // Pomodoro phase lengths in seconds (default 25 min work, 5 min break).
  const workSec   = (profile?.pomodoroWork  || 25) * 60;
  const breakSec  = (profile?.pomodoroBreak || 5)  * 60;
  // Length of whichever phase is currently active.
  const totalSec  = pomPhase === 'work' ? workSec : breakSec;
  // Seconds still left on the countdown.
  const remaining = totalSec - pomElapsed;
  // How much of the ring should be filled (0 = empty, 1 = full).
  const arcPct    = pomElapsed / totalSec;
  // Circumference of the SVG ring (radius 58) — used to draw the arc.
  const CIRC      = 364.4;   // 2π × 58

  // Format remaining time as zero-padded mm:ss (e.g. "04:37").
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');

  /**
   * Picks background / border / text colours for alert banners based
   * on their priority level (critical = red, high = amber, else indigo).
   */
  const alertStyle = (priority: string) => {
    if (priority === 'critical') return { bg: 'rgba(239,68,68,.1)', border: '#ef4444', color: '#7f1d1d' };
    if (priority === 'high')     return { bg: 'rgba(245,158,11,.1)', border: '#f59e0b', color: '#78350f' };
    return { bg: 'rgba(99,102,241,.1)', border: '#6366f1', color: '#312e81' };
  };

  return (
    <div className={styles.page}>

      {/* SVG Gradient defs for pomodoro ring */}
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <defs>
          <linearGradient id="rPomWork" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1"/>
            <stop offset="100%" stopColor="#a855f7"/>
          </linearGradient>
          <linearGradient id="rPomBreak" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10b981"/>
            <stop offset="100%" stopColor="#34d399"/>
          </linearGradient>
        </defs>
      </svg>

      {/* ── Page Title ── */}
      <div className={styles.pageTitle}>
        <span>🎓</span>
        <span>Dashboard</span>
        <span className={styles.pageTitleAccent}>Overview</span>
      </div>

      {/* ── Stat Cards ── */}
      {/* Four summary cards: tasks, study time, streak, AI alerts.
          The array below defines each card's icon, label, value and
          sub-text, which is then rendered by the .map() that follows. */}
      <div className={styles.statsGrid}>
        {[
          { icon:'📚', bg:'linear-gradient(135deg,#e0e7ff,#c7d2fe)', label:'Total Tasks',   value: String(overview?.totalTasks || 0),      sub: `✓ ${overview?.completedTasks || 0} completed`,   subColor:'#10b981' },
          { icon:'⏱',  bg:'linear-gradient(135deg,#d1fae5,#a7f3d0)', label:'Study Today',   value: minutesToHM(todayMin),                   sub: `Goal: ${minutesToHM(goalMin)}`,                  subColor:'#6366f1' },
          { icon:'🔥', bg:'linear-gradient(135deg,#ffedd5,#fed7aa)', label:'Day Streak',    value: `${overview?.streakDays || 0}d`,          sub: 'Keep going! 💪',                                subColor:'#f97316' },
          { icon:'🤖', bg:'linear-gradient(135deg,#f3e8ff,#e9d5ff)', label:'AI Alerts',     value: String(procs.length),                    sub: procs.length ? `${procs.length} need attention` : 'All clear ✓', subColor: procs.length ? '#ef4444' : '#10b981' },
        ].map((c, i) => (
          // Stagger the entrance animation slightly for each card.
          <div key={i} className={styles.statCard} style={{ animationDelay: `${i * 0.06 + 0.04}s` }}>
            <div className={styles.statIcon} style={{ background: c.bg }}>{c.icon}</div>
            <div className={styles.statInfo}>
              <div className={styles.statLabel}>{c.label}</div>
              <div className={styles.statValue}>{c.value}</div>
              <div className={styles.statSub} style={{ color: c.subColor }}>{c.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Goal Progress ── */}
      {/* Progress bar showing minutes studied today vs the daily goal.
          The fill colour changes with progress: amber < 50%,
          indigo/purple 50-99%, green at 100%. */}
      <div className={styles.goalCard}>
        <div className={styles.goalHeader}>
          <div>
            <div className={styles.goalTitle}>📈 Today's Study Goal</div>
            <div className={styles.goalSub}>{minutesToHM(todayMin)} completed of {minutesToHM(goalMin)}</div>
          </div>
          <div className={styles.goalBadge}>{goalPct >= 100 ? '🎉 Done!' : `${goalPct}%`}</div>
        </div>
        <div className={styles.progressBar}>
          <div
            className={styles.progressFill}
            style={{
              width: `${goalPct}%`,
              background: goalPct >= 100
                ? 'linear-gradient(90deg,#10b981,#34d399)'
                : goalPct >= 50
                  ? 'linear-gradient(90deg,#6366f1,#8b5cf6,#a855f7)'
                  : 'linear-gradient(90deg,#f59e0b,#fbbf24)',
            }}
          />
        </div>
      </div>

      {/* ── Main Grid ── */}
      {/* Two-column layout: AI alerts / suggestions / tasks on the
          left, Pomodoro timer on the right. */}
      <div className={styles.dashGrid}>

        {/* Left column */}
        <div className={styles.leftCol}>

          {/* AI Alerts */}
          {/* Shown only when the AI found procrastination issues.
              The top 3 alerts are displayed with red (critical, score
              > 70) or amber (high) styling. */}
          {procs.length > 0 && (
            <div className={styles.card} style={{ animationDelay: '.08s' }}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>🚨 AI Procrastination Alerts</span>
                <span className={styles.badgeRed}>{procs.length}</span>
              </div>
              {procs.slice(0, 3).map((p, i) => {
                // Score above 70 counts as critical (red), otherwise high (amber).
                const sty = alertStyle(p.procrastinationScore > 70 ? 'critical' : 'high');
                return (
                  <div key={i} className={styles.alertBanner} style={{
                    background: sty.bg,
                    borderLeftColor: sty.border,
                    color: sty.color,
                    animationDelay: `${0.06 + i * 0.07}s`,
                  }}>
                    <span className={styles.alertIcon}>{p.procrastinationScore > 70 ? '🚨' : '🔶'}</span>
                    <span>{p.suggestion}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Time Suggestions */}
          <div className={styles.card} style={{ animationDelay: '.14s' }}>
            <div className={styles.cardHeader}>
              <span className={styles.cardTitle}>💡 AI Time Suggestions</span>
            </div>
            {timeOpts.length > 0 ? timeOpts.slice(0, 4).map((s, i) => {
              // Icon and colours depend on the suggestion's priority level.
              const sty = alertStyle(s.priority);
              return (
                <div key={i} className={styles.alertBanner} style={{
                  background: sty.bg,
                  borderLeftColor: sty.border,
                  color: sty.color,
                  animationDelay: `${0.07 + i * 0.07}s`,
                }}>
                  <span className={styles.alertIcon}>{s.priority === 'critical' ? '🚨' : s.priority === 'high' ? '🔶' : '💡'}</span>
                  <span>{s.message}</span>
                </div>
              );
            }) : (
              <div className={styles.allClear}>🎉 All optimized — you're on track!</div>
            )}
          </div>

          {/* Priority Tasks */}
          <div className={styles.card} style={{ animationDelay: '.20s' }}>
            <div className={styles.cardHeader}>
              <span className={styles.cardTitle}>📋 Priority Tasks</span>
            </div>
            {tasks.length > 0 ? tasks.map((task, i) => (
              <div key={task.id} className={styles.taskRow} style={{ animationDelay: `${i * 0.07}s` }}>
                {/* Left colour strip, coloured by task priority. */}
                <div className={styles.taskBar} style={{ background: priorityGradient(task.priority) }}/>
                <div className={styles.taskInfo}>
                  <div className={styles.taskTitle}>{task.title}</div>
                  <div className={styles.taskMeta}>{task.course} · {task.type}</div>
                </div>
                {/* Deadline text: red if the deadline has already passed,
                    green otherwise. dayjs .fromNow() prints e.g. "in 3 hours". */}
                <div
                  className={styles.taskDeadline}
                  style={{ color: new Date(task.deadline) < new Date() ? '#ef4444' : '#10b981' }}
                >
                  {dayjs(task.deadline).fromNow()}
                </div>
              </div>
            )) : (
              <div className={styles.allClear}>✅ No pending tasks — all clear!</div>
            )}
          </div>
        </div>

        {/* Right column */}
        <div className={styles.rightCol}>

          {/* Pomodoro */}
          {/* A focus/break timer with an animated SVG countdown ring.
              "Start" begins the ticking; "Stop" resets everything. */}
          <div className={styles.card} style={{ animationDelay: '.10s' }}>
            <div className={styles.cardHeader}>
              <span className={styles.cardTitle}>⏱ Pomodoro Timer</span>
              <span className={styles.badgePhase} style={{
                background: pomRunning
                  ? 'linear-gradient(135deg,#10b981,#34d399)'
                  : 'linear-gradient(135deg,#e0e7ff,#c7d2fe)',
                color: pomRunning ? '#fff' : '#4338ca',
              }}>
                {pomRunning ? '● Active' : 'Ready'}
              </span>
            </div>

            <div className={styles.pomWrap}>
              {/* SVG Ring */}
              {/* The grey circle is the empty track; the coloured arc
                  fills clockwise as time passes (the -90deg rotation
                  makes it start from the top). strokeDasharray/dashoffset
                  control how much of the circle is visible. */}
              <div className={styles.pomRing}>
                <svg viewBox="0 0 136 136" width="136" height="136" style={{ transform: 'rotate(-90deg)' }}>
                  <circle cx="68" cy="68" r="58" fill="none" stroke="#e0e7ff" strokeWidth="10"/>
                  <circle cx="68" cy="68" r="58" fill="none"
                    stroke={`url(#${pomPhase === 'work' ? 'rPomWork' : 'rPomBreak'})`}
                    strokeWidth="10" strokeLinecap="round"
                    strokeDasharray={CIRC}
                    strokeDashoffset={CIRC * (1 - arcPct)}
                    style={{ transition: 'stroke-dashoffset .7s cubic-bezier(.4,0,.2,1)', filter: 'drop-shadow(0 0 8px rgba(99,102,241,.45))' }}
                  />
                </svg>
                <div className={styles.pomLabel}>{mm}:{ss}</div>
              </div>

              {/* Phase badge */}
              {/* Shows FOCUS (red tint) or BREAK (green tint) depending
                  on the active phase. */}
              <div className={styles.pomPhase} style={
                pomPhase === 'work'
                  ? { background: 'linear-gradient(135deg,#fee2e2,#fecaca)', color: '#991b1b' }
                  : { background: 'linear-gradient(135deg,#d1fae5,#a7f3d0)', color: '#065f46' }
              }>
                {pomPhase === 'work' ? 'FOCUS' : 'BREAK'}
              </div>

              <div className={styles.pomCycles}>🔁 Cycles: {pomCycles}</div>

              <div className={styles.pomControls}>
                {/* Start: begins the countdown. Stop: pauses and resets
                    elapsed time, cycle count and phase back to "work". */}
                <button
                  className={styles.btnPrimary}
                  onClick={() => setPomRunning(true)}
                  disabled={pomRunning}
                >▶ Start</button>
                <button
                  className={styles.btnOutline}
                  onClick={() => { setPomRunning(false); setPomElapsed(0); setPomCycles(0); setPomPhase('work'); }}
                >■ Stop</button>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
