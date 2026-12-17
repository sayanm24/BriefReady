import { lazy, Suspense } from 'react';
import { App } from './App';
import { Splash } from './components/Splash';
import { useHashPath } from './portal/router';

// The signed-in screens load on first use, so the paste-a-request home page stays light.
const PortalApp = lazy(() => import('./portal/PortalApp').then((m) => ({ default: m.PortalApp })));

// "#/…" routes are the signed-in screens; everything else is the home page with "Paste a request".
export function Root() {
  const path = useHashPath();
  return path ? (
    <Suspense fallback={<p className="portal-loading container">Loading…</p>}>
      <PortalApp />
    </Suspense>
  ) : (
    <>
      <App />
      <Splash />
    </>
  );
}
