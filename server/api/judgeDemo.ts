// "Reset demo" for the two shared demo accounts: deletes everything they created and seeds three
// clean jobs through the real API steps, so every judge can start the journey from a known state:
//   1. an open job, 2. a sent brief waiting for the client's answers,
//   3. a brief ready for approval, with two versions to compare.
import type { DocumentReference, Firestore } from 'firebase-admin/firestore';
import { buildQuestions } from '../../shared/build/buildQuestions';
import {
  DEMO_CLIENT_EMAIL,
  DEMO_FREELANCER_EMAIL,
  isDemoAccountEmail,
} from '../../shared/flow/demoAccounts';
import type { UserDoc } from '../../shared/flow/types';
import { checkAnswer, questionKind } from '../../shared/flow/vagueAnswer';
import { trustCheck } from '../../shared/trust/trustCheck';
import { basicAnalyze } from '../basicAnalyze';
import { answerQuestion, sendBrief } from './briefs';
import { ApiError, type Ctx } from './context';
import { createJob, takeJob } from './jobs';

export const SEED_JOBS = {
  open: {
    title: 'Website for my Kolkata cafe',
    message:
      'Hi, I run Brew & Bake, a small cafe on Park Street in Kolkata. I need a website that shows our menu, ' +
      'opening hours and photos, with a form to book a table. Budget is around ₹25,000. ' +
      'I would like it live before Durga Puja.',
  },
  waiting: {
    title: 'Website for a home bakery in Pune',
    message:
      'Hi! I run Sweet Crumbs, a home bakery in Kothrud, Pune. I need a 5-page website: Home, Menu, About, ' +
      'Gallery and Contact. Customers should be able to order cakes online and pay with UPI or cards. ' +
      "Budget is ₹45,000. We want to launch before 14 February for Valentine's Day orders. " +
      'My sister will send the photos and the menu.',
  },
  ready: {
    title: 'Online store for handloom sarees',
    message:
      'We sell handloom sarees from Varanasi on Instagram. We need a Shopify store with about 60 products, ' +
      'in Hindi and English, with cash on delivery and Razorpay. Launch on 10 March. Actually 25 March is ' +
      'better, our photoshoot is on 15 March. Budget is ₹80,000 to ₹1,00,000.',
  },
} as const;

/** A clear answer a real client could give, by question type; null means "Not decided yet". */
export function sampleAnswer(question: string): string | null {
  // Each question gets its own answer, so no two lines of the final brief read the same.
  if (/\bfinal approval\b/i.test(question)) return 'I give final approval, Priya Sharma.';
  const kind = questionKind(question);
  const option = /\b([A-Z][\w-]+|[a-z]+)\s+or\s+/.exec(question)?.[1];
  const text =
    kind === 'date'
      ? 'Launch on 25 March 2027, after the photoshoot on 15 March.'
      : kind === 'money'
        ? 'Our budget is ₹90,000 in total.'
        : kind === 'count'
          ? '60 products at launch.'
          : kind === 'who'
            ? 'My brother Rohan will update products.'
            : kind === 'examples'
              ? 'FabIndia and Taneira, for the clean product pages.'
              : kind === 'yesno'
                ? 'Yes, please include it.'
                : kind === 'choice' && option
                  ? `${option}, please.`
                  : null;
  return text && checkAnswer(question, text).clear ? text : null;
}

/** Every doc to delete: the doc and the docs of its subcollections (questions, versions). */
async function withChildren(ref: DocumentReference): Promise<DocumentReference[]> {
  const subs = await ref.listCollections();
  const children = await Promise.all(subs.map((sub) => sub.listDocuments()));
  return [...children.flat(), ref];
}

/** Deletes in write batches (up to 500 writes each) instead of one request per doc. */
async function deleteAll(db: Firestore, refs: DocumentReference[]): Promise<void> {
  const commits: Promise<unknown>[] = [];
  for (let k = 0; k < refs.length; k += 450) {
    const batch = db.batch();
    for (const ref of refs.slice(k, k + 450)) batch.delete(ref);
    commits.push(batch.commit());
  }
  await Promise.all(commits);
}

async function demoUser(db: Firestore, email: string): Promise<{ uid: string; user: UserDoc }> {
  const snap = await db.collection('users').where('email', '==', email).limit(1).get();
  const doc = snap.docs[0];
  if (!doc)
    throw new ApiError(
      409,
      'The demo accounts are not set up on this server yet. Run "npm run seed:judges" first.',
    );
  return { uid: doc.id, user: doc.data() as UserDoc };
}

async function demoUsers(db: Firestore) {
  const [client, freelancer] = await Promise.all([
    demoUser(db, DEMO_CLIENT_EMAIL),
    demoUser(db, DEMO_FREELANCER_EMAIL),
  ]);
  return { client, freelancer };
}

/** Step 1 of Reset demo: deletes the demo accounts' jobs and briefs. */
export async function clearDemoAccounts(db: Firestore): Promise<{ deleted: number }> {
  const { client, freelancer } = await demoUsers(db);
  const old = await Promise.all([
    db.collection('jobs').where('clientId', '==', client.uid).get(),
    db.collection('briefs').where('clientId', '==', client.uid).get(),
    db.collection('briefs').where('freelancerId', '==', freelancer.uid).get(),
  ]);
  const tops = new Map(old.flatMap((s) => s.docs).map((d) => [d.ref.path, d.ref]));
  const refs = (await Promise.all([...tops.values()].map(withChildren))).flat();
  await deleteAll(db, refs);
  return { deleted: tops.size };
}

/** Step 2 of Reset demo: seeds the three clean jobs through the real API steps. */
export async function seedDemoJobs(db: Firestore, start: number) {
  const { client, freelancer } = await demoUsers(db);
  // Each job gets its own time window: the ready brief oldest, the open job newest (at the top of
  // the lists).
  const clock = (base: number) => {
    let now = base;
    return (who: typeof client): Ctx => {
      now += 1000;
      return {
        db,
        uid: who.uid,
        email: who.user.email,
        displayName: who.user.name,
        user: who.user,
        now,
      };
    };
  };

  const sendOn = async (job: { title: string; message: string }, as: ReturnType<typeof clock>) => {
    const { jobId } = await createJob(as(client), job);
    const { briefId } = await takeJob(as(freelancer), { jobId });
    const checked = trustCheck(job.message, basicAnalyze(job.message));
    const questions = buildQuestions({ ...checked, mode: 'basic', cached: false }, job.message);
    await sendBrief(as(freelancer), { briefId, title: job.title, items: checked.items, questions });
    return briefId;
  };

  const ready = async () => {
    const as = clock(start);
    const readyId = await sendOn(SEED_JOBS.ready, as);
    const qs = await db.collection(`briefs/${readyId}/questions`).orderBy('order').get();
    // One brief: its answers go one after another (each is a transaction on the same brief).
    for (const q of qs.docs) {
      const text = sampleAnswer(String(q.get('text')));
      await answerQuestion(as(client), {
        briefId: readyId,
        questionId: q.id,
        ...(text ? { text } : { notDecided: true }),
      });
    }
    return readyId;
  };
  // One after another on purpose: transactions that send or answer briefs read the questions
  // collection, and run side by side they wait on each other (measured: about 60 ms per send alone,
  // 3 to 5 s each when two run together).
  const readyId = await ready();
  const waitingId = await sendOn(SEED_JOBS.waiting, clock(start + 15_000));
  await createJob(clock(start + 25_000)(client), SEED_JOBS.open);
  return { jobs: 3, waiting: waitingId, ready: readyId };
}

/** Deletes the demo accounts' jobs and briefs, then seeds the three clean jobs. */
export async function seedDemoAccounts(db: Firestore, start: number) {
  await clearDemoAccounts(db);
  return seedDemoJobs(db, start);
}

export type ResetPhase = 'clear' | 'seed' | 'all';

type Seeded = Awaited<ReturnType<typeof seedDemoJobs>>;

/** API: only the two demo accounts may reset their shared demo data. */
export async function resetDemoAccounts(ctx: Ctx, phase: 'clear'): Promise<{ deleted: number }>;
export async function resetDemoAccounts(ctx: Ctx, phase?: 'seed' | 'all'): Promise<Seeded>;
export async function resetDemoAccounts(
  ctx: Ctx,
  phase?: ResetPhase,
): Promise<Seeded | { deleted: number }>;
export async function resetDemoAccounts(
  ctx: Ctx,
  phase: ResetPhase = 'all',
): Promise<Seeded | { deleted: number }> {
  if (!isDemoAccountEmail(ctx.email))
    throw new ApiError(403, 'Reset demo is only for the two demo accounts.');
  if (phase === 'clear') return clearDemoAccounts(ctx.db);
  if (phase === 'seed') return seedDemoJobs(ctx.db, ctx.now);
  return seedDemoAccounts(ctx.db, ctx.now);
}
