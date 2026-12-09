import { Component } from 'react';
import type { ReactNode } from 'react';

interface BoundaryState {
  failed: boolean;
}

/** Catch render failures so a bug shows a recoverable page instead of a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  override state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  override componentDidCatch(error: Error) {
    reportError(error);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="site-width crash" role="alert">
        <h1>Something went wrong.</h1>
        <p>The page could not be displayed. Reload it, or return to the home page.</p>
        <a className="button button-navy" href="/">
          Back to SignalBridge
        </a>
      </main>
    );
  }
}
