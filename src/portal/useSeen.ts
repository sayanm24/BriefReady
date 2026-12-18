// "New" markers: remember when the user last looked (before this visit), then mark now as seen.
import { useEffect, useState } from 'react';
import { callApi } from '../firebase/api';
import { useSession } from '../firebase/sessionContext';

/** Returns the seen time captured when the screen opened; tells the server the user has looked. */
export function useSeenOnMount(what: 'jobs' | 'inbox'): number | undefined {
  const { profile, user, isDemo } = useSession();
  const [before] = useState(() => profile?.seen?.[what]);
  const uid = user?.uid;
  const anonymous = user?.isAnonymous ?? true;
  useEffect(() => {
    // Demo and anonymous sessions keep no seen time (the server refuses or ignores it).
    if (!uid || anonymous || isDemo) return;
    // Best effort: a failed write only means the "New" markers show once more.
    callApi('users/seen', { what }).catch(() => undefined);
  }, [uid, anonymous, isDemo, what]);
  return before;
}
