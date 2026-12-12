import { useCallback, useEffect, useMemo, useReducer } from 'react';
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
    return { current: saved.edits, previous: null };
  }
  const fresh: WorkspaceState = {
    brief: buildBrief(args.result, args.original),
    checklist: buildChecklist(args.result),
    questions: buildQuestions(args.result, args.original),
  };
  return { current: fresh, previous: null };
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
    return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function useWorkspace(original: string, result: AnalyzeResult) {
  const [state, dispatch] = useReducer(workspaceReducer, { original, result }, initialState);

  // Persist the edits together with the session so a reload resumes where the user left off.
  useEffect(() => {
    saveSession({ original, result, edits: state.current });
  }, [original, result, state]);

  const send = useCallback((action: WorkspaceAction) => dispatch(action), []);

  return useMemo(
    () => ({ state: state.current, canUndo: state.previous !== null, dispatch: send }),
    [state, send],
  );
}
