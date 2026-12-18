// Firestore queries for each screen. Every query states the demo owner, so the security rules can
// prove that each result is readable (demo data only for its visitor, real data only for real users).
import { collection, doc, query, where, type Query } from 'firebase/firestore';
import { db } from '../firebase/client';

export interface Who {
  uid: string;
  isDemo: boolean;
}

const demoOwner = (who: Who) => where('demoOwner', '==', who.isDemo ? who.uid : null);

/** The id the client side acts under: demo visitors have a separate demo client. */
export const clientIdFor = (who: Who): string => (who.isDemo ? `${who.uid}_client` : who.uid);

/** Jobs a freelancer can see: open ones, plus (in demo) the ones they took. */
export function freelancerJobsQuery(who: Who): Query {
  return who.isDemo
    ? query(collection(db, 'jobs'), demoOwner(who))
    : query(collection(db, 'jobs'), where('status', '==', 'open'), demoOwner(who));
}

/** Real freelancers also see jobs they took (an accepted job is no longer open). */
export function takenByMeQuery(who: Who): Query | null {
  return who.isDemo
    ? null
    : query(collection(db, 'jobs'), where('takenBy', 'array-contains', who.uid), demoOwner(who));
}

export function clientJobsQuery(who: Who): Query {
  return query(collection(db, 'jobs'), where('clientId', '==', clientIdFor(who)), demoOwner(who));
}

export function myBriefsQuery(who: Who): Query {
  return query(
    collection(db, 'briefs'),
    where('members', 'array-contains', who.uid),
    demoOwner(who),
  );
}

export const jobRef = (id: string) => doc(db, 'jobs', id);
export const userRef = (uid: string) => doc(db, 'users', uid);
export const briefRef = (id: string) => doc(db, 'briefs', id);
export const questionsQuery = (briefId: string) => collection(db, 'briefs', briefId, 'questions');
export const versionsQuery = (briefId: string) => collection(db, 'briefs', briefId, 'versions');
