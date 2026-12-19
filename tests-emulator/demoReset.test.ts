// "Reset demo" for the two shared demo accounts (item 6): wipes their data and seeds three clean jobs.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ApiError, type Ctx } from '../server/api/context';
import { createJob } from '../server/api/jobs';
import { resetDemoAccounts, SEED_JOBS } from '../server/api/judgeDemo';
import { db } from '../server/firebase/admin';
import { DEMO_CLIENT_EMAIL, DEMO_FREELANCER_EMAIL } from '../shared/flow/demoAccounts';
import type { BriefDoc, JobDoc, UserDoc } from '../shared/flow/types';

const firestore = db();
let clock = 1_800_000_000_000;

const CLIENT: UserDoc = {
  role: 'client',
  name: 'Priya Sharma',
  email: DEMO_CLIENT_EMAIL,
  isDemo: false,
  createdAt: 0,
};
const FREELANCER: UserDoc = {
  role: 'freelancer',
  name: 'Arjun Mehta',
  email: DEMO_FREELANCER_EMAIL,
  isDemo: false,
  createdAt: 0,
};

const ctxFor = (uid: string, user: UserDoc): Ctx => {
  clock += 1000;
  return { db: firestore, uid, email: user.email, displayName: user.name, user, now: clock };
};

async function clearAll() {
  for (const name of ['jobs', 'briefs', 'users']) {
    const snap = await firestore.collection(name).get();
    await Promise.all(snap.docs.map((d) => firestore.recursiveDelete(d.ref)));
  }
}

beforeEach(async () => {
  await clearAll();
  await firestore.doc('users/demo-client').set(CLIENT);
  await firestore.doc('users/demo-free').set(FREELANCER);
});
afterAll(clearAll);

describe('Reset demo', () => {
  it('deletes what the demo accounts made and seeds an open, a waiting and a ready job', async () => {
    await createJob(ctxFor('demo-client', CLIENT), {
      title: 'Messy test job',
      message: 'A job a judge typed earlier, with a website and a budget of ₹10,000.',
    });
    await resetDemoAccounts(ctxFor('demo-free', FREELANCER));
    // A second reset (another judge) starts clean again instead of piling up.
    const res = await resetDemoAccounts(ctxFor('demo-client', CLIENT));
    expect(res.jobs).toBe(3);

    const jobs = (await firestore.collection('jobs').get()).docs.map((d) => d.data() as JobDoc);
    expect(jobs.map((j) => j.title).sort()).toEqual(
      Object.values(SEED_JOBS)
        .map((j) => j.title)
        .sort(),
    );
    const briefs = (await firestore.collection('briefs').get()).docs.map((d) => ({
      ...(d.data() as BriefDoc),
      id: d.id,
    }));
    expect(briefs).toHaveLength(2);
    const waiting = briefs.find((b) => b.id === res.waiting);
    const ready = briefs.find((b) => b.id === res.ready);
    expect(waiting?.status).toBe('sent');
    expect(ready?.status).toBe('ready');
    const versions = await firestore.collection(`briefs/${res.ready}/versions`).get();
    expect(versions.size).toBeGreaterThanOrEqual(2);
    const open = jobs.find((j) => j.title === SEED_JOBS.open.title);
    expect(open?.status).toBe('open');
  });

  it('runs in two steps (clear, then seed) for the progress shown on the button', async () => {
    await resetDemoAccounts(ctxFor('demo-client', CLIENT));
    const started = Date.now();
    const cleared = await resetDemoAccounts(ctxFor('demo-client', CLIENT), 'clear');
    expect(cleared).toEqual({ deleted: 5 });
    expect((await firestore.collection('jobs').get()).size).toBe(0);
    expect((await firestore.collection('briefs').get()).size).toBe(0);
    const res = await resetDemoAccounts(ctxFor('demo-client', CLIENT), 'seed');
    const ms = Date.now() - started;
    console.info(`Reset demo on the emulator: ${ms} ms`);
    expect(res).toMatchObject({ jobs: 3 });
    expect(ms).toBeLessThan(5000);
    // The lists keep their order: the open job is the newest.
    const jobs = (await firestore.collection('jobs').orderBy('createdAt', 'desc').get()).docs;
    expect(jobs[0]?.get('title')).toBe(SEED_JOBS.open.title);
  });

  it('gives the seeded saree questions different answers', async () => {
    const res = await resetDemoAccounts(ctxFor('demo-client', CLIENT));
    const qs = (await firestore.collection(`briefs/${res.ready}/questions`).get()).docs;
    const answers = qs.map(
      (q) => (q.data() as { answers: { text: string }[] }).answers.at(-1)?.text,
    );
    expect(new Set(answers).size).toBe(answers.length);
    expect(answers).toContain('My brother Rohan will update products.');
    expect(answers).toContain('I give final approval, Priya Sharma.');
  });

  it('is refused for any other account', async () => {
    const other: UserDoc = { ...CLIENT, email: 'someone@example.com' };
    await expect(resetDemoAccounts(ctxFor('x', other))).rejects.toBeInstanceOf(ApiError);
  });
});
