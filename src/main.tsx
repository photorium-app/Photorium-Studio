import { createRoot } from 'react-dom/client';
import './services/whopService';
import App from './App.tsx';
import './index.css';

if (typeof globalThis !== 'undefined') {
  const g = globalThis as Record<string, any>;
  if (!g.CSS || typeof g.CSS !== 'object') g.CSS = {};
  if (typeof g.CSS.escape !== 'function') {
    g.CSS.escape = (v: unknown) => String(v).replace(/([^\w-])/g, '\\$1');
  }
  if (typeof g.CSS.supports !== 'function') {
    g.CSS.supports = () => true;
  }
  if (typeof g.sgCssEscape !== 'function') {
    g.sgCssEscape = g.CSS.escape;
  }
}

const mountEl = document.getElementById('root') || (() => {
  const el = document.createElement('div');
  el.id = 'root';
  document.body.appendChild(el);
  return el;
})();

createRoot(mountEl).render(<App />);
