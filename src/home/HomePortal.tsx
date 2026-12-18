// Portal screens shown inside the home page for a signed-in account. Loaded lazily, with firebase.
import { useEffect } from 'react';
import type { Role } from '../../shared/flow/types';
import { SessionProvider } from '../firebase/session';
import { useSession } from '../firebase/sessionContext';
import { HOME_FOR, navigate } from '../portal/router';
import { screenFor } from '../portal/screens';
import { VerifyEmailBanner } from '../portal/VerifyEmailBanner';
import '../styles/portal.css';

export default function HomePortal({ path, role }: { path: string; role: Role }) {
  return (
    <SessionProvider>
      <HomeScreen path={path} role={role} />
    </SessionProvider>
  );
}

function HomeScreen({ path, role }: { path: string; role: Role }) {
  const session = useSession();
  const view = session.view ?? role;
  const screen = screenFor(path, view);
  const ready = !session.loading && session.user && !session.isDemo;

  // A path for the other side goes to this side's main screen.
  useEffect(() => {
    if (ready && !screen) navigate(HOME_FOR[view], { replace: true });
  }, [ready, screen, view]);

  // No user or a demo account: SessionProvider clears the role flag and home goes anonymous.
  if (!ready || !screen) return <p className="portal-loading">Loading…</p>;
  return (
    <>
      <VerifyEmailBanner />
      {screen}
    </>
  );
}
