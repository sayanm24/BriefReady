import { lazy, Suspense } from 'react';
import { App } from './App';
import { CookieBanner } from './components/CookieBanner';
import { Splash } from './components/Splash';
import { isHomeRoute, useHomeRole } from './home/homeSession';
import { useHashPath } from './portal/router';

// The signed-in screens load on first use, so the paste-a-request home page stays light.
const PortalApp = lazy(() => import('./portal/PortalApp').then((m) => ({ default: m.PortalApp })));

// "#/…" routes are the signed-in screens; everything else is the home page with "Paste a request".
// A signed-in account (role flag set) sees its job/brief screens inside the home page instead.
export function Root() {
  const path = useHashPath();
  const homeRole = useHomeRole();
  const inPortal = path !== '' && !(homeRole && isHomeRoute(path));
  // Same tree for '' and home routes, so App and the Splash do not remount when the hash changes.
  return (
    <>
      {inPortal ? (
        <Suspense fallback={<p className="portal-loading container">Loading…</p>}>
          <PortalApp />
        </Suspense>
      ) : (
        <>
          <App />
          <Splash />
        </>
      )}
      <CookieBanner />
    </>
  );
}
