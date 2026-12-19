// Seeds the judge accounts and the demo accounts' three clean jobs (the same as "Reset demo"):
// one open job, one sent brief waiting for answers, one brief ready for approval. Idempotent.
// Usage: npx tsx scripts/seedJudgeAccounts.ts [--dry-run]
import 'dotenv/config';
import { adminAuth, db } from '../server/firebase/admin';
import type { Role, UserDoc } from '../shared/flow/types';
import { seedDemoAccounts } from '../server/api/judgeDemo';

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
  for (const a of ACCOUNTS) {
    const uid = await ensureUser(a.email, a.name);
    const ref = firestore.doc(`users/${uid}`);
    const snap = DRY && uid.startsWith('dry-') ? null : await ref.get();
    if (snap?.exists && (snap.data() as Partial<UserDoc>).role) {
      console.log(`users/${uid} already has role ${(snap.data() as UserDoc).role}; left as is`);
      // "Reset demo" finds the demo accounts by email.
      if (!DRY) await ref.set({ email: a.email }, { merge: true });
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

  if (DRY) {
    console.log('[dry] would reset the demo accounts and seed 3 jobs');
    return;
  }
  const seeded = await seedDemoAccounts(firestore, Date.now());
  console.log(
    `Demo accounts reset: ${seeded.jobs} jobs (open, waiting for answers, ready for approval).`,
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
