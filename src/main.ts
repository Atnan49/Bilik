import './styles/main.css';
import './styles/editorial.css';
import { BilikApp } from './app';

const mountEl = document.getElementById('app');
if (mountEl) {
  const app = new BilikApp(mountEl);
  app.mount();
}
