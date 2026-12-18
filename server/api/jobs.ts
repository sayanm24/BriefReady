import { FieldValue, Timestamp, type Transaction } from 'firebase-admin/firestore';
import type { BriefDoc, JobDoc } from '../../shared/flow/types';
import { FlowError, NO_APPROVALS } from '../../shared/flow/approvals';
import { acceptPlan, takeDecision, takersOf } from '../../shared/flow/jobFlow';
import { validateInput } from '../../shared/validateInput';
import {
  actorFor,
  ApiError,
  DEMO_TTL_MS,
  requireRole,
  sameWorld,
  type Actor,
  type Ctx,
} from './context';

/** Demo records carry an expiry time for Firestore TTL; real records do not expire. */
export function expiry(actor: Actor, now: number): { expireAt?: Timestamp } {
  return actor.demoOwner ? { expireAt: Timestamp.fromMillis(now + DEMO_TTL_MS) } : {};
}

export async function createJob(
  ctx: Ctx,
  input: { title: string; message: string; as?: 'client' },
) {
  const actor = actorFor(ctx, input.as);
  requireRole(actor, 'client');
  const title = input.title.trim();
  if (title.length < 3)
    throw new ApiError(400, 'Give the job a short title (at least 3 characters).');
  const message = validateInput(input.message);
  if (!message.ok) throw new ApiError(400, message.error);
  const job: JobDoc = {
    clientId: actor.id,
    clientName: actor.name,
    title: title.slice(0, 120),
    message: message.text,
    status: 'open',
    freelancerId: null,
    briefId: null,
    takenBy: [],
    acceptedAt: null,
    createdAt: ctx.now,
    demoOwner: actor.demoOwner,
  };
  const ref = await ctx.db.collection('jobs').add({ ...job, ...expiry(actor, ctx.now) });
  return { jobId: ref.id };
}

/** Many freelancers can take an open job; each gets their own draft brief (`${jobId}_${uid}`). */
export async function takeJob(ctx: Ctx, input: { jobId: string }) {
  const actor = actorFor(ctx, 'freelancer');
  requireRole(actor, 'freelancer');
  const jobRef = ctx.db.doc(`jobs/${input.jobId}`);
  const briefRef = ctx.db.doc(`briefs/${input.jobId}_${actor.id}`);
  return ctx.db.runTransaction(async (tx) => {
    const [snap, mine] = await Promise.all([tx.get(jobRef), tx.get(briefRef)]);
    const job = snap.data() as JobDoc | undefined;
    if (!job || !sameWorld(actor, job)) throw new ApiError(404, 'That job no longer exists.');
    const decision = takeDecision(job, actor.id, mine.exists ? briefRef.id : null);
    if (decision.kind === 'refuse') throw new ApiError(409, decision.message);
    if (decision.kind === 'existing') {
      if (!takersOf(job).includes(actor.id) && job.status === 'open')
        tx.update(jobRef, { takenBy: FieldValue.arrayUnion(actor.id) });
      // A draft that was never sent goes back to review; a sent brief opens as usual.
      const draft = (mine.data() as BriefDoc | undefined)?.status === 'draft';
      return { briefId: decision.briefId, alreadyYours: true, draft };
    }
    const brief: BriefDoc = {
      jobId: snap.id,
      title: job.title,
      freelancerId: actor.id,
      freelancerName: actor.name,
      clientId: job.clientId,
      clientName: job.clientName,
      members: [actor.id, job.clientId],
      sourceText: job.message,
      points: [],
      status: 'draft',
      currentVersion: 0,
      approvals: NO_APPROVALS,
      changeRequest: null,
      createdAt: ctx.now,
      updatedAt: ctx.now,
      lockedAt: null,
      sentAt: null,
      acceptedAt: null,
      declinedAt: null,
      demoOwner: actor.demoOwner,
    };
    tx.set(briefRef, { ...brief, ...expiry(actor, ctx.now) });
    tx.update(jobRef, { takenBy: FieldValue.arrayUnion(actor.id) });
    return { briefId: briefRef.id, alreadyYours: false };
  });
}

type WithId = BriefDoc & { id: string };

/**
 * Reads the job and sibling briefs for accepting `brief` (reads only, so call it before any write
 * in the transaction) and returns a function that writes the accept.
 */
export async function planAccept(
  tx: Transaction,
  ctx: Ctx,
  brief: WithId,
): Promise<{ write: () => void; declined: number } | null> {
  if (!brief.jobId) return null;
  const jobRef = ctx.db.doc(`jobs/${brief.jobId}`);
  const [jobSnap, sibSnap] = await Promise.all([
    tx.get(jobRef),
    tx.get(
      ctx.db
        .collection('briefs')
        .where('jobId', '==', brief.jobId)
        .where('demoOwner', '==', brief.demoOwner ?? null),
    ),
  ]);
  const job = jobSnap.data() as JobDoc | undefined;
  if (!job) throw new ApiError(404, 'That job no longer exists.');
  const siblings = sibSnap.docs.map((d) => ({ ...(d.data() as BriefDoc), id: d.id }));
  const plan = acceptPlan(job, brief, siblings);
  if (job.status !== 'open') return null;
  const write = () => {
    tx.update(jobRef, {
      status: 'taken',
      freelancerId: brief.freelancerId,
      briefId: brief.id,
      acceptedAt: ctx.now,
    });
    tx.update(ctx.db.doc(`briefs/${brief.id}`), { acceptedAt: ctx.now });
    for (const id of plan.declineIds)
      tx.update(ctx.db.doc(`briefs/${id}`), {
        status: 'declined',
        declinedAt: ctx.now,
        updatedAt: ctx.now,
      });
  };
  return { write, declined: plan.declineIds.length };
}

/** The client accepts one freelancer's brief: the job locks and the other briefs close. */
export async function acceptBrief(ctx: Ctx, input: { briefId: string; as?: 'client' }) {
  const actor = actorFor(ctx, input.as);
  requireRole(actor, 'client');
  try {
    return await ctx.db.runTransaction(async (tx) => {
      const snap = await tx.get(ctx.db.doc(`briefs/${input.briefId}`));
      const data = snap.data() as BriefDoc | undefined;
      if (!data || !sameWorld(actor, data) || data.clientId !== actor.id)
        throw new ApiError(404, 'That brief was not found.');
      if (!data.jobId) throw new ApiError(400, 'Only a brief for a posted job can be accepted.');
      const accept = await planAccept(tx, ctx, { ...data, id: snap.id });
      if (!accept) return { jobId: data.jobId, declined: 0 };
      accept.write();
      return { jobId: data.jobId, declined: accept.declined };
    });
  } catch (err) {
    if (err instanceof FlowError) throw new ApiError(409, err.message);
    throw err;
  }
}
