import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import type { AnalyzeResult } from '../../shared/types';
import type { WorkspaceState } from '../../shared/briefModel';
import { buildBrief } from '../../shared/build/buildBrief';
import { buildChecklist } from '../../shared/build/buildChecklist';
import { buildQuestions } from '../../shared/build/buildQuestions';
import { loadLastSession, saveSession } from './persistence';
import { workspaceReducer, type ReducerState, type WorkspaceAction } from './workspaceReducer';

function sameResult(a: AnalyzeResult, b: AnalyzeResult): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function initialState(args: { original: string; result: AnalyzeResult }): ReducerState {
  const saved = loadLastSession();
  if (
    saved &&
    saved.edits &&
    saved.original === args.original &&
    sameResult(saved.result, args.result)
  ) {
    return { current: saved.edits, history: [] };
  }
  const fresh: WorkspaceState = {
    brief: buildBrief(args.result, args.original),
    checklist: buildChecklist(args.result),
    questions: buildQuestions(args.result, args.original),
  };
  return { current: fresh, history: [] };
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
    return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function useWorkspace(original: string, result: AnalyzeResult, persist = true) {
  const [state, dispatch] = useReducer(workspaceReducer, { original, result }, initialState);

  // Persist the edits together with the session so a reload resumes where the user left off.
  useEffect(() => {
    if (persist) saveSession({ original, result, edits: state.current });
  }, [original, result, state, persist]);

  // A newer result for the same text (the AI recheck) rebuilds the brief, unless the user already edited it.
  const firstResult = useRef(result);
  useEffect(() => {
    if (result === firstResult.current) return;
    firstResult.current = result;
    if (state.history.length === 0)
      dispatch({ type: 'reset', state: initialState({ original, result }).current });
    // Only a new result should trigger this, not every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  const send = useCallback((action: WorkspaceAction) => dispatch(action), []);

  return useMemo(
    () => ({ state: state.current, canUndo: state.history.length > 0, dispatch: send }),
    [state, send],
  );
}
