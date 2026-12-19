import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AnalyzeResult } from '../shared/types';
import { PasteScreen } from './components/PasteScreen';
import {
  ANON_ITEMS,
  CLIENT_ITEMS,
  FREELANCER_ITEMS,
  StepRail,
  type RailItem,
  type RailItemId,
  type StepId,
} from './components/StepRail';
import {
  introSeen,
  markIntroSeen,
  REPLAY_INTRO_EVENT,
  replayIntro,
} from './components/scrollIntro/introSeen';
import { isHomeRoute, useHomeRole } from './home/homeSession';
import { goHome, navigate, useHashPath } from './portal/router';
import { Workspace, type TabId } from './workspace/Workspace';
import './styles/home-portal.css';

const HomePortal = lazy(() => import('./home/HomePortal'));
// Own Firebase listeners for unread counts; loaded only when signed in.
const RailBadges = lazy(() => import('./home/RailBadges'));

type RailBadgeCounts = Partial<Record<RailItemId, number>>;

const STEP_FOR_TAB_ID: Record<TabId, RailItemId> = {
  review: 'review',
  brief: 'edit',
  questions: 'ask',
};
const CLIENT_PATH = {
  post: '/post',
  myJobs: '/my-jobs',
  approvals: '/approvals',
  inbox: '/inbox',
} as const;
const TAB_FOR_STEP: Record<Exclude<StepId, 'paste'>, TabId> = {
  review: 'review',
  edit: 'brief',
  ask: 'questions',
};

// On the paste view `result` keeps the last analysis (if any) so the rail can jump back in.
type AppState =
  | { view: 'paste'; original: string; result: AnalyzeResult | null }
  | { view: 'workspace'; original: string; result: AnalyzeResult };

/** Jumps (no smooth scroll) to the main heading, below the intro or client hero. */
function scrollToMainHeading(): void {
  document
    .getElementById('paste-main-heading')
    ?.scrollIntoView({ block: 'start', behavior: 'instant' });
}

export function App() {
  const [state, setState] = useState<AppState>({ view: 'paste', original: '', result: null });
  const [tab, setTab] = useState<TabId>('review');
  const [isPhone, setIsPhone] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 719.98px)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 719.98px)');
    const on = () => setIsPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  // Sign-out clears the pasted message and its brief from the screen (Medium i53).
  useEffect(() => {
    const clear = () => setState({ view: 'paste', original: '', result: null });
    window.addEventListener('briefready:signed-out', clear);
    return () => window.removeEventListener('briefready:signed-out', clear);
  }, []);

  // First load starts at the top (scroll intro). Coming back from the workspace skips the intro
  // and lands on the main paste screen ("Turn a client message…").
  const prevView = useRef<AppState['view'] | null>(null);
  useEffect(() => {
    const fromWorkspace = prevView.current === 'workspace';
    prevView.current = state.view;
    if (state.view !== 'paste' || !fromWorkspace) {
      window.scrollTo({ top: 0 });
      return;
    }
    const toMain = () =>
      document
        .getElementById('paste-main-heading')
        ?.scrollIntoView({ block: 'start', behavior: 'instant' });
    toMain();
    // Run again next frame, and once more after popstate settles, in case the browser restores the
    // old scroll position (which would replay the intro) after Back or Start over.
    const raf = requestAnimationFrame(toMain);
    const late = window.setTimeout(toMain, 150);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(late);
    };
  }, [state.view]);

  const pushed = useRef(false);

  // After a reload the old workspace entry is still in history; clear it so Back works first time.
  useEffect(() => {
    if ((history.state as { view?: string } | null)?.view === 'workspace') {
      history.replaceState(null, '');
    }
  }, []);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if ((e.state as { view?: string } | null)?.view === 'workspace') return;
      pushed.current = false;
      setState((s) =>
        s.view === 'workspace' ? { view: 'paste', original: s.original, result: s.result } : s,
      );
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const enterWorkspace = useCallback((original: string, result: AnalyzeResult, nextTab: TabId) => {
    if (!pushed.current) {
      history.pushState({ view: 'workspace' }, '');
      pushed.current = true;
    }
    setTab(nextTab);
    setState({ view: 'workspace', original, result });
  }, []);

  const handleReady = useCallback(
    (original: string, result: AnalyzeResult, recheck?: Promise<AnalyzeResult>) => {
      enterWorkspace(original, result, 'review');
      // The AI recheck replaces the draft in place; if it fails, the draft simply stays.
      recheck
        ?.then((rechecked) =>
          setState((s) => (s.original === original && s.result ? { ...s, result: rechecked } : s)),
        )
        .catch(() => {});
    },
    [enterWorkspace],
  );

  const handleStartOver = useCallback(() => {
    if (pushed.current) {
      // popstate handler returns to the paste view; clear the text afterwards
      history.back();
      setState({ view: 'paste', original: '', result: null });
      return;
    }
    setState({ view: 'paste', original: '', result: null });
  }, []);

  // Back to the paste screen, keeping the text (same as the browser Back button).
  const handleBackToPaste = useCallback(() => {
    if (pushed.current) {
      history.back();
      return;
    }
    setState((s) => ({ view: 'paste', original: s.original, result: s.result }));
  }, []);

  const handleStep = (step: StepId) => {
    if (step === 'paste') {
      if (state.view === 'workspace') handleBackToPaste();
      return;
    }
    const nextTab = TAB_FOR_STEP[step];
    if (state.view === 'workspace') setTab(nextTab);
    else if (state.result) enterWorkspace(state.original, state.result, nextTab);
  };

  // Home replays the scroll intro from the top (signed out, freelancer and client); the intro's own
  // end (or Skip) then lands on the main screen. Each click bumps the key, so the intro restarts.
  const homePending = useRef(false);
  const [homeIntro, setHomeIntro] = useState(0);
  const handleHome = () => {
    homePending.current = true;
    window.setTimeout(() => (homePending.current = false), 600);
    setHomeIntro((n) => n + 1);
    if (state.view === 'workspace') {
      handleBackToPaste(); // the view change then runs the layout effect below
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  // Signed-in home: a flag set by the session decides the rail and which screens show here.
  const role = useHomeRole();
  const path = useHashPath();
  const onHomeRoute = isHomeRoute(path);
  const clientPath = onHomeRoute ? path : '/my-jobs';
  const showJobs = role === 'freelancer' && onHomeRoute;

  // The scroll intro plays once per browser and never for a signed-in account. The footer's
  // "Replay intro" brings it back for a signed-out visitor.
  const [introOn, setIntroOn] = useState(() => !introSeen());
  // A Home replay lasts while the visitor stays on the home page; any other route ends it.
  const homeIntroOn = homeIntro > 0 && path === '';
  useEffect(() => {
    if (path !== '') setHomeIntro(0);
  }, [path]);
  const showIntro = (introOn && role === null) || homeIntroOn;
  useEffect(() => {
    if (showIntro) markIntroSeen();
  }, [showIntro]);
  useEffect(() => {
    const onReplay = () => {
      setIntroOn(true);
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener(REPLAY_INTRO_EVENT, onReplay);
    return () => window.removeEventListener(REPLAY_INTRO_EVENT, onReplay);
  }, []);
  // The client hero ("Hire with a brief you both agree on") sits above My jobs.
  const showClientIntro = !path || path === '/my-jobs';

  // After Home: once the route or view change has rendered, start at the top of the intro before
  // paint, then once more next frame in case the browser restored a position.
  useLayoutEffect(() => {
    if (!homePending.current) return;
    const toTop = () => window.scrollTo({ top: 0, behavior: 'instant' });
    toTop();
    const raf = requestAnimationFrame(() => {
      toTop();
      homePending.current = false;
    });
    return () => cancelAnimationFrame(raf);
  }, [path, state.view, role, homeIntro]);

  // A client who navigates inside the workspace skips the intro and lands on its heading.
  useLayoutEffect(() => {
    if (role !== 'client' || !path) return;
    const toMain = () =>
      document
        .getElementById('paste-main-heading')
        ?.scrollIntoView({ block: 'start', behavior: 'instant' });
    toMain();
    // Keyboard and screen reader users start at the workspace after a route change.
    document.getElementById('paste-main-heading')?.focus({ preventScroll: true });
    const raf = requestAnimationFrame(toMain);
    const late = window.setTimeout(toMain, 250);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(late);
    };
  }, [role, path]);

  // Unread counts (RailBadges) and Sign out, both only while signed in.
  const [badges, setBadges] = useState<RailBadgeCounts>({});
  const [signingOut, setSigningOut] = useState(false);
  const handleSignOut = useCallback(async () => {
    setSigningOut(true);
    try {
      const { signOutFromHome } = await import('./firebase/session');
      await signOutFromHome();
    } finally {
      setSigningOut(false);
    }
  }, []);

  let items: RailItem[] = ANON_ITEMS;
  let current: RailItemId = state.view === 'paste' ? 'paste' : STEP_FOR_TAB_ID[tab];
  if (role === 'freelancer') {
    items = FREELANCER_ITEMS;
    // On a phone, Review, Edit and Ask are greyed out until a brief is analysed: hide them then.
    if (state.view === 'paste' && isPhone)
      items = items.filter((s) => s.id !== 'review' && s.id !== 'edit' && s.id !== 'ask');
    if (showJobs)
      current = path.startsWith('/briefs')
        ? 'myJobs'
        : path === '/inbox'
          ? 'inbox'
          : path === '/profile'
            ? 'profile'
            : 'jobs';
  } else if (role === 'client') {
    items = CLIENT_ITEMS;
    // An empty path shows My jobs, so the rail marks My jobs too.
    current =
      path === '/post'
        ? 'post'
        : path === '/approvals'
          ? 'approvals'
          : path === '/profile'
            ? 'profile'
            : path === '/inbox' || path.startsWith('/briefs')
              ? 'inbox'
              : 'myJobs';
  }

  const isEnabled = (id: RailItemId) =>
    role === 'client' ||
    id === 'home' ||
    id === 'paste' ||
    id === 'jobs' ||
    id === 'myJobs' ||
    id === 'inbox' ||
    id === 'profile' ||
    state.result !== null;

  // Where each signed-in rail item leads. On a page below it (a brief, its final page) the item is
  // marked active but must still lead back to its list.
  const railPath = (id: RailItemId): string | null => {
    if (id === 'profile') return '/profile';
    if (role === 'client') return CLIENT_PATH[id as keyof typeof CLIENT_PATH] ?? null;
    if (role === 'freelancer')
      return id === 'jobs'
        ? '/jobs'
        : id === 'myJobs'
          ? '/briefs'
          : id === 'inbox'
            ? '/inbox'
            : null;
    return null;
  };
  const canReselect = (id: RailItemId) => {
    const to = railPath(id);
    return to !== null && path !== to;
  };

  const handleSelect = (id: RailItemId) => {
    if (role === 'client') {
      if (id === 'home') {
        if (path) goHome();
        handleHome();
      } else if (id === 'myJobs' && path === '/my-jobs')
        document
          .getElementById('paste-main-heading')
          ?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      else if (id === 'profile') navigate('/profile');
      else navigate(CLIENT_PATH[id as keyof typeof CLIENT_PATH]);
      return;
    }
    if (id === 'profile') {
      navigate('/profile');
      return;
    }
    if (id === 'jobs' || id === 'inbox' || id === 'myJobs') {
      navigate(id === 'jobs' ? '/jobs' : id === 'myJobs' ? '/briefs' : '/inbox');
      return;
    }
    const wasInPortal = path !== '';
    if (wasInPortal) goHome();
    if (id === 'home') handleHome();
    else {
      handleStep(id as StepId);
      if (wasInPortal && id === 'paste') {
        window.setTimeout(
          () =>
            document
              .getElementById('paste-main-heading')
              ?.scrollIntoView({ block: 'start', behavior: 'instant' }),
          50,
        );
      }
    }
  };

  const rail = (
    <>
      <StepRail
        items={items}
        current={current}
        isEnabled={isEnabled}
        onSelect={handleSelect}
        canReselect={canReselect}
        badges={role ? badges : undefined}
        account={
          role ? { role, busy: signingOut, onSignOut: () => void handleSignOut() } : undefined
        }
      />
      {role && (
        <Suspense fallback={null}>
          <RailBadges key={role} role={role} onCounts={setBadges} />
        </Suspense>
      )}
    </>
  );

  if (role === 'client') {
    return (
      <>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {rail}
        <div className="rail-shell">
          <PasteScreen
            mode="client"
            onReady={handleReady}
            onPost={() => navigate('/post')}
            showIntro={homeIntroOn}
            introKey={homeIntro}
            showHero={showClientIntro}
            main={
              <Suspense fallback={<p className="home-portal-loading">Loading…</p>}>
                <HomePortal path={clientPath} role="client" />
              </Suspense>
            }
          />
        </div>
      </>
    );
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      {rail}
      <div className="rail-shell">
        {showJobs ? (
          <main
            id="main"
            tabIndex={-1}
            className={
              /^\/briefs\/[^/]+\/review$/.test(path)
                ? 'container-wide home-portal'
                : 'container home-portal'
            }
          >
            <Suspense fallback={<p className="home-portal-loading">Loading…</p>}>
              <HomePortal path={path} role="freelancer" />
            </Suspense>
          </main>
        ) : state.view === 'workspace' ? (
          <div id="main" tabIndex={-1}>
            <Workspace
              original={state.original}
              result={state.result}
              onStartOver={handleStartOver}
              tab={tab}
              onTabChange={setTab}
            />
          </div>
        ) : (
          <PasteScreen
            initialText={state.original}
            onReady={handleReady}
            showIntro={showIntro}
            introKey={homeIntro}
          />
        )}
        {role === null && state.view === 'paste' && (
          <footer className="site-footer container">
            <p>
              BriefReady turns a client message into a clear brief.{' '}
              <button type="button" className="text-link" onClick={replayIntro}>
                Replay intro
              </button>
            </p>
          </footer>
        )}
      </div>
    </>
  );
}
