// Small hooks over Firestore live listeners.
import { useEffect, useState } from 'react';
import { onSnapshot, type DocumentReference, type Query } from 'firebase/firestore';

export interface Live<T> {
  data: T;
  loading: boolean;
  error: string | null;
}

const READ_ERROR = 'Could not load this. Check that you are signed in, then reload the page.';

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
    setState((s) => ({ ...s, loading: true }));
    return onSnapshot(
      ref,
      (snap) =>
        setState({
          data: snap.exists()
            ? ({ ...(snap.data() as T), id: snap.id } as T & { id: string })
            : null,
          loading: false,
          error: null,
        }),
      () => setState({ data: null, loading: false, error: READ_ERROR }),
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
    setState((s) => ({ ...s, loading: true }));
    return onSnapshot(
      query,
      (snap) =>
        setState({
          data: snap.docs.map((d) => ({ ...(d.data() as T), id: d.id })),
          loading: false,
          error: null,
        }),
      () => setState({ data: [], loading: false, error: READ_ERROR }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}
