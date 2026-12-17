// Helpers shared by the portal screens: dates, error text and one-at-a-time API actions.
import { useState } from 'react';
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

export function errorText(err: unknown): string {
  if (err instanceof ApiCallError || err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}

/** Runs one API action at a time and keeps its error message for display. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    if (busy) return undefined;
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      setError(errorText(err));
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}
