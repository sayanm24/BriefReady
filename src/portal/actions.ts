// Helpers shared by the portal screens: dates, error text and one-at-a-time API actions.
import { useRef, useState } from 'react';
import { ApiCallError } from '../firebase/api';

export const formatDate = (ms: number): string =>
  new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDateTime = (ms: number): string =>
  new Date(ms).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

/** A message a person can act on: the server's own words, or a plain one for anything raw. */
export function errorText(err: unknown): string {
  if (err instanceof ApiCallError) {
    if (err.status >= 500)
      return 'The server had a problem saving this. Please try again in a moment.';
    return err.message;
  }
  const raw = err instanceof Error ? err.message : '';
  if (/permission|insufficient|unauthori[sz]ed|unauthenticated/i.test(raw))
    return 'You do not have access to this any more. Sign in again and try once more.';
  if (/network|failed to fetch|offline|unavailable|timeout/i.test(raw))
    return 'Could not reach the server. Check your connection and try again.';
  return 'Something went wrong. Please try again.';
}

/** Runs one API action at a time and keeps its error message for display. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false); // sync guard: a double click fires before state updates
  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      setError(errorText(err));
      return undefined;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}
