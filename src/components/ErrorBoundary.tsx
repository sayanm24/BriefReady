// Last line of defence: a crash in any screen shows a friendly message with a way back,
// never a blank page.
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  failed: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Kept in the console for debugging; the visitor sees the friendly message below.
    console.error('BriefReady screen error', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main id="main" className="container error-page">
        <div className="card error-card" role="alert">
          <h1 className="error-title">Something went wrong on this page</h1>
          <p>
            Your work is saved on the server. Try again, or reload the page if it keeps happening.
          </p>
          <div className="portal-actions">
            <button type="button" className="btn" onClick={() => this.setState({ failed: false })}>
              Try again
            </button>
            <button type="button" className="btn" onClick={() => window.location.reload()}>
              Reload the page
            </button>
            <a
              className="btn"
              href={window.location.pathname}
              onClick={() => this.setState({ failed: false })}
            >
              Go to the home page
            </a>
          </div>
        </div>
      </main>
    );
  }
}
