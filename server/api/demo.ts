// Demo mode: every visitor gets their own demo client and sample jobs, which expire after 24 hours.
import { Timestamp, type DocumentReference } from 'firebase-admin/firestore';
import type { JobDoc, UserDoc } from '../../shared/flow/types';
import { ApiError, DEMO_CLIENT_NAME, DEMO_TTL_MS, demoClientId, type Ctx } from './context';
import { DEMO_JOBS } from './demoJobs';

async function deleteWithChildren(ref: DocumentReference): Promise<void> {
  for (const sub of await ref.listCollections()) {
    const docs = await sub.listDocuments();
    await Promise.all(docs.map((d) => d.delete()));
  }
  await ref.delete();
}

async function clearDemoData(ctx: Ctx): Promise<void> {
  for (const collection of ['jobs', 'briefs']) {
    const snap = await ctx.db.collection(collection).where('demoOwner', '==', ctx.uid).get();
    await Promise.all(snap.docs.map((d) => deleteWithChildren(d.ref)));
  }
}

/** Creates (or recreates, for "Reset demo") the visitor's demo client and three sample jobs. */
export async function seedDemo(ctx: Ctx, isAnonymous: boolean) {
  if (ctx.user && !ctx.user.isDemo)
    throw new ApiError(400, 'Demo mode is for the demo account. Sign out to try the demo.');
  if (!ctx.user && !isAnonymous) throw new ApiError(400, 'Start the demo from the home page.');

  await clearDemoData(ctx);
  const expireAt = Timestamp.fromMillis(ctx.now + DEMO_TTL_MS);
  const clientId = demoClientId(ctx.uid);
  const freelancer: UserDoc = {
    role: 'freelancer',
    name: 'Demo freelancer',
    email: null,
    isDemo: true,
    createdAt: ctx.now,
  };
  const client: UserDoc = { ...freelancer, role: 'client', name: DEMO_CLIENT_NAME };
  const batch = ctx.db.batch();
  batch.set(ctx.db.doc(`users/${ctx.uid}`), { ...freelancer, expireAt });
  batch.set(ctx.db.doc(`users/${clientId}`), { ...client, expireAt });
  DEMO_JOBS.forEach((job, i) => {
    const doc: JobDoc = {
      clientId,
      clientName: DEMO_CLIENT_NAME,
      title: job.title,
      message: job.message,
      status: 'open',
      freelancerId: null,
      briefId: null,
      takenBy: [],
      acceptedAt: null,
      // Newest first in the list, so keep the sample order by spacing the times.
      createdAt: ctx.now - i * 60_000,
      demoOwner: ctx.uid,
    };
    batch.set(ctx.db.collection('jobs').doc(), { ...doc, expireAt });
  });
  await batch.commit();
  return { jobs: DEMO_JOBS.length };
}
