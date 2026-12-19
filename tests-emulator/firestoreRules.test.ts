// Security rules against the Firestore emulator, including attack cases.
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;

const brief = (extra: Record<string, unknown> = {}) => ({
  jobId: 'job-taken',
  title: 'Bakery website',
  freelancerId: 'freelancer-a',
  clientId: 'client-a',
  members: ['freelancer-a', 'client-a'],
  status: 'answering',
  approvals: { freelancer: null, client: null },
  demoOwner: null,
  ...extra,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-briefready',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/freelancer-a'), { role: 'freelancer', isDemo: false });
    await setDoc(doc(db, 'users/freelancer-b'), { role: 'freelancer', isDemo: false });
    await setDoc(doc(db, 'users/client-a'), { role: 'client', isDemo: false });
    await setDoc(doc(db, 'users/client-b'), { role: 'client', isDemo: false });
    await setDoc(doc(db, 'jobs/job-open'), {
      clientId: 'client-b',
      status: 'open',
      freelancerId: null,
      demoOwner: null,
    });
    await setDoc(doc(db, 'jobs/job-taken'), {
      clientId: 'client-a',
      status: 'taken',
      freelancerId: 'freelancer-a',
      demoOwner: null,
    });
    await setDoc(doc(db, 'jobs/demo-job'), {
      clientId: 'visitor-1_client',
      status: 'open',
      freelancerId: null,
      demoOwner: 'visitor-1',
    });
    await setDoc(doc(db, 'briefs/brief-a'), brief());
    await setDoc(doc(db, 'briefs/brief-a/questions/q1'), { text: 'When?', status: 'open' });
    await setDoc(doc(db, 'briefs/brief-a/versions/1'), { n: 1 });
  });
});

const as = (uid: string) => env.authenticatedContext(uid).firestore();

describe('briefs', () => {
  it('members can read their brief, its questions and versions', async () => {
    await assertSucceeds(getDoc(doc(as('client-a'), 'briefs/brief-a')));
    await assertSucceeds(getDoc(doc(as('freelancer-a'), 'briefs/brief-a')));
    await assertSucceeds(getDocs(collection(as('client-a'), 'briefs/brief-a/questions')));
    await assertSucceeds(getDocs(collection(as('freelancer-a'), 'briefs/brief-a/versions')));
  });

  it('ATTACK: a client cannot read someone else’s brief', async () => {
    await assertFails(getDoc(doc(as('client-b'), 'briefs/brief-a')));
    await assertFails(getDocs(collection(as('client-b'), 'briefs/brief-a/questions')));
    await assertFails(getDocs(collection(as('client-b'), 'briefs/brief-a/versions')));
  });

  it('ATTACK: a client cannot list briefs they are not in', async () => {
    await assertFails(getDocs(collection(as('client-b'), 'briefs')));
  });

  it('ATTACK: a client cannot set their own brief to approved', async () => {
    await assertFails(updateDoc(doc(as('client-a'), 'briefs/brief-a'), { status: 'approved' }));
  });

  it('ATTACK: a client cannot write an approval or a label', async () => {
    await assertFails(
      updateDoc(doc(as('client-a'), 'briefs/brief-a'), {
        'approvals.client': { version: 1, at: 1 },
      }),
    );
    await assertFails(
      updateDoc(doc(as('client-a'), 'briefs/brief-a/questions/q1'), { status: 'clear' }),
    );
    await assertFails(setDoc(doc(as('client-a'), 'briefs/brief-a/versions/2'), { n: 2 }));
  });

  it('ATTACK: a non-member cannot request changes on a brief', async () => {
    await assertFails(
      updateDoc(doc(as('client-b'), 'briefs/brief-a'), {
        status: 'changes_requested',
        changeRequest: { by: 'client', note: 'Change it', at: 1 },
      }),
    );
    // Not even a member can write it from the browser: it goes through the API.
    await assertFails(
      updateDoc(doc(as('client-a'), 'briefs/brief-a'), {
        changeRequest: { by: 'client', note: 'Change it', at: 1 },
      }),
    );
  });

  it('ATTACK: nobody can create a brief from the browser', async () => {
    await assertFails(setDoc(doc(as('freelancer-a'), 'briefs/new'), brief()));
  });

  it('the members query (as the app runs it) is allowed', async () => {
    const q = query(
      collection(as('client-a'), 'briefs'),
      where('members', 'array-contains', 'client-a'),
      where('demoOwner', '==', null),
    );
    await assertSucceeds(getDocs(q));
  });
});

describe('jobs', () => {
  it('a signed-in freelancer can read an open job', async () => {
    await assertSucceeds(getDoc(doc(as('freelancer-b'), 'jobs/job-open')));
  });

  it('the open-jobs query is allowed for freelancers', async () => {
    const q = query(
      collection(as('freelancer-b'), 'jobs'),
      where('status', '==', 'open'),
      where('demoOwner', '==', null),
    );
    await assertSucceeds(getDocs(q));
  });

  it('a client cannot browse other clients’ open jobs', async () => {
    await assertFails(getDoc(doc(as('client-a'), 'jobs/job-open')));
  });

  it('only its client and its freelancer can read a taken job', async () => {
    await assertSucceeds(getDoc(doc(as('client-a'), 'jobs/job-taken')));
    await assertSucceeds(getDoc(doc(as('freelancer-a'), 'jobs/job-taken')));
    await assertFails(getDoc(doc(as('freelancer-b'), 'jobs/job-taken')));
  });

  it('ATTACK: a freelancer cannot take an already-taken job by writing to it', async () => {
    await assertFails(
      updateDoc(doc(as('freelancer-b'), 'jobs/job-taken'), { freelancerId: 'freelancer-b' }),
    );
  });

  it('ATTACK: a freelancer cannot take an open job without the API', async () => {
    await assertFails(
      updateDoc(doc(as('freelancer-b'), 'jobs/job-open'), {
        status: 'taken',
        freelancerId: 'freelancer-b',
      }),
    );
  });

  it('ATTACK: a client cannot post a job from the browser', async () => {
    await assertFails(
      setDoc(doc(as('client-a'), 'jobs/x'), {
        clientId: 'client-a',
        status: 'open',
        demoOwner: null,
      }),
    );
  });
});

describe('demo isolation and users', () => {
  it('a demo visitor reads their own demo job; another visitor cannot', async () => {
    await assertSucceeds(getDoc(doc(as('visitor-1'), 'jobs/demo-job')));
    await assertFails(getDoc(doc(as('visitor-2'), 'jobs/demo-job')));
    await assertFails(getDoc(doc(as('freelancer-a'), 'jobs/demo-job')));
  });

  it('signed-out visitors can read nothing', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anon, 'jobs/job-open')));
    await assertFails(getDoc(doc(anon, 'briefs/brief-a')));
  });

  it('users read only their own profile', async () => {
    await assertSucceeds(getDoc(doc(as('client-a'), 'users/client-a')));
    await assertFails(getDoc(doc(as('client-a'), 'users/client-b')));
  });

  it('ATTACK: a user cannot change their own role', async () => {
    await assertFails(updateDoc(doc(as('client-a'), 'users/client-a'), { role: 'freelancer' }));
  });
});
