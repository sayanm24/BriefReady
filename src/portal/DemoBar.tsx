import type { Role } from '../../shared/flow/types';
import { useSession } from '../firebase/sessionContext';
import { currentPath, HOME_FOR, navigate } from './router';
import { useAction } from './actions';

/** Demo only: switch between the freelancer and client side, or start the demo again. */
export function DemoBar() {
  const { view, setDemoView, resetDemo } = useSession();
  const reset = useAction();

  const switchTo = (next: Role) => {
    if (next === view) return;
    setDemoView(next);
    // The brief pages work for both sides; other screens belong to one side.
    const path = currentPath();
    const brief = /^\/briefs\/[^/]+/.exec(path)?.[0];
    navigate(brief ?? HOME_FOR[next]);
  };

  const onReset = async () => {
    if (
      !window.confirm(
        'Reset the demo? Your demo jobs and briefs will be replaced with fresh samples.',
      )
    )
      return;
    await reset.run(async () => {
      await resetDemo();
      navigate(HOME_FOR.freelancer);
    });
  };

  return (
    <div className="demo-bar" role="region" aria-label="Demo controls">
      <div className="demo-bar-inner">
        <span className="demo-bar-label">Demo mode</span>
        <div className="demo-switch" role="group" aria-label="Which side to view">
          <button
            type="button"
            className="demo-switch-btn"
            aria-pressed={view === 'freelancer'}
            onClick={() => switchTo('freelancer')}
          >
            Switch to freelancer view
          </button>
          <button
            type="button"
            className="demo-switch-btn"
            aria-pressed={view === 'client'}
            onClick={() => switchTo('client')}
          >
            Switch to client view
          </button>
        </div>
        <button
          type="button"
          className="btn btn-small"
          onClick={() => void onReset()}
          disabled={reset.busy}
        >
          {reset.busy ? 'Resetting…' : 'Reset demo'}
        </button>
        <p className="visually-hidden" aria-live="polite">
          {view === 'client' ? 'Now viewing as the client.' : 'Now viewing as the freelancer.'}
        </p>
        {reset.error && (
          <p className="demo-bar-error" role="alert">
            {reset.error}
          </p>
        )}
      </div>
    </div>
  );
}
