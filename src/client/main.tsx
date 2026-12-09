import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Landing } from './landing.js';
import { Workspace } from './workspace.js';
import './styles.css';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>{window.location.pathname === '/check' ? <Workspace /> : <Landing />}</StrictMode>,
  );
}
