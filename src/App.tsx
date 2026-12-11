import { useCallback, useEffect, useRef, useState } from 'react';
import type { AnalyzeResult } from '../shared/types';
import { Header, type StepId } from './components/Header';
import { PasteScreen } from './components/PasteScreen';
import { Workspace, type TabId } from './workspace/Workspace';

const STEP_FOR_TAB: Record<TabId, StepId> = { review: 'review', brief: 'edit', questions: 'ask' };

type AppState =
  | { view: 'paste'; original: string; result: null }
  | { view: 'workspace'; original: string; result: AnalyzeResult };

export function App() {
  const [state, setState] = useState<AppState>({ view: 'paste', original: '', result: null });
  const [tab, setTab] = useState<TabId>('review');

  useEffect(() => {
    window.scrollTo({ top: 0 });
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
        s.view === 'workspace' ? { view: 'paste', original: s.original, result: null } : s,
      );
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const handleReady = useCallback((original: string, result: AnalyzeResult) => {
    if (!pushed.current) {
      history.pushState({ view: 'workspace' }, '');
      pushed.current = true;
    }
    setTab('review');
    setState({ view: 'workspace', original, result });
  }, []);

  const handleStartOver = useCallback(() => {
    if (pushed.current) {
      // popstate handler returns to the paste view; clear the text afterwards
      history.back();
      setState({ view: 'paste', original: '', result: null });
      return;
    }
    setState({ view: 'paste', original: '', result: null });
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header
        current={state.view === 'paste' ? 'paste' : STEP_FOR_TAB[tab]}
        onHome={state.view === 'workspace' ? handleStartOver : undefined}
      />
      {state.view === 'workspace' ? (
        <div id="main" tabIndex={-1}>
          <Workspace
            original={state.original}
            result={state.result}
            onStartOver={handleStartOver}
            onTabChange={setTab}
          />
        </div>
      ) : (
        <PasteScreen initialText={state.original} onReady={handleReady} />
      )}
    </>
  );
}
