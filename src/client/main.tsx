import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './components/error-boundary.js';
import { Landing } from './pages/landing.js';
import { Workspace } from './pages/workspace.js';
import './styles.css';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary>
        {window.location.pathname === '/check' ? <Workspace /> : <Landing />}
      </ErrorBoundary>
    </StrictMode>,
  );
}
