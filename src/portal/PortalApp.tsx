// The signed-in part of the site: job board, briefs, answers, approvals. Reached with #/ routes.
import { useEffect, useRef, type ReactNode } from 'react';
import type { Role } from '../../shared/flow/types';
import { Logo } from '../components/Logo';
import { useSession } from '../firebase/sessionContext';
import { AnswerScreen } from './client/AnswerScreen';
import { MyJobs } from './client/MyJobs';
import { PostJob } from './client/PostJob';
import { BriefList } from './brief/BriefList';
import { BriefPage } from './brief/BriefPage';
import { FinalBriefPage } from './brief/FinalBriefPage';
import { DemoBar } from './DemoBar';
import { DemoStarter } from './DemoStarter';
import { SessionProvider } from '../firebase/session';
import { JobDetail } from './freelancer/JobDetail';
import { JobList } from './freelancer/JobList';
import { ReviewJob } from './freelancer/ReviewJob';
import { RoleChoice } from './RoleChoice';
import { goHome, HOME_FOR, navigate, useHashPath } from './router';
import { SignIn } from './SignIn';
import '../styles/portal.css';

const NAV: Record<Role, { path: string; label: string }[]> = {
  freelancer: [
    { path: '/jobs', label: 'Find jobs' },
    { path: '/briefs', label: 'My briefs' },
  ],
  client: [
    { path: '/post', label: 'Post a job' },
    { path: '/my-jobs', label: 'My jobs' },
    { path: '/briefs', label: 'Inbox' },
  ],
};

function screenFor(path: string, view: Role): ReactNode {
  const [, first, id, sub] = path.split('/');
  if (first === 'jobs' && id && view === 'freelancer') return <JobDetail jobId={id} />;
  if (first === 'jobs' && view === 'freelancer') return <JobList />;
  if (first === 'post' && view === 'client') return <PostJob />;
  if (first === 'my-jobs' && view === 'client') return <MyJobs />;
  if (first === 'briefs' && id && sub === 'review' && view === 'freelancer')
    return <ReviewJob briefId={id} />;
  if (first === 'briefs' && id && sub === 'answer' && view === 'client')
    return <AnswerScreen briefId={id} />;
  if (first === 'briefs' && id && sub === 'final') return <FinalBriefPage briefId={id} />;
  if (first === 'briefs' && id) return <BriefPage briefId={id} />;
  if (first === 'briefs') return <BriefList />;
  return null;
}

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

  // A path that does not fit the current side goes to that side's home screen.
  const screen = view ? screenFor(path, view) : null;
  useEffect(() => {
    if (view && !screen && !startingDemo) navigate(HOME_FOR[view]);
  }, [view, screen, startingDemo]);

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
  else if (!session.profile?.role && !session.isDemo) body = <RoleChoice />;
  else body = screen ?? <p className="portal-loading">Loading…</p>;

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
          <button type="button" className="portal-brand" onClick={goHome}>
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
            <button
              type="button"
              className="btn btn-small portal-signout"
              onClick={() => void session.signOutNow()}
            >
              Sign out
            </button>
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
