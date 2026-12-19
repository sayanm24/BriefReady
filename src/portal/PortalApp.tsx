// The signed-in part of the site: job board, briefs, answers, approvals. Reached with #/ routes.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { Role } from '../../shared/flow/types';
import { isHomeRoute, setHomeRole } from '../home/homeSession';
import { Logo } from '../components/Logo';
import { useSession } from '../firebase/sessionContext';
import { DemoBar } from './DemoBar';
import { DemoStarter } from './DemoStarter';
import { SessionProvider } from '../firebase/session';
import { RoleChoice } from './RoleChoice';
import { screenFor } from './screens';
import { goHome, HOME_FOR, navigate, useHashPath } from './router';
import { SignIn } from './SignIn';
import { VerifyEmailGate } from './VerifyEmailGate';
import '../styles/portal.css';

const NAV: Record<Role, { path: string; label: string }[]> = {
  freelancer: [
    { path: '/jobs', label: 'Find jobs' },
    { path: '/briefs', label: 'My jobs' },
  ],
  client: [
    { path: '/post', label: 'Post a job' },
    { path: '/my-jobs', label: 'My jobs' },
    { path: '/briefs', label: 'Inbox' },
  ],
};

export function PortalApp() {
  return (
    <SessionProvider>
      <Portal />
    </SessionProvider>
  );
}

function Portal() {
  const path = useHashPath();
  const session = useSession();
  const mainRef = useRef<HTMLElement>(null);
  const { user, view, loading } = session;
  const startingDemo = path === '/demo';
  const [confirmOpen, setConfirmOpen] = useState(false);
  const signOutBtn = useRef<HTMLButtonElement>(null);

  // A path that does not fit the current side goes to that side's home screen.
  // Real accounts (after sign-in or role choice) go to the home page, which shows their screens.
  const isDemo = session.isDemo;
  const screen = view ? screenFor(path, view) : null;
  useEffect(() => {
    if (!view || startingDemo) return;
    // A direct link opened while signed out: after sign-in, stay on that page, now inside the
    // signed-in home (same hash, so a refresh or Back keeps working).
    if (screen) {
      if (!isDemo && session.profile?.role && isHomeRoute(path)) setHomeRole(view);
      return;
    }
    if (isDemo) navigate(HOME_FOR[view], { replace: true });
    else {
      setHomeRole(view);
      goHome({ replace: true });
    }
  }, [view, screen, startingDemo, isDemo, path, session.profile?.role]);

  // Move focus to the new screen so keyboard and screen reader users start at its top.
  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [path]);

  let body: ReactNode;
  if (startingDemo) body = <DemoStarter />;
  else if (loading) body = <p className="portal-loading">Loading…</p>;
  else if (!user) body = <SignIn />;
  else if (user.isAnonymous && !session.profile)
    body = <p className="portal-loading">Setting up the demo…</p>;
  else if (!session.profile?.role && !session.isDemo)
    body = (
      <VerifyEmailGate>
        <RoleChoice />
      </VerifyEmailGate>
    );
  else
    body = (
      <VerifyEmailGate>{screen ?? <p className="portal-loading">Loading…</p>}</VerifyEmailGate>
    );

  return (
    <div className="portal">
      <a
        className="skip-link"
        href="#portal-main"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.focus();
        }}
      >
        Skip to content
      </a>
      <header className="portal-header">
        <div className="portal-header-inner">
          <button type="button" className="portal-brand" onClick={() => goHome()}>
            <Logo size={30} />
            <span>BriefReady</span>
            <span className="visually-hidden">(home page)</span>
          </button>
          {view && (
            <nav className="portal-nav" aria-label="Main">
              {NAV[view].map((item) => (
                <a
                  key={item.path}
                  href={`#${item.path}`}
                  className="portal-nav-link"
                  aria-current={path.startsWith(item.path) ? 'page' : undefined}
                >
                  {item.label}
                </a>
              ))}
            </nav>
          )}
          {user && (
            <>
              <button
                ref={signOutBtn}
                type="button"
                className="btn btn-small portal-signout"
                aria-haspopup="dialog"
                onClick={() => setConfirmOpen(true)}
              >
                Sign out
              </button>
              <ConfirmDialog
                open={confirmOpen}
                title="Sign out?"
                message="Do you want to sign out of BriefReady?"
                confirmLabel="Yes, I want to sign out"
                cancelLabel="No"
                onConfirm={() => {
                  setConfirmOpen(false);
                  void session.signOutNow();
                }}
                onCancel={() => {
                  setConfirmOpen(false);
                  window.setTimeout(() => signOutBtn.current?.focus(), 0);
                }}
              />
            </>
          )}
        </div>
        {session.isDemo && <DemoBar />}
      </header>
      <main id="portal-main" ref={mainRef} tabIndex={-1} className="portal-main container-wide">
        {body}
      </main>
    </div>
  );
}
