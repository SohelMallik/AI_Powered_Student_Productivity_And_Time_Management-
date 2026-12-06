// ============================================================
// App Root – Router
// ============================================================
// This is the top-level component of the React app. It sets up
// client-side routing (React Router) so the URL decides which
// page is shown. Each page is "lazy-loaded" (fetched from the
// server only when first visited) to keep the initial load fast.
// A <Layout> wraps every page to provide the sidebar and topbar.
import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from '@/components/Layout';

// `lazy()` tells React to download each page's code only when
// the user first navigates to it, instead of bundling every
// page into one big file that must be downloaded up front.
const Dashboard    = lazy(() => import('@/pages/Dashboard'));
const Tasks        = lazy(() => import('@/pages/Tasks'));
const Schedule     = lazy(() => import('@/pages/Schedule'));
const StudyTracker = lazy(() => import('@/pages/StudyTracker'));
const Semester     = lazy(() => import('@/pages/Semester'));
const Analytics    = lazy(() => import('@/pages/Analytics'));
const AIInsights   = lazy(() => import('@/pages/AIInsights'));
const Settings     = lazy(() => import('@/pages/Settings'));
const Notes        = lazy(() => import('@/pages/Notes'));
const Flashcards   = lazy(() => import('@/pages/Flashcards'));

/**
 * Small centered spinner shown inside <Suspense> while a lazy-loaded
 * page's JavaScript file is still downloading.
 */
function LoadingFallback() {
  return (
    // Centers the spinner vertically/horizontally in the middle of the content area.
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
      <div className="spinner" />
    </div>
  );
}

/**
 * Root component: wraps everything in a BrowserRouter (keeps the URL
 * in sync with the UI), renders the shared Layout (sidebar/topbar),
 * and maps each URL path to its page component.
 */
export default function App() {
  return (
    // BrowserRouter enables navigation without full page reloads.
    <BrowserRouter>
      {/* Layout provides the sidebar + topbar around the current page. */}
      <Layout>
        {/* Suspense shows the spinner while a lazy page is loading. */}
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            {/* "/" isn't a real page — send visitors straight to the dashboard.
                "replace" avoids polluting the browser history with the empty path. */}
            <Route path="/"             element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard"    element={<Dashboard />} />
            <Route path="/tasks"        element={<Tasks />} />
            <Route path="/schedule"     element={<Schedule />} />
            <Route path="/study"        element={<StudyTracker />} />
            <Route path="/semester"     element={<Semester />} />
            <Route path="/analytics"    element={<Analytics />} />
            <Route path="/ai-insights"  element={<AIInsights />} />
            <Route path="/notes"        element={<Notes />} />
            <Route path="/flashcards"   element={<Flashcards />} />
            <Route path="/settings"     element={<Settings />} />
          </Routes>
        </Suspense>
      </Layout>
    </BrowserRouter>
  );
}
