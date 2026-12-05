// ============================================================
// React App Entry
// ============================================================
// This is the very first file the browser runs when the app starts.
// It finds the empty <div id="root"> in index.html, builds the whole
// React component tree inside it, and imports the global stylesheet.
// StrictMode is a development-only helper that runs components twice
// to help surface bugs.
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css'; // global styles for the whole app

// React 18's way of creating a root render target.
// The "!" tells TypeScript this element is guaranteed to exist in index.html.
ReactDOM.createRoot(document.getElementById('root')!).render(
  // StrictMode adds extra dev-time checks; it does not change production behavior.
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
