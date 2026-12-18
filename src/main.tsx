import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Global Two-Tier Demo Key Quota Defense for Google Maps Platform
if (typeof window !== 'undefined') {
  const triggerGmpQuotaExceeded = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };

  (window as any).gm_authFailure = () => {
    triggerGmpQuotaExceeded();
  };

  const origConsoleError = console.error.bind(console);
  console.error = (...args: any[]) => {
    origConsoleError(...args);
    const joined = args
      .map((a) => (typeof a === 'string' ? a : a?.message || String(a || '')))
      .join(' ');
    if (
      joined.includes('OverQuotaMapError') ||
      joined.includes('QuotaExceededError') ||
      joined.includes('OVER_QUERY_LIMIT') ||
      joined.includes('RESOURCE_EXHAUSTED')
    ) {
      triggerGmpQuotaExceeded();
    }
  };
}

// Register Service Worker for PWA and Android App installation
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        console.log('[LUNA Z PWA] ServiceWorker registered successfully with scope:', registration.scope);
      })
      .catch((error) => {
        console.warn('[LUNA Z PWA] ServiceWorker registration failed:', error);
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

