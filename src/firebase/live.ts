// Small hooks over Firestore live listeners.
import { useEffect, useState } from 'react';
import { onSnapshot, type DocumentReference, type Query } from 'firebase/firestore';

export interface Live<T> {
  data: T;
  loading: boolean;
  error: string | null;
}

const READ_ERROR = 'Could not load this. Check your connection, or sign in again.';
// Rules deny a read of a brief that was deleted (for example by Reset demo) or is not yours.
const GONE_ERROR =
  'This page no longer exists or is not shared with you. It may have been removed by Reset demo.';
const readError = (err: { code?: string }) =>
  err.code === 'permission-denied' || err.code === 'not-found' ? GONE_ERROR : READ_ERROR;

// Every open listener, so sign-out can stop them all before the session ends (no "permission
// denied" flashes on the screen being left).
const active = new Set<() => void>();

function listen(start: () => () => void): () => void {
  const stop = start();
  const once = () => {
    if (active.delete(once)) stop();
  };
  active.add(once);
  return once;
}

/** Stops every live listener (sign-out). Screens that stay mounted start theirs again on change. */
export function stopAllListeners(): void {
  for (const stop of [...active]) stop();
}

/** Live document data (with its id), or null when it does not exist. `key` restarts the listener. */
export function useLiveDoc<T>(
  ref: DocumentReference | null,
  key: string,
): Live<(T & { id: string }) | null> {
  const [state, setState] = useState<Live<(T & { id: string }) | null>>({
    data: null,
    loading: true,
    error: null,
  });
  useEffect(() => {
    if (!ref) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    // A new key is another document: never show the old one while the new one loads.
    setState({ data: null, loading: true, error: null });
    return listen(() =>
      onSnapshot(
        ref,
        (snap) =>
          setState({
            data: snap.exists()
              ? ({ ...(snap.data() as T), id: snap.id } as T & { id: string })
              : null,
            loading: false,
            error: null,
          }),
        (err) => setState({ data: null, loading: false, error: readError(err) }),
      ),
    );
    // The key stands for the ref, which is a new object on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

/** Live query results (each with its id). `key` restarts the listener. */
export function useLiveQuery<T>(query: Query | null, key: string): Live<(T & { id: string })[]> {
  const [state, setState] = useState<Live<(T & { id: string })[]>>({
    data: [],
    loading: true,
    error: null,
  });
  useEffect(() => {
    if (!query) {
      setState({ data: [], loading: false, error: null });
      return;
    }
    // Clear the old rows: a new key means another brief, and its old Q&A must not show.
    setState({ data: [], loading: true, error: null });
    return listen(() =>
      onSnapshot(
        query,
        (snap) =>
          setState({
            data: snap.docs.map((d) => ({ ...(d.data() as T), id: d.id })),
            loading: false,
            error: null,
          }),
        (err) => setState({ data: [], loading: false, error: readError(err) }),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}
