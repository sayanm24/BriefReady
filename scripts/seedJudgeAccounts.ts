// Seeds two judge accounts (client + freelancer) and two open jobs. Idempotent.
// Usage: npx tsx scripts/seedJudgeAccounts.ts [--dry-run]
import 'dotenv/config';
import { adminAuth, db } from '../server/firebase/admin';
import type { JobDoc, Role, UserDoc } from '../shared/flow/types';

const DRY = process.argv.includes('--dry-run');
const PASSWORD = 'BriefReady@2026';

const ACCOUNTS: { email: string; name: string; role: Role }[] = [
  { email: 'client.demo@example.com', name: 'Priya Sharma', role: 'client' },
  { email: 'freelancer.demo@example.com', name: 'Arjun Mehta', role: 'freelancer' },
  // Extra testing accounts: not protected, so profile edits and Delete account can be tried on them.
  { email: 'client2.test@example.com', name: 'Rahul Verma', role: 'client' },
  { email: 'client3.test@example.com', name: 'Ananya Iyer', role: 'client' },
  { email: 'freelancer2.test@example.com', name: 'Neha Gupta', role: 'freelancer' },
  { email: 'freelancer3.test@example.com', name: 'Vikram Singh', role: 'freelancer' },
  { email: 'client4.test@example.com', name: 'Kavya Reddy', role: 'client' },
  { email: 'freelancer4.test@example.com', name: 'Rohan Das', role: 'freelancer' },
];

const JOBS = [
  {
    title: 'Website for my Kolkata cafe',
    message:
      'Hi, I run a small cafe in Kolkata near Park Street and I need a nice website. It should look modern and show our menu and some photos. Budget is around Rs 25,000 or so, maybe a little more if it is really good. I want it ready soon, before the festival season starts.',
  },
  {
    title: 'Instagram reels for my Pune yoga studio',
    message:
      'We have a yoga studio in Pune and want some engaging reels for Instagram to get more students. Need a few videos every month, nothing too fancy but they should feel calm and professional. Budget is flexible, around 15k per month. Please start as soon as possible.',
  },
];

function projectId(): string {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set; refusing to run.');
  const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  const id = (JSON.parse(text) as { project_id?: string }).project_id;
  if (!id) throw new Error('Service account has no project_id; refusing to run.');
  return id;
}

async function ensureUser(email: string, name: string): Promise<string> {
  const auth = adminAuth();
  try {
    const u = await auth.getUserByEmail(email);
    console.log(`${DRY ? '[dry] would update' : 'update'} auth user ${email} (${u.uid})`);
    if (!DRY)
      await auth.updateUser(u.uid, { password: PASSWORD, displayName: name, emailVerified: true });
    return u.uid;
  } catch (e) {
    if ((e as { code?: string }).code !== 'auth/user-not-found') throw e;
  }
  console.log(`${DRY ? '[dry] would create' : 'create'} auth user ${email}`);
  if (DRY) return `dry-${email}`;
  const u = await auth.createUser({
    email,
    password: PASSWORD,
    displayName: name,
    emailVerified: true,
  });
  return u.uid;
}

async function main() {
  console.log(`Project: ${projectId()}${DRY ? ' (dry run)' : ''}`);
  const firestore = db();
  const uids: Partial<Record<Role, string>> = {};
  for (const a of ACCOUNTS) {
    const uid = await ensureUser(a.email, a.name);
    // Sample jobs go to the first (judge) client.
    uids[a.role] ??= uid;
    const ref = firestore.doc(`users/${uid}`);
    const snap = DRY && uid.startsWith('dry-') ? null : await ref.get();
    if (snap?.exists && (snap.data() as Partial<UserDoc>).role) {
      console.log(`users/${uid} already has role ${(snap.data() as UserDoc).role}; left as is`);
      continue;
    }
    const doc: UserDoc = {
      role: a.role,
      name: a.name,
      email: a.email,
      isDemo: false,
      createdAt: Date.now(),
    };
    console.log(`${DRY ? '[dry] would set' : 'set'} users/${uid} role=${a.role}`);
    if (!DRY) await ref.set(doc);
  }

  const clientId = uids.client!;
  const existing = clientId.startsWith('dry-')
    ? null
    : await firestore.collection('jobs').where('clientId', '==', clientId).limit(1).get();
  if (existing && !existing.empty) {
    console.log('Client already has jobs; skipping job seeding.');
    return;
  }
  const now = Date.now();
  for (const [i, j] of JOBS.entries()) {
    const job: JobDoc = {
      clientId,
      clientName: 'Priya Sharma',
      title: j.title,
      message: j.message,
      status: 'open',
      freelancerId: null,
      briefId: null,
      takenBy: [],
      acceptedAt: null,
      createdAt: now - i * 1000,
      demoOwner: null,
    };
    console.log(`${DRY ? '[dry] would add' : 'add'} job "${j.title}"`);
    if (!DRY) await firestore.collection('jobs').add(job);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
