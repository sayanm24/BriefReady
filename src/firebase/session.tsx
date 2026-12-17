// Who is signed in, their saved role, and (in demo mode) which side they are viewing.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInAnonymously, signOut, type User } from 'firebase/auth';
import { doc } from 'firebase/firestore';
import type { Role, UserDoc } from '../../shared/flow/types';
import { callApi } from './api';
import { auth, db } from './client';
import { useLiveDoc } from './live';
import { SessionContext, type Session } from './sessionContext';

const VIEW_KEY = 'briefready.demoView';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [demoView, setDemoViewState] = useState<Role>(
    () => (sessionStorage.getItem(VIEW_KEY) as Role | null) ?? 'freelancer',
  );

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        setAuthReady(true);
      }),
    [],
  );

  const profileRef = user ? doc(db, 'users', user.uid) : null;
  const profile = useLiveDoc<UserDoc>(profileRef, user?.uid ?? 'none');

  const setDemoView = useCallback((view: Role) => {
    sessionStorage.setItem(VIEW_KEY, view);
    setDemoViewState(view);
  }, []);

  const startDemo = useCallback(async () => {
    if (!auth.currentUser || !auth.currentUser.isAnonymous) {
      if (auth.currentUser) await signOut(auth);
      await signInAnonymously(auth);
    }
    await callApi('demo/seed');
    setDemoView('freelancer');
  }, [setDemoView]);

  const resetDemo = useCallback(async () => {
    await callApi('demo/seed');
    setDemoView('freelancer');
  }, [setDemoView]);

  const signOutNow = useCallback(async () => {
    sessionStorage.removeItem(VIEW_KEY);
    await signOut(auth);
  }, []);

  const value = useMemo<Session>(() => {
    const data = profile.data;
    const isDemo = Boolean(data?.isDemo);
    const view = isDemo ? demoView : (data?.role ?? null);
    return {
      user,
      profile: data,
      loading: !authReady || (user !== null && profile.loading),
      isDemo,
      view,
      setDemoView,
      startDemo,
      resetDemo,
      signOutNow,
      actingAs: isDemo && view ? { as: view } : {},
    };
  }, [
    user,
    profile.data,
    profile.loading,
    authReady,
    demoView,
    setDemoView,
    startDemo,
    resetDemo,
    signOutNow,
  ]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
