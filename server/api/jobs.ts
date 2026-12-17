import { Timestamp } from 'firebase-admin/firestore';
import type { BriefDoc, JobDoc } from '../../shared/flow/types';
import { NO_APPROVALS } from '../../shared/flow/approvals';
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
    createdAt: ctx.now,
    demoOwner: actor.demoOwner,
  };
  const ref = await ctx.db.collection('jobs').add({ ...job, ...expiry(actor, ctx.now) });
  return { jobId: ref.id };
}

export const TAKEN_MESSAGE = 'Another freelancer has already taken this job.';

/** One freelancer per job: the check and the update happen in one transaction. */
export async function takeJob(ctx: Ctx, input: { jobId: string }) {
  const actor = actorFor(ctx, 'freelancer');
  requireRole(actor, 'freelancer');
  const jobRef = ctx.db.doc(`jobs/${input.jobId}`);
  const briefRef = ctx.db.collection('briefs').doc();
  return ctx.db.runTransaction(async (tx) => {
    const snap = await tx.get(jobRef);
    const job = snap.data() as JobDoc | undefined;
    if (!job || !sameWorld(actor, job)) throw new ApiError(404, 'That job no longer exists.');
    if (job.status !== 'open') {
      if (job.freelancerId === actor.id && job.briefId)
        return { briefId: job.briefId, alreadyYours: true };
      throw new ApiError(409, TAKEN_MESSAGE);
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
      demoOwner: actor.demoOwner,
    };
    tx.set(briefRef, { ...brief, ...expiry(actor, ctx.now) });
    tx.update(jobRef, { status: 'taken', freelancerId: actor.id, briefId: briefRef.id });
    return { briefId: briefRef.id, alreadyYours: false };
  });
}
