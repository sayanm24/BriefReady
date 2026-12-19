// The API actions end to end against the Firestore emulator (firebase-admin).
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  answerQuestion,
  approveBrief,
  askFollowUp,
  continueAsTbc,
  finishChanges,
  requestChanges,
  sendBrief,
} from '../server/api/briefs';
import { ApiError, demoClientId, type Ctx } from '../server/api/context';
import { seedDemo } from '../server/api/demo';
import { acceptBrief, createJob, takeJob } from '../server/api/jobs';
import { deleteAccount, markSeen, setRole, updateProfile } from '../server/api/users';
import { ASSIGNED_MESSAGE } from '../shared/flow/jobFlow';
import { db } from '../server/firebase/admin';
import { basicAnalyze } from '../server/basicAnalyze';
import { trustCheck } from '../shared/trust/trustCheck';
import { buildQuestions } from '../shared/build/buildQuestions';
import type { BriefDoc, JobDoc, QuestionDoc, UserDoc, VersionDoc } from '../shared/flow/types';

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
  const freelancer = (uid: string) => ctxFor(uid, user('freelancer'));
  const newJob = async () => {
    const client = await ctxFor('client-1', user('client'));
    return (
      await createJob(client, {
        title: 'Logo',
        message: 'Need a logo for my tea stall in Kolkata.',
      })
    ).jobId;
  };
  const send = async (uid: string, briefId: string) => {
    const checked = trustCheck(MESSAGE, basicAnalyze(MESSAGE));
    await sendBrief(await freelancer(uid), {
      briefId,
      title: 'Logo',
      items: checked.items,
      questions: [],
    });
  };

  it('several freelancers can take an open job; taking twice is idempotent', async () => {
    const jobId = await newJob();
    const a = await takeJob(await freelancer('free-1'), { jobId });
    const b = await takeJob(await freelancer('free-2'), { jobId });
    expect(a.briefId).toBe(`${jobId}_free-1`);
    expect(b.briefId).toBe(`${jobId}_free-2`);
    expect((await takeJob(await freelancer('free-1'), { jobId })).alreadyYours).toBe(true);
    const job = (await firestore.doc(`jobs/${jobId}`).get()).data() as JobDoc;
    expect(job.status).toBe('open');
    expect(job.takenBy?.sort()).toEqual(['free-1', 'free-2']);
  });

  it('racing takers both succeed', async () => {
    const jobId = await newJob();
    const results = await Promise.allSettled([
      takeJob(await freelancer('free-1'), { jobId }),
      takeJob(await freelancer('free-2'), { jobId }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
  });

  it('accept locks the job, declines the siblings and refuses new takes', async () => {
    const jobId = await newJob();
    const a = await takeJob(await freelancer('free-1'), { jobId });
    const b = await takeJob(await freelancer('free-2'), { jobId });
    await send('free-1', a.briefId);
    await send('free-2', b.briefId);
    expect((await briefDoc(a.briefId)).sentAt).toBeTruthy();
    const client = await ctxFor('client-1', user('client'));
    const res = await acceptBrief(client, { briefId: a.briefId });
    expect(res).toEqual({ jobId, declined: 1 });
    const job = (await firestore.doc(`jobs/${jobId}`).get()).data() as JobDoc;
    expect(job).toMatchObject({ status: 'taken', freelancerId: 'free-1', briefId: a.briefId });
    expect((await briefDoc(b.briefId)).status).toBe('declined');
    expect((await briefDoc(a.briefId)).acceptedAt).toBeTruthy();
    await expect(takeJob(await freelancer('free-3'), { jobId })).rejects.toThrow(ASSIGNED_MESSAGE);
    await expect(
      requestChanges(await freelancer('free-2'), { briefId: b.briefId, note: 'x' }),
    ).rejects.toThrow(/closed/);
    // Accepting again is a no-op; accepting the loser fails.
    expect((await acceptBrief(client, { briefId: a.briefId })).declined).toBe(0);
    await expect(acceptBrief(client, { briefId: b.briefId })).rejects.toBeInstanceOf(ApiError);
  });

  it('cannot accept a draft, and another client cannot accept', async () => {
    const jobId = await newJob();
    const a = await takeJob(await freelancer('free-1'), { jobId });
    await expect(
      acceptBrief(await ctxFor('client-1', user('client')), { briefId: a.briefId }),
    ).rejects.toThrow(/sent/);
    await send('free-1', a.briefId);
    await expect(
      acceptBrief(await ctxFor('client-2', user('client')), { briefId: a.briefId }),
    ).rejects.toThrow(/not found/);
  });

  it('client approve accepts the brief in the same step', async () => {
    const jobId = await newJob();
    const a = await takeJob(await freelancer('free-1'), { jobId });
    const b = await takeJob(await freelancer('free-2'), { jobId });
    await send('free-1', a.briefId);
    await send('free-2', b.briefId);
    await approveBrief(await ctxFor('client-1', user('client')), { briefId: a.briefId });
    const job = (await firestore.doc(`jobs/${jobId}`).get()).data() as JobDoc;
    expect(job.status).toBe('taken');
    expect(job.briefId).toBe(a.briefId);
    expect((await briefDoc(b.briefId)).status).toBe('declined');
  });

  it('a client cannot take a job', async () => {
    const jobId = await newJob();
    await expect(
      takeJob(await ctxFor('client-1', user('client')), { jobId }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('users/seen stores the time', async () => {
    await firestore.doc('users/free-1').set(user('freelancer'));
    const ctx = await ctxFor('free-1', user('freelancer'));
    const { at } = await markSeen(ctx, { what: 'jobs' });
    expect(((await firestore.doc('users/free-1').get()).data() as UserDoc).seen?.jobs).toBe(at);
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
    // Both approved version N: the lock, the final version and the sign-off all say N (no N+1).
    expect(final.currentVersion).toBe(ready.currentVersion);
    expect(final.approvals.client?.version).toBe(ready.currentVersion);
    expect(final.approvals.freelancer?.version).toBe(ready.currentVersion);
    const versions = await versionDocs(briefId);
    expect(versions.map((v) => v.n)).toEqual(versions.map((_, k) => k + 1));
    expect(versions.at(-1)?.n).toBe(ready.currentVersion);
    expect(versions.filter((v) => v.approvedAt).map((v) => v.n)).toEqual([ready.currentVersion]);
    expect(versions[0]?.reason).toBe('sent');
    // Version history: every version shows its date and who made it, the final one included.
    for (const v of versions) {
      expect(v.createdAt).toBeGreaterThan(0);
      expect(['client', 'freelancer']).toContain(v.createdBy);
    }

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

  it('"Not decided yet" alone makes the brief ready, and both can approve it', async () => {
    const { briefId } = await sendFromJob('free-1', false);
    const client = () => ctxFor('client-1', user('client'));
    const free = () => ctxFor('free-1', user('freelancer'));
    for (const q of await questionDocs(briefId))
      await answerQuestion(await client(), { briefId, questionId: q.id, notDecided: true });
    const ready = await briefDoc(briefId);
    expect(ready.status).toBe('ready');
    await approveBrief(await client(), { briefId, version: ready.currentVersion });
    const locked = await approveBrief(await free(), { briefId, version: ready.currentVersion });
    expect(locked.locked).toBe(true);
    const final = (await versionDocs(briefId)).at(-1);
    const tbc = final?.final.sections.flatMap((s) => s.entries).filter((e) => e.source === 'tbc');
    expect(tbc?.length).toBeGreaterThan(0);
    for (const e of tbc ?? []) expect(e.text).toMatch(/^\S.*: To be confirmed$/);
  });

  it('Request changes resets approvals and reopens the chosen questions', async () => {
    const { briefId } = await sendFromJob('free-1', false);
    const client = () => ctxFor('client-1', user('client'));
    const qs = await questionDocs(briefId);
    for (const q of qs)
      await answerQuestion(await client(), { briefId, questionId: q.id, notDecided: true });
    await approveBrief(await client(), { briefId });
    const target = qs[0] as QuestionDoc & { id: string };
    await expect(
      requestChanges(await client(), { briefId, note: ' ', reopen: [target.id] }),
    ).rejects.toBeInstanceOf(ApiError);
    await requestChanges(await client(), {
      briefId,
      note: 'I have decided the launch date now.',
      reopen: [target.id],
    });
    const changed = await briefDoc(briefId);
    expect(changed.approvals).toEqual({ freelancer: null, client: null });
    expect(changed.status).toBe('changes_requested');
    const reopened = (await questionDocs(briefId)).find((q) => q.id === target.id);
    expect(reopened?.status).toBe('open');
    expect(reopened?.answers.length).toBe(1);
    expect((changed.activity ?? []).map((a) => [a.kind, a.for])).toContainEqual([
      'changes',
      'freelancer',
    ]);
    await finishChanges(await ctxFor('free-1', user('freelancer')), { briefId });
    expect((await briefDoc(briefId)).status).toBe('answering');
    // Versions made after an approval (the change request) also show their date and author.
    const versions = await versionDocs(briefId);
    const afterApproval = versions.filter((v) => v.reason === 'changes_requested');
    expect(afterApproval.length).toBeGreaterThan(0);
    for (const v of afterApproval) {
      expect(v.createdAt).toBeGreaterThan(0);
      expect(['client', 'freelancer']).toContain(v.createdBy);
    }
  });

  it('ATTACK: someone outside the brief cannot request changes on it', async () => {
    const { briefId } = await sendFromJob('free-1', false);
    await expect(
      requestChanges(await ctxFor('client-2', user('client')), {
        briefId,
        note: 'Make it cheaper.',
      }),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(
      requestChanges(await ctxFor('free-2', user('freelancer')), { briefId, note: 'Mine now.' }),
    ).rejects.toBeInstanceOf(ApiError);
    expect((await briefDoc(briefId)).status).toBe('sent');
  });

  it('rejects approving a stale version, and a double approve changes nothing', async () => {
    const { briefId } = await sendFromJob('free-1', false);
    const client = () => ctxFor('client-1', user('client'));
    for (const q of await questionDocs(briefId))
      await answerQuestion(await client(), { briefId, questionId: q.id, notDecided: true });
    const v = (await briefDoc(briefId)).currentVersion;
    await expect(approveBrief(await client(), { briefId, version: v - 1 })).rejects.toThrow(
      /now version/,
    );
    await approveBrief(await client(), { briefId, version: v });
    const once = await briefDoc(briefId);
    await approveBrief(await client(), { briefId, version: v });
    const twice = await briefDoc(briefId);
    expect(twice.approvals).toEqual(once.approvals);
    expect(twice.activity).toEqual(once.activity);
    expect(twice.status).toBe('ready');
  });

  it('a follow-up after an answer reopens a ready brief and clears approvals', async () => {
    const { briefId } = await sendFromJob('free-1', false);
    const client = () => ctxFor('client-1', user('client'));
    const free = () => ctxFor('free-1', user('freelancer'));
    const qs = await questionDocs(briefId);
    for (const q of qs) {
      await answerQuestion(await client(), { briefId, questionId: q.id, notDecided: true });
      await continueAsTbc(await free(), { briefId, questionId: q.id });
    }
    await approveBrief(await client(), { briefId });
    const parent = qs[0] as QuestionDoc & { id: string };
    await expect(
      askFollowUp(await client(), { briefId, questionId: parent.id, text: 'Which exact date?' }),
    ).rejects.toBeInstanceOf(ApiError);

    const res = await askFollowUp(await free(), {
      briefId,
      questionId: parent.id,
      text: 'Which exact date in March?',
    });
    expect(res.status).toBe('answering');
    const reopened = await briefDoc(briefId);
    expect(reopened.status).toBe('answering');
    expect(reopened.approvals).toEqual({ freelancer: null, client: null });
    const kinds = (reopened.activity ?? []).map((n) => [n.kind, n.for]);
    expect(kinds).toContainEqual(['answered', 'freelancer']);
    expect(kinds).toContainEqual(['approved', 'freelancer']);
    expect(kinds).toContainEqual(['follow_up', 'client']);
    const added = (await questionDocs(briefId)).find((q) => q.id === res.questionId);
    expect(added?.followsUp).toBe(parent.id);
    expect(added?.status).toBe('open');

    await answerQuestion(await client(), { briefId, questionId: res.questionId, notDecided: true });
    await continueAsTbc(await free(), { briefId, questionId: res.questionId });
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

describe('users: role, profile and delete', () => {
  beforeEach(clearAll);

  it('users/role stores when the terms were accepted', async () => {
    const ctx = await ctxFor('new-1', null);
    await setRole(ctx, { role: 'client', acceptedTerms: true, adult: true });
    const saved = (await firestore.doc('users/new-1').get()).data() as UserDoc;
    expect(saved.termsAcceptedAt).toBe(ctx.now);
  });

  it('users/profile updates only profile fields and drops freelancer fields for clients', async () => {
    await firestore.doc('users/client-1').set({ ...user('client'), seen: { jobs: 5 } });
    const ctx = await ctxFor('client-1', user('client'));
    await updateProfile(ctx, {
      name: 'Asha',
      phone: '9876543210',
      city: 'Pune',
      bio: '',
      skills: ['React'],
      portfolioUrl: 'https://x.dev',
    });
    const saved = (await firestore.doc('users/client-1').get()).data() as UserDoc;
    expect(saved).toMatchObject({
      name: 'Asha',
      phone: '9876543210',
      city: 'Pune',
      role: 'client',
    });
    expect(saved.seen?.jobs).toBe(5);
    expect(saved.bio).toBeUndefined();
    expect(saved.skills).toBeUndefined();
  });

  it('users/profile is refused for demo accounts', async () => {
    const ctx = await ctxFor('demo-1', user('freelancer', true));
    await expect(updateProfile(ctx, { name: 'X' })).rejects.toBeInstanceOf(ApiError);
  });

  it('users/delete removes a client, their jobs and the briefs on them', async () => {
    const { briefId } = await sendFromJob('free-1', false);
    await firestore.doc('users/client-1').set(user('client'));
    const brief = (await firestore.doc(`briefs/${briefId}`).get()).data() as BriefDoc;
    await deleteAccount(await ctxFor('client-1', user('client')));
    expect((await firestore.doc('users/client-1').get()).exists).toBe(false);
    expect((await firestore.doc(`briefs/${briefId}`).get()).exists).toBe(false);
    expect((await firestore.collection(`briefs/${briefId}/questions`).get()).empty).toBe(true);
    expect((await firestore.doc(`jobs/${brief.jobId}`).get()).exists).toBe(false);
  });

  it('users/delete removes a freelancer and their briefs', async () => {
    const { briefId } = await sendFromJob('free-1', false);
    const brief = (await firestore.doc(`briefs/${briefId}`).get()).data() as BriefDoc;
    await firestore.doc(`users/${brief.freelancerId}`).set(user('freelancer'));
    await deleteAccount(await ctxFor(brief.freelancerId, user('freelancer')));
    expect((await firestore.doc(`users/${brief.freelancerId}`).get()).exists).toBe(false);
    expect((await firestore.doc(`briefs/${briefId}`).get()).exists).toBe(false);
  });

  it('users/delete reopens the freelancer’s accepted job and clears them from takenBy', async () => {
    const { jobId, briefId } = await sendFromJob('free-1', false);
    const other = await ctxFor('free-2', user('freelancer'));
    await takeJob(other, { jobId });
    const jobRef = firestore.doc(`jobs/${jobId}`);
    const second = await ctxFor('client-1', user('client'));
    await acceptBrief(second, { briefId });
    expect((await jobRef.get()).data()).toMatchObject({ status: 'taken', freelancerId: 'free-1' });
    await firestore.doc('users/free-1').set(user('freelancer'));
    await deleteAccount(await ctxFor('free-1', user('freelancer')));
    const job = (await jobRef.get()).data() as JobDoc;
    expect(job.status).toBe('open');
    expect(job.freelancerId).toBeNull();
    expect(job.briefId).toBeNull();
    expect(job.acceptedAt).toBeUndefined();
    expect(job.takenBy).toEqual(['free-2']);
  });

  it('users/profile and delete are refused for the shared demo accounts', async () => {
    const ctx = {
      ...(await ctxFor('judge-1', user('client'))),
      email: 'Client.Demo@example.com',
    };
    await expect(updateProfile(ctx, { name: 'X' })).rejects.toMatchObject({ status: 403 });
    await expect(deleteAccount(ctx)).rejects.toBeInstanceOf(ApiError);
  });

  it('users/delete is refused for demo accounts', async () => {
    const ctx = await ctxFor('demo-1', user('freelancer', true));
    await expect(deleteAccount(ctx)).rejects.toBeInstanceOf(ApiError);
  });
});
