import { createContext, useContext } from 'react';
import type { User } from 'firebase/auth';
import type { Role, UserDoc } from '../../shared/flow/types';

export interface Session {
  user: User | null;
  profile: UserDoc | null;
  loading: boolean;
  isDemo: boolean;
  /** The side the screens show: the saved role, or the demo toggle. */
  view: Role | null;
  setDemoView: (view: Role) => void;
  startDemo: () => Promise<void>;
  resetDemo: () => Promise<void>;
  signOutNow: () => Promise<void>;
  /** For API calls that act for one side: demo accounts say which side they are acting as. */
  actingAs: { as?: Role };
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession must be used inside SessionProvider');
  return s;
}
