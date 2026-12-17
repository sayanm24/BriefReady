// Hash routes for the signed-in screens (#/jobs, #/briefs/…). The home page keeps its own flow.
import { useEffect, useState } from 'react';
import type { Role } from '../../shared/flow/types';

export const HOME_FOR: Record<Role, string> = { freelancer: '/jobs', client: '/my-jobs' };

export function currentPath(): string {
  return window.location.hash.startsWith('#/') ? window.location.hash.slice(1) : '';
}

export function useHashPath(): string {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const onChange = () => setPath(currentPath());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return path;
}

export function navigate(path: string): void {
  window.location.hash = path;
}

/** Leaves the signed-in screens for the home page. */
export function goHome(): void {
  history.pushState(null, '', window.location.pathname);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
