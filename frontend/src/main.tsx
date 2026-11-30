import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { applyTheme, useTheme } from './lib/theme';
import { initTelegram } from './lib/telegram';

applyTheme(useTheme.getState().mode);
initTelegram();

// Lock pinch / double-tap zoom on phones (iOS Safari ignores user-scalable=no).
// The map keeps its own pinch-zoom.
const insideMap = (t: EventTarget | null) => t instanceof Element && !!t.closest('.leaflet-container');
document.addEventListener('gesturestart', (e) => !insideMap(e.target) && e.preventDefault());
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 1 && !insideMap(e.target)) e.preventDefault();
  },
  { passive: false }
);
let lastTouchEnd = 0;
document.addEventListener(
  'touchend',
  (e) => {
    const now = Date.now();
    if (now - lastTouchEnd < 300 && !insideMap(e.target)) e.preventDefault();
    lastTouchEnd = now;
  },
  { passive: false }
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
