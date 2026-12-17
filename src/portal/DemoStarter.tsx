// "#/demo": signs the visitor in anonymously and gives them their own fresh sample data.
import { useEffect, useRef, useState } from 'react';
import { useSession } from '../firebase/sessionContext';
import { errorText } from './actions';
import { HOME_FOR, navigate } from './router';

export function DemoStarter() {
  const { startDemo } = useSession();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // React may run effects twice in development; seed only once.
    if (started.current) return;
    started.current = true;
    startDemo()
      .then(() => navigate(HOME_FOR.freelancer))
      .catch((err) => setError(errorText(err)));
  }, [startDemo]);

  if (error)
    return (
      <div className="portal-narrow card" role="alert">
        <h1 className="portal-title">The demo could not start</h1>
        <p>{error}</p>
        <p className="muted">
          Locally, start everything with <code>npm run dev</code> (it runs the Firebase emulators
          too), then try again.
        </p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setError(null);
            started.current = false;
            startDemo()
              .then(() => navigate(HOME_FOR.freelancer))
              .catch((err) => setError(errorText(err)));
          }}
        >
          Try again
        </button>
      </div>
    );
  return (
    <p className="portal-loading" role="status">
      Setting up your own demo: a sample client and three jobs…
    </p>
  );
}
