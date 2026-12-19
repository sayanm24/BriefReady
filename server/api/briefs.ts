// Every change to a brief: send, answers, approvals, change requests and edits. Each runs in a
// transaction, checks who is acting, and writes a new version when the brief content settles.
import type { DocumentReference, Transaction } from 'firebase-admin/firestore';
import type { Priority } from '../../shared/categories';
import { addActivity, type Activity } from '../../shared/flow/activity';
import { answerToPoint } from '../../shared/flow/answerPoint';
import {
  applyApproval,
  approvalsAfterChange,
  assertNotLocked,
  FlowError,
  hasAnyApproval,
  statusAfterAnswers,
} from '../../shared/flow/approvals';
import { buildFinalBrief, type QuestionWithId } from '../../shared/flow/finalBrief';
import type {
  Answer,
  BriefDoc,
  Point,
  QuestionDoc,
  Role,
  VersionDoc,
  VersionReason,
} from '../../shared/flow/types';
import { checkAnswer } from '../../shared/flow/vagueAnswer';
import { dedupeQuestions } from '../../shared/build/tidyQuestions';
import { unsupportedFacts } from '../../shared/trust/factTokens';
import { trustCheck } from '../../shared/trust/trustCheck';
import type { ReviewItem } from '../../shared/types';
import { actorFor, ApiError, requireRole, sameWorld, type Actor, type Ctx } from './context';
import { expiry, planAccept } from './jobs';

const MAX_QUESTIONS = 15;

interface Loaded {
  ref: DocumentReference;
  brief: BriefDoc;
  questions: QuestionWithId[];
}

async function load(tx: Transaction, ctx: Ctx, actor: Actor, briefId: string): Promise<Loaded> {
  const ref = ctx.db.doc(`briefs/${briefId}`);
  const snap = await tx.get(ref);
  const brief = snap.data() as BriefDoc | undefined;
  const isMember =
    brief &&
    sameWorld(actor, brief) &&
    (actor.role === 'freelancer' ? brief.freelancerId : brief.clientId) === actor.id;
  if (!brief || !isMember) throw new ApiError(404, 'That brief was not found.');
  const qs = await tx.get(ref.collection('questions'));
  const questions = qs.docs
    .map((d) => ({ ...(d.data() as QuestionDoc), id: d.id }))
    .sort((a, b) => a.order - b.order);
  return { ref, brief, questions };
}

function versionDoc(
  brief: BriefDoc,
  questions: QuestionWithId[],
  n: number,
  reason: VersionReason,
  by: Role,
  now: number,
  note: string | null = null,
): VersionDoc {
  return {
    n,
    points: brief.points,
    final: buildFinalBrief(brief.title, brief.points, questions),
    questions: questions.map((q) => ({
      text: q.text,
      status: q.status,
      answer: q.answers.at(-1)?.text ?? null,
    })),
    reason,
    note,
    createdBy: by,
    createdAt: now,
  };
}

function writeVersion(tx: Transaction, l: Loaded, actor: Actor, v: VersionDoc, now: number): void {
  tx.set(l.ref.collection('versions').doc(String(v.n)), { ...v, ...expiry(actor, now) });
}

/** Runs one brief action in a transaction and turns rule errors into friendly 400s. */
async function inBrief<T>(
  ctx: Ctx,
  actor: Actor,
  briefId: string,
  fn: (tx: Transaction, l: Loaded) => T,
): Promise<T> {
  try {
    return await ctx.db.runTransaction(async (tx) => fn(tx, await load(tx, ctx, actor, briefId)));
  } catch (err) {
    if (err instanceof FlowError) throw new ApiError(400, err.message);
    throw err;
  }
}

export interface SendInput {
  briefId: string;
  title: string;
  items: ReviewItem[];
  questions: {
    question: string;
    why: string;
    priority: Priority;
    itemId?: string;
    alsoFor?: string[];
  }[];
}

/** The freelancer sends the reviewed brief. The server re-runs the trust check on every point. */
export async function sendBrief(ctx: Ctx, input: SendInput) {
  const actor = actorFor(ctx, 'freelancer');
  requireRole(actor, 'freelancer');
  return inBrief(ctx, actor, input.briefId, (tx, l) => {
    if (l.brief.status === 'declined')
      throw new ApiError(409, 'This brief was closed: the client chose another freelancer.');
    if (l.brief.status !== 'draft') throw new ApiError(409, 'This brief was already sent.');
    const checked = trustCheck(l.brief.sourceText, {
      title: null,
      items: input.items.map((i) => ({ ...i, quotes: i.quotes.map((q) => q.text) })),
      questions: [],
    });
    const points: Point[] = checked.items.map((i) => ({ ...i, source: 'request' }));
    const ids = new Set(points.map((p) => p.id));
    const asked = dedupeQuestions(
      input.questions
        .map((q) => ({ ...q, question: q.question.trim() }))
        .filter((q) => q.question && (!q.itemId || ids.has(q.itemId))),
    ).slice(0, MAX_QUESTIONS);
    const questions: QuestionWithId[] = asked.map((q, order) => ({
      id: `q${order + 1}`,
      text: q.question.slice(0, 400),
      why: q.why.slice(0, 400),
      priority: q.priority,
      pointId: q.itemId ?? null,
      alsoFor: (q.alsoFor ?? []).filter((id) => ids.has(id)),
      order,
      status: 'open',
      answers: [],
      acceptedAsTbc: false,
    }));
    // A brief for a posted job keeps the client's job title; the AI title is for pasted requests.
    const title = l.brief.jobId ? l.brief.title : input.title.trim().slice(0, 120) || l.brief.title;
    const status = questions.length === 0 ? 'ready' : 'sent';
    const brief: BriefDoc = {
      ...l.brief,
      title,
      points,
      status,
      currentVersion: 1,
      updatedAt: ctx.now,
    };
    for (const { id, ...q } of questions)
      tx.set(l.ref.collection('questions').doc(id), { ...q, ...expiry(actor, ctx.now) });
    writeVersion(
      tx,
      l,
      actor,
      versionDoc(brief, questions, 1, 'sent', 'freelancer', ctx.now),
      ctx.now,
    );
    tx.update(l.ref, {
      title,
      points,
      status,
      currentVersion: 1,
      sentAt: ctx.now,
      updatedAt: ctx.now,
    });
    return { status, questions: questions.length };
  });
}

/** Saves the new question state, recomputes status, clears approvals and versions a settled brief. */
function afterQuestionChange(
  tx: Transaction,
  l: Loaded,
  actor: Actor,
  questions: QuestionWithId[],
  points: Point[],
  now: number,
  notice?: Activity,
) {
  // While a change request is open, the freelancer decides when it is ready again.
  const status =
    l.brief.status === 'changes_requested' ? 'changes_requested' : statusAfterAnswers(questions);
  const brief: BriefDoc = { ...l.brief, points, status };
  const update: Partial<BriefDoc> = { points, status, updatedAt: now };
  if (hasAnyApproval(l.brief.approvals)) update.approvals = approvalsAfterChange();
  if (notice) update.activity = addActivity(l.brief.activity, notice);
  if (status === 'ready') {
    const n = l.brief.currentVersion + 1;
    writeVersion(tx, l, actor, versionDoc(brief, questions, n, 'answers', actor.role, now), now);
    update.currentVersion = n;
  }
  tx.update(l.ref, update);
  return status;
}

export async function answerQuestion(
  ctx: Ctx,
  input: { briefId: string; questionId: string; text?: string; notDecided?: boolean; as?: Role },
) {
  const actor = actorFor(ctx, input.as);
  requireRole(actor, 'client');
  const text = (input.text ?? '').trim();
  if (!input.notDecided && !text)
    throw new ApiError(400, 'Write an answer, or choose "Not decided yet".');
  if (text.length > 1000) throw new ApiError(400, 'Please keep the answer under 1,000 characters.');
  return inBrief(ctx, actor, input.briefId, (tx, l) => {
    assertNotLocked(l.brief);
    if (l.brief.status === 'draft') throw new ApiError(400, 'This brief has not been sent yet.');
    const q = l.questions.find((x) => x.id === input.questionId);
    if (!q) throw new ApiError(404, 'That question was not found.');

    const check = input.notDecided
      ? { clear: false, notDecided: true, vagueTerms: [], followUp: null }
      : checkAnswer(q.text, text);
    const point = check.clear ? answerToPoint(q.id, q, text, l.brief.points) : null;
    const clear = check.clear && point !== null;
    const answer: Answer = {
      text: check.notDecided ? 'Not decided yet' : text,
      at: ctx.now,
      notDecided: check.notDecided,
      vagueTerms: check.vagueTerms,
      followUp:
        clear || check.notDecided
          ? null
          : (check.followUp ?? 'Could you add the exact detail (a date, amount or number)?'),
    };
    const updated: QuestionWithId = {
      ...q,
      status: clear ? 'clear' : check.notDecided ? 'not_decided' : 'vague',
      answers: [...q.answers, answer],
      acceptedAsTbc: false,
    };
    const { id, ...stored } = updated;
    tx.set(l.ref.collection('questions').doc(id), stored, { merge: true });
    const points = l.brief.points.filter((p) => p.questionId !== q.id);
    if (point) points.push(point);
    const questions = l.questions.map((x) => (x.id === q.id ? updated : x));
    // Only a settled answer is news for the freelancer; a vague try that gets a follow-up is not.
    const settled = updated.status === 'clear' || updated.status === 'not_decided';
    const status = afterQuestionChange(
      tx,
      l,
      actor,
      questions,
      points,
      ctx.now,
      settled
        ? {
            kind: 'answered',
            for: 'freelancer',
            text: `The client answered: "${q.text.slice(0, 160)}"`,
            at: ctx.now,
            questionIds: [q.id],
          }
        : undefined,
    );
    return { questionStatus: updated.status, followUp: answer.followUp, status };
  });
}

/** For a "Not decided yet" reply: the freelancer keeps the point as To be confirmed and moves on. */
export async function continueAsTbc(ctx: Ctx, input: { briefId: string; questionId: string }) {
  const actor = actorFor(ctx, 'freelancer');
  requireRole(actor, 'freelancer');
  return inBrief(ctx, actor, input.briefId, (tx, l) => {
    assertNotLocked(l.brief);
    const q = l.questions.find((x) => x.id === input.questionId);
    if (!q || q.status !== 'not_decided')
      throw new ApiError(400, 'Only a "Not decided yet" answer can continue as To be confirmed.');
    tx.update(l.ref.collection('questions').doc(q.id), { acceptedAsTbc: true });
    const questions = l.questions.map((x) => (x.id === q.id ? { ...x, acceptedAsTbc: true } : x));
    return { status: afterQuestionChange(tx, l, actor, questions, l.brief.points, ctx.now) };
  });
}

export async function approveBrief(
  ctx: Ctx,
  input: { briefId: string; version?: number; as?: Role },
) {
  const actor = actorFor(ctx, input.as);
  return inBrief(ctx, actor, input.briefId, async (tx, l) => {
    const { approvals, locked, unchanged } = applyApproval(
      l.brief,
      actor.role,
      ctx.now,
      input.version,
    );
    if (unchanged) return { locked };
    // Approving a job brief that was not accepted yet accepts it first (reads before writes).
    const accept =
      actor.role === 'client' && l.brief.jobId && !l.brief.acceptedAt
        ? await planAccept(tx, ctx, { ...l.brief, id: l.ref.id })
        : null;
    accept?.write();
    const v = l.brief.currentVersion;
    const other: Role = actor.role === 'client' ? 'freelancer' : 'client';
    const who = actor.role === 'client' ? 'The client' : l.brief.freelancerName;
    const notice = (kind: 'approved' | 'locked'): Activity => ({
      kind,
      for: other,
      text:
        kind === 'locked'
          ? `${who} approved version ${v}. The brief is approved by both and locked.`
          : `${who} approved version ${v} of the brief.`,
      at: ctx.now,
    });
    if (!locked) {
      tx.update(l.ref, {
        approvals,
        updatedAt: ctx.now,
        activity: addActivity(l.brief.activity, notice('approved')),
      });
      return { locked: false };
    }
    // Both approved version v: that same version becomes the final one ("Final (version v)"), so
    // the lock, the final page and the sign-off all name the version both sides approved.
    const snapshot = versionDoc(l.brief, l.questions, v, 'approved', actor.role, ctx.now);
    tx.update(l.ref.collection('versions').doc(String(v)), {
      points: snapshot.points,
      final: snapshot.final,
      questions: snapshot.questions,
      approvedAt: ctx.now,
    });
    tx.update(l.ref, {
      status: 'approved',
      approvals,
      lockedAt: ctx.now,
      changeRequest: null,
      updatedAt: ctx.now,
      activity: addActivity(l.brief.activity, notice('locked')),
    });
    return { locked: true };
  });
}

export async function requestChanges(
  ctx: Ctx,
  input: { briefId: string; note: string; reopen?: string[]; as?: Role },
) {
  const actor = actorFor(ctx, input.as);
  const note = input.note.trim();
  return inBrief(ctx, actor, input.briefId, (tx, l) => {
    assertNotLocked(l.brief);
    if (l.brief.status === 'draft') throw new ApiError(400, 'This brief has not been sent yet.');
    if (note.length < 3)
      throw new ApiError(400, 'Say what should change, so the other side knows.');
    // Questions the reason is about open again for a new answer; their old answers stay listed.
    const reopen = new Set(input.reopen ?? []);
    for (const id of reopen)
      if (!l.questions.some((q) => q.id === id))
        throw new ApiError(400, 'One of the chosen questions was not found.');
    const questions = l.questions.map((q) =>
      reopen.has(q.id) ? { ...q, status: 'open' as const, acceptedAsTbc: false } : q,
    );
    for (const q of questions)
      if (reopen.has(q.id))
        tx.update(l.ref.collection('questions').doc(q.id), {
          status: 'open',
          acceptedAsTbc: false,
        });
    const points = l.brief.points.filter((p) => !p.questionId || !reopen.has(p.questionId));
    const n = l.brief.currentVersion + 1;
    const brief: BriefDoc = { ...l.brief, points, status: 'changes_requested' };
    const v = versionDoc(
      brief,
      questions,
      n,
      'changes_requested',
      actor.role,
      ctx.now,
      note.slice(0, 500),
    );
    writeVersion(tx, l, actor, v, ctx.now);
    const other: Role = actor.role === 'client' ? 'freelancer' : 'client';
    const who = actor.role === 'client' ? 'The client' : l.brief.freelancerName;
    tx.update(l.ref, {
      points,
      status: 'changes_requested',
      currentVersion: n,
      activity: addActivity(l.brief.activity, {
        kind: 'changes',
        for: other,
        text: `${who} requested changes: "${note.slice(0, 160)}"`,
        at: ctx.now,
      }),
      approvals: approvalsAfterChange(),
      changeRequest: { by: actor.role, note: note.slice(0, 500), at: ctx.now },
      updatedAt: ctx.now,
    });
    return { version: n };
  });
}

/** Freelancer edits while changes are requested. They rewrite the working (unapproved) version. */
function editWorking(
  tx: Transaction,
  l: Loaded,
  actor: Actor,
  points: Point[],
  questions: QuestionWithId[],
  now: number,
): void {
  if (l.brief.status !== 'changes_requested')
    throw new ApiError(400, 'Press "Request changes" first, then edit the brief.');
  const brief: BriefDoc = { ...l.brief, points };
  const n = l.brief.currentVersion;
  const note = l.brief.changeRequest?.note ?? null;
  writeVersion(
    tx,
    l,
    actor,
    versionDoc(brief, questions, n, 'changes_requested', 'freelancer', now, note),
    now,
  );
  tx.update(l.ref, { points, updatedAt: now });
}

export async function editPoint(
  ctx: Ctx,
  input: { briefId: string; pointId: string; text: string },
) {
  const actor = actorFor(ctx, 'freelancer');
  requireRole(actor, 'freelancer');
  const text = input.text.trim();
  if (!text) throw new ApiError(400, 'A point cannot be empty. Remove it instead.');
  return inBrief(ctx, actor, input.briefId, (tx, l) => {
    const point = l.brief.points.find((p) => p.id === input.pointId);
    if (!point) throw new ApiError(404, 'That point was not found.');
    if (point.source === 'answer') throw new ApiError(400, "The client's answer cannot be edited.");
    const evidence = point.quotes.map((q) => q.text).join(' ');
    if (point.status === 'confirmed' && unsupportedFacts(text, evidence).length > 0)
      throw new ApiError(
        400,
        "Numbers and dates in a Confirmed point must match the client's words.",
      );
    const points = l.brief.points.map((p) =>
      p.id === point.id ? { ...p, text: text.slice(0, 400) } : p,
    );
    editWorking(tx, l, actor, points, l.questions, ctx.now);
    return { ok: true };
  });
}

export async function removePoint(ctx: Ctx, input: { briefId: string; pointId: string }) {
  const actor = actorFor(ctx, 'freelancer');
  requireRole(actor, 'freelancer');
  return inBrief(ctx, actor, input.briefId, (tx, l) => {
    const points = l.brief.points.filter((p) => p.id !== input.pointId);
    if (points.length === l.brief.points.length)
      throw new ApiError(404, 'That point was not found.');
    editWorking(tx, l, actor, points, l.questions, ctx.now);
    return { ok: true };
  });
}

export async function addQuestion(
  ctx: Ctx,
  input: { briefId: string; text: string; why?: string },
) {
  const actor = actorFor(ctx, 'freelancer');
  requireRole(actor, 'freelancer');
  const text = input.text.trim();
  if (text.length < 5) throw new ApiError(400, 'Write the question for the client.');
  return inBrief(ctx, actor, input.briefId, (tx, l) => {
    if (l.questions.length >= MAX_QUESTIONS)
      throw new ApiError(400, 'This brief already has 15 questions.');
    const order = Math.max(-1, ...l.questions.map((q) => q.order)) + 1;
    const question: QuestionWithId = {
      id: `q${order + 1}-${ctx.now.toString(36)}`,
      text: text.slice(0, 400),
      why: (input.why ?? 'Added after a change request.').slice(0, 400),
      priority: 'high',
      pointId: null,
      alsoFor: [],
      order,
      status: 'open',
      answers: [],
      acceptedAsTbc: false,
    };
    const { id, ...stored } = question;
    tx.set(l.ref.collection('questions').doc(id), { ...stored, ...expiry(actor, ctx.now) });
    editWorking(tx, l, actor, l.brief.points, [...l.questions, question], ctx.now);
    return { questionId: id };
  });
}

/**
 * The freelancer asks a follow-up on a question the client already answered. The new question
 * opens the brief again (answering), and any approvals of the old version are cleared.
 */
export async function askFollowUp(
  ctx: Ctx,
  input: { briefId: string; questionId: string; text: string },
) {
  const actor = actorFor(ctx, 'freelancer');
  requireRole(actor, 'freelancer');
  const text = input.text.trim();
  if (text.length < 5) throw new ApiError(400, 'Write the follow-up question for the client.');
  return inBrief(ctx, actor, input.briefId, (tx, l) => {
    assertNotLocked(l.brief);
    if (l.brief.status === 'draft') throw new ApiError(400, 'This brief has not been sent yet.');
    const parent = l.questions.find((x) => x.id === input.questionId);
    if (!parent) throw new ApiError(404, 'That question was not found.');
    if (parent.answers.length === 0)
      throw new ApiError(400, 'The client has not answered this question yet.');
    if (l.questions.length >= MAX_QUESTIONS)
      throw new ApiError(400, 'This brief already has 15 questions.');
    const order = Math.max(-1, ...l.questions.map((q) => q.order)) + 1;
    const question: QuestionWithId = {
      id: `q${order + 1}-${ctx.now.toString(36)}`,
      text: text.slice(0, 400),
      why: `Follow-up on your answer to: "${parent.text.slice(0, 300)}"`,
      priority: parent.priority,
      pointId: null,
      alsoFor: [],
      order,
      status: 'open',
      answers: [],
      acceptedAsTbc: false,
      followsUp: parent.id,
    };
    const { id, ...stored } = question;
    tx.set(l.ref.collection('questions').doc(id), { ...stored, ...expiry(actor, ctx.now) });
    const questions = [...l.questions, question];
    const status = afterQuestionChange(tx, l, actor, questions, l.brief.points, ctx.now, {
      kind: 'follow_up',
      for: 'client',
      text: `${l.brief.freelancerName} asked a follow-up question: "${text.slice(0, 160)}"`,
      at: ctx.now,
    });
    return { questionId: id, status };
  });
}

/** Ends a change request: ready for approval if every question is settled, else back to answering. */
export async function finishChanges(ctx: Ctx, input: { briefId: string }) {
  const actor = actorFor(ctx, 'freelancer');
  requireRole(actor, 'freelancer');
  return inBrief(ctx, actor, input.briefId, (tx, l) => {
    if (l.brief.status !== 'changes_requested')
      throw new ApiError(400, 'There is no open change request.');
    const status = statusAfterAnswers(l.questions);
    // Answers may have arrived during the change request: the working version must match the brief.
    const n = l.brief.currentVersion;
    const note = l.brief.changeRequest?.note ?? null;
    const v = versionDoc(l.brief, l.questions, n, 'changes_requested', 'freelancer', ctx.now, note);
    writeVersion(tx, l, actor, v, ctx.now);
    tx.update(l.ref, { status, changeRequest: null, updatedAt: ctx.now });
    return { status };
  });
}
