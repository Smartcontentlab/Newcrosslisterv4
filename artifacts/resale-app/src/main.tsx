import { createRoot } from 'react-dom/client';

import App from './App';
import { initTheme } from './lib/theme';

import './index.css';

initTheme();

createRoot(document.getElementById('root')!).render(<App />);

// Lets Chrome/Edge/phones install CrossLinkOS as an app ("Install CrossLinkOS" in the address bar).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('/sw.js').catch(() => undefined); });
}
