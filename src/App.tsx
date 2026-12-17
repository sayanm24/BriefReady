import { useCallback, useEffect, useRef, useState } from 'react';
import type { AnalyzeResult } from '../shared/types';
import { PasteScreen } from './components/PasteScreen';
import { StepRail, type StepId } from './components/StepRail';
import { Workspace, type TabId } from './workspace/Workspace';

const STEP_FOR_TAB: Record<TabId, StepId> = { review: 'review', brief: 'edit', questions: 'ask' };
const TAB_FOR_STEP: Record<Exclude<StepId, 'paste'>, TabId> = {
  review: 'review',
  edit: 'brief',
  ask: 'questions',
};

// On the paste view `result` keeps the last analysis (if any) so the rail can jump back in.
type AppState =
  | { view: 'paste'; original: string; result: AnalyzeResult | null }
  | { view: 'workspace'; original: string; result: AnalyzeResult };

export function App() {
  const [state, setState] = useState<AppState>({ view: 'paste', original: '', result: null });
  const [tab, setTab] = useState<TabId>('review');

  // First load starts at the top (scroll intro). Coming back from the workspace skips the intro
  // and lands on the main paste screen ("Turn a client message…").
  const prevView = useRef<AppState['view'] | null>(null);
  const homeRequested = useRef(false);
  useEffect(() => {
    const fromWorkspace = prevView.current === 'workspace';
    prevView.current = state.view;
    const toHome = homeRequested.current;
    homeRequested.current = false;
    if (state.view !== 'paste' || !fromWorkspace || toHome) {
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

  const handleHome = () => {
    if (state.view === 'workspace') {
      homeRequested.current = true;
      handleBackToPaste(); // the view-change effect then scrolls to the top (the scroll animation)
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const current: StepId = state.view === 'paste' ? 'paste' : STEP_FOR_TAB[tab];

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <StepRail
        current={current}
        isEnabled={(id) => id === 'paste' || state.result !== null}
        onSelect={handleStep}
        onHome={handleHome}
      />
      <div className="rail-shell">
        {state.view === 'workspace' ? (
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
          <PasteScreen initialText={state.original} onReady={handleReady} />
        )}
      </div>
    </>
  );
}
