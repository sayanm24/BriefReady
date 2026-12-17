// The API actions end to end against the Firestore emulator (firebase-admin).
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  answerQuestion,
  approveBrief,
  continueAsTbc,
  finishChanges,
  requestChanges,
  sendBrief,
} from '../server/api/briefs';
import { ApiError, demoClientId, type Ctx } from '../server/api/context';
import { seedDemo } from '../server/api/demo';
import { createJob, TAKEN_MESSAGE, takeJob } from '../server/api/jobs';
import { db } from '../server/firebase/admin';
import { basicAnalyze } from '../server/basicAnalyze';
import { trustCheck } from '../shared/trust/trustCheck';
import { buildQuestions } from '../shared/build/buildQuestions';
import type { BriefDoc, QuestionDoc, UserDoc, VersionDoc } from '../shared/flow/types';

const firestore = db();
let clock = 1_700_000_000_000;

async function ctxFor(uid: string, user: UserDoc | null): Promise<Ctx> {
  clock += 1000;
  return { db: firestore, uid, email: null, displayName: null, user, now: clock };
}

const user = (role: UserDoc['role'], isDemo = false): UserDoc => ({
  role,
  name: `${role} user`,
  email: null,
  isDemo,
  createdAt: 0,
});

async function clearAll() {
  for (const name of ['jobs', 'briefs', 'users']) {
    const snap = await firestore.collection(name).get();
    await Promise.all(snap.docs.map((d) => firestore.recursiveDelete(d.ref)));
  }
}

const MESSAGE =
  'Need a 5-page website for my bakery in Pune with online cake orders. Customers pay with UPI or cards. Launch soon, budget flexible.';

async function sendFromJob(uid: string, isDemo: boolean, as?: 'client') {
  const clientCtx = await ctxFor(isDemo ? uid : 'client-1', user('client', isDemo));
  const { jobId } = await createJob(clientCtx, { title: 'Bakery website', message: MESSAGE, as });
  const freelancer = await ctxFor(uid, user('freelancer', isDemo));
  const { briefId } = await takeJob(freelancer, { jobId });
  const checked = trustCheck(MESSAGE, basicAnalyze(MESSAGE));
  const result = { ...checked, mode: 'basic' as const, cached: false };
  const questions = buildQuestions(result, MESSAGE);
  await sendBrief(await ctxFor(uid, user('freelancer', isDemo)), {
    briefId,
    title: 'Bakery website',
    items: checked.items,
    questions,
  });
  return { jobId, briefId };
}

const briefDoc = async (id: string) =>
  (await firestore.doc(`briefs/${id}`).get()).data() as BriefDoc;
const questionDocs = async (id: string) =>
  (await firestore.collection(`briefs/${id}/questions`).get()).docs
    .map((d) => ({ ...(d.data() as QuestionDoc), id: d.id }))
    .sort((a, b) => a.order - b.order);
const versionDocs = async (id: string) =>
  (await firestore.collection(`briefs/${id}/versions`).get()).docs
    .map((d) => d.data() as VersionDoc)
    .sort((a, b) => a.n - b.n);

beforeEach(clearAll);
afterAll(clearAll);

describe('take a job', () => {
  it('one freelancer per job: a second taker gets a clear message', async () => {
    const client = await ctxFor('client-1', user('client'));
    const { jobId } = await createJob(client, {
      title: 'Logo',
      message: 'Need a logo for my tea stall in Kolkata.',
    });
    await takeJob(await ctxFor('free-1', user('freelancer')), { jobId });
    await expect(takeJob(await ctxFor('free-2', user('freelancer')), { jobId })).rejects.toThrow(
      TAKEN_MESSAGE,
    );
  });

  it('two freelancers racing for the same job: exactly one wins', async () => {
    const client = await ctxFor('client-1', user('client'));
    const { jobId } = await createJob(client, {
      title: 'Logo',
      message: 'Need a logo for my tea stall in Kolkata.',
    });
    const results = await Promise.allSettled([
      takeJob(await ctxFor('free-1', user('freelancer')), { jobId }),
      takeJob(await ctxFor('free-2', user('freelancer')), { jobId }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('a client cannot take a job', async () => {
    const client = await ctxFor('client-1', user('client'));
    const { jobId } = await createJob(client, {
      title: 'Logo',
      message: 'Need a logo for my tea stall in Kolkata.',
    });
    await expect(takeJob(client, { jobId })).rejects.toBeInstanceOf(ApiError);
  });
});

describe('answers, approvals and versions', () => {
  it('runs the whole story: send, vague answer, clear answers, approve both, lock', async () => {
    const { briefId } = await sendFromJob('free-1', false);
    expect((await briefDoc(briefId)).status).toBe('sent');
    const questions = await questionDocs(briefId);
    expect(questions.length).toBeGreaterThan(0);
    const client = () => ctxFor('client-1', user('client'));

    const first = questions[0] as QuestionDoc & { id: string };
    const vague = await answerQuestion(await client(), {
      briefId,
      questionId: first.id,
      text: 'soon',
    });
    expect(vague.questionStatus).toBe('vague');
    expect(vague.followUp).toBeTruthy();

    for (const q of questions) {
      const answer = /budget|cost|pay|₹/i.test(q.text)
        ? '₹45,000'
        : /date|when|launch/i.test(q.text)
          ? '14 February 2027'
          : 'Yes, exactly as described: 5 pages.';
      await answerQuestion(await client(), { briefId, questionId: q.id, text: answer });
    }
    const afterAnswers = await briefDoc(briefId);
    const qs = await questionDocs(briefId);
    const notClear = qs.filter((q) => q.status !== 'clear');
    // Any answer the check still finds vague is settled with "Not decided yet" + TBC.
    for (const q of notClear) {
      await answerQuestion(await client(), { briefId, questionId: q.id, notDecided: true });
      await continueAsTbc(await ctxFor('free-1', user('freelancer')), {
        briefId,
        questionId: q.id,
      });
    }
    const ready = await briefDoc(briefId);
    expect(ready.status).toBe('ready');
    expect(ready.points.some((p) => p.source === 'answer')).toBe(true);
    expect(afterAnswers.currentVersion).toBeGreaterThanOrEqual(1);

    await approveBrief(await client(), { briefId });
    expect((await briefDoc(briefId)).status).toBe('ready');
    const locked = await approveBrief(await ctxFor('free-1', user('freelancer')), { briefId });
    expect(locked.locked).toBe(true);
    const final = await briefDoc(briefId);
    expect(final.status).toBe('approved');
    const versions = await versionDocs(briefId);
    expect(versions.at(-1)?.reason).toBe('approved');
    expect(versions[0]?.reason).toBe('sent');

    await expect(
      answerQuestion(await client(), { briefId, questionId: first.id, text: '1 March 2027' }),
    ).rejects.toThrow(/locked/);
  });

  it('an approval resets when the brief changes, and Request changes makes a new version', async () => {
    const { briefId } = await sendFromJob('free-1', false);
    const client = () => ctxFor('client-1', user('client'));
    for (const q of await questionDocs(briefId)) {
      await answerQuestion(await client(), { briefId, questionId: q.id, notDecided: true });
      await continueAsTbc(await ctxFor('free-1', user('freelancer')), {
        briefId,
        questionId: q.id,
      });
    }
    await approveBrief(await client(), { briefId });
    expect((await briefDoc(briefId)).approvals.client).not.toBeNull();

    const before = (await briefDoc(briefId)).currentVersion;
    await requestChanges(await ctxFor('free-1', user('freelancer')), {
      briefId,
      note: 'Add a Hindi version of the menu.',
    });
    const changed = await briefDoc(briefId);
    expect(changed.status).toBe('changes_requested');
    expect(changed.approvals).toEqual({ freelancer: null, client: null });
    expect(changed.currentVersion).toBe(before + 1);

    await finishChanges(await ctxFor('free-1', user('freelancer')), { briefId });
    expect((await briefDoc(briefId)).status).toBe('ready');
  });

  it('a client of another brief cannot answer it', async () => {
    const { briefId } = await sendFromJob('free-1', false);
    const q = (await questionDocs(briefId))[0] as QuestionDoc & { id: string };
    await expect(
      answerQuestion(await ctxFor('client-2', user('client')), {
        briefId,
        questionId: q.id,
        text: 'x',
      }),
    ).rejects.toThrow(/not found/);
  });
});

describe('demo mode', () => {
  it('seeds three jobs for the visitor only, and reset replaces them', async () => {
    await seedDemo(await ctxFor('visitor-1', null), true);
    const jobs = await firestore.collection('jobs').where('demoOwner', '==', 'visitor-1').get();
    expect(jobs.size).toBe(3);
    expect(jobs.docs.every((d) => d.data().clientId === demoClientId('visitor-1'))).toBe(true);
    expect(jobs.docs.every((d) => d.data().expireAt)).toBe(true);

    await seedDemo(await ctxFor('visitor-1', user('freelancer', true)), true);
    const again = await firestore.collection('jobs').where('demoOwner', '==', 'visitor-1').get();
    expect(again.size).toBe(3);
  });

  it('one visitor plays both sides of a demo brief', async () => {
    await seedDemo(await ctxFor('visitor-1', null), true);
    const { briefId } = await sendFromJob('visitor-1', true, 'client');
    const q = (await questionDocs(briefId))[0] as QuestionDoc & { id: string };
    const res = await answerQuestion(await ctxFor('visitor-1', user('freelancer', true)), {
      briefId,
      questionId: q.id,
      text: 'soon',
      as: 'client',
    });
    expect(res.questionStatus).toBe('vague');
  });

  it('another visitor cannot touch a demo brief', async () => {
    await seedDemo(await ctxFor('visitor-1', null), true);
    const { briefId } = await sendFromJob('visitor-1', true, 'client');
    await expect(
      approveBrief(await ctxFor('visitor-2', user('freelancer', true)), { briefId }),
    ).rejects.toThrow(/not found/);
  });
});
