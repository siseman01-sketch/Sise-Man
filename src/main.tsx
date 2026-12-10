import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) =>
        Promise.all(
          registrations
            .filter((reg) => reg.active?.scriptURL.endsWith('/sw.js'))
            .map((reg) => reg.unregister())
        )
      )
      .catch(() => undefined)
      .finally(() => {
        navigator.serviceWorker
          .register('/service-worker.js', { scope: '/' })
          .catch((err) => {
            console.warn('Service Worker registration failed:', err);
          });
      });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
