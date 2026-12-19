// Who is signed in, their saved role, and (in demo mode) which side they are viewing.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { clearSession } from '../state/persistence';
import { onAuthStateChanged, signInAnonymously, signOut, type User } from 'firebase/auth';
import { doc } from 'firebase/firestore';
import type { Role, UserDoc } from '../../shared/flow/types';
import { holdHomeRole, setHomeRole } from '../home/homeSession';
import { currentPath, goHome } from '../portal/router';
import { callApi } from './api';
import { auth, db } from './client';
import { stopAllListeners, useLiveDoc } from './live';
import { SessionContext, type Session } from './sessionContext';

const VIEW_KEY = 'briefready.demoView';

/**
 * Signs out in one go, from any page: stops the live listeners, waits for Firebase to end the
 * session, then forgets the home role and goes to the home page. Until it is done no screen can
 * set the role back (that race made sign-out from a brief page need a second click).
 */
export async function signOutFromHome(): Promise<void> {
  holdHomeRole(true);
  try {
    sessionStorage.removeItem(VIEW_KEY);
    stopAllListeners();
    await signOut(auth);
    // Medium i53: the last pasted client message and brief must not stay for the next person.
    clearSession();
    window.dispatchEvent(new CustomEvent('briefready:signed-out'));
    setHomeRole(null);
    // Leave any signed-in screen path, so the signed-out home shows instead of the portal sign-in.
    if (currentPath()) goHome({ replace: true });
  } finally {
    holdHomeRole(false);
  }
}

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

  const signOutNow = useCallback(() => signOutFromHome(), []);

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

  // The home page shows signed-in screens only for a real account with a role.
  // A real account without a role yet is left alone: RoleChoice sets the flag itself.
  useEffect(() => {
    if (value.loading) return;
    const u = value.user;
    if (!u || u.isAnonymous || value.isDemo) setHomeRole(null);
    else if (value.profile?.role) setHomeRole(value.profile.role);
  }, [value.loading, value.user, value.isDemo, value.profile?.role]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
