import './styles/main.css';
import './styles/editorial.css';
import { BilikApp } from './app';

const mountEl = document.getElementById('app');
if (mountEl) {
  const app = new BilikApp(mountEl);
  app.mount();
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline cache registration is progressive enhancement; ignore if blocked by privacy mode.
    });
  });
}
