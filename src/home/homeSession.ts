// Remembers on the home page that a real (non-demo) account is signed in, and which side it is.
// No firebase imports here: the anonymous home page must stay light.
import { useSyncExternalStore } from 'react';
import type { Role } from '../../shared/flow/types';

export const HOME_ROLE_KEY = 'briefready.homeRole';
export const HOME_ROLE_EVENT = 'briefready:homerole';

export function getHomeRole(): Role | null {
  try {
    const value = window.localStorage.getItem(HOME_ROLE_KEY);
    return value === 'freelancer' || value === 'client' ? value : null;
  } catch {
    return null;
  }
}

// While signing out, a screen that has not unmounted yet must not set the role back.
let signingOut = false;

/** Blocks setHomeRole(role) during sign-out; setHomeRole(null) still works. */
export function holdHomeRole(on: boolean): void {
  signingOut = on;
}

export function setHomeRole(role: Role | null): void {
  if (role && signingOut) return;
  if (getHomeRole() === role) return;
  try {
    if (role) window.localStorage.setItem(HOME_ROLE_KEY, role);
    else window.localStorage.removeItem(HOME_ROLE_KEY);
  } catch {
    // Storage blocked (private mode): the home page just stays anonymous.
  }
  window.dispatchEvent(new Event(HOME_ROLE_EVENT));
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === HOME_ROLE_KEY) onChange();
  };
  window.addEventListener(HOME_ROLE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(HOME_ROLE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function useHomeRole(): Role | null {
  return useSyncExternalStore(subscribe, getHomeRole, () => null);
}

/** Portal paths that a signed-in account sees inside the home page. */
export function isHomeRoute(path: string): boolean {
  const first = path.split('/')[1] ?? '';
  if (!path.startsWith('/')) return false;
  return ['jobs', 'post', 'my-jobs', 'briefs', 'inbox', 'approvals', 'profile'].includes(first);
}
