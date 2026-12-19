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
    const onChange = () => {
      const next = currentPath();
      // Each new page starts at the top (after sign-out the old scroll position was kept).
      setPath((prev) => {
        if (prev !== next) window.scrollTo(0, 0);
        return next;
      });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return path;
}

/** `replace` swaps the current history entry, for redirects the Back button should skip. */
export function navigate(path: string, options: { replace?: boolean } = {}): void {
  if (options.replace) window.location.replace(`#${path}`);
  else window.location.hash = path;
}

/** Leaves the signed-in screens for the home page. */
export function goHome(options: { replace?: boolean } = {}): void {
  const url = window.location.pathname + window.location.search;
  if (options.replace) history.replaceState(null, '', url);
  else history.pushState(null, '', url);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
