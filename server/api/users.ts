import { FieldValue } from 'firebase-admin/firestore';
import { DEMO_ACCOUNT_EMAILS } from '../../shared/flow/demoAccounts';
import { z } from 'zod';
import { isValidPhone, isValidUrl, PROFILE_LIMITS as L } from '../../shared/flow/profile';
import type { Role, UserDoc } from '../../shared/flow/types';
import { adminAuth } from '../firebase/admin';
import { ApiError, type Ctx } from './context';

/** Shared judge accounts: anyone can sign in to them, so nobody may delete them. */
const PROTECTED_EMAILS = DEMO_ACCOUNT_EMAILS;

export const RoleInputSchema = z.object({
  role: z.enum(['freelancer', 'client']),
  name: z.string().max(80).optional(),
  acceptedTerms: z.literal(true),
  adult: z.literal(true),
});

const text = (max: number) => z.string().trim().max(max).optional();

export const ProfileSchema = z.object({
  name: z.string().trim().min(1).max(L.name),
  phone: z
    .string()
    .trim()
    .max(L.phone)
    .refine((v) => v === '' || isValidPhone(v))
    .optional(),
  city: text(L.city),
  company: text(L.company),
  bio: text(L.bio),
  skills: z.array(z.string().trim().min(1).max(L.skill)).max(L.skills).optional(),
  portfolioUrl: z
    .string()
    .trim()
    .max(L.portfolioUrl)
    .refine((v) => v === '' || isValidUrl(v))
    .optional(),
});

export type ProfileInput = z.infer<typeof ProfileSchema>;

/** Saves the role once, on the first real sign-up. It cannot be changed later from the browser. */
export async function setRole(
  ctx: Ctx,
  input: { role: Role; name?: string; acceptedTerms: true; adult: true },
) {
  if (ctx.user?.isDemo) throw new ApiError(400, 'Demo accounts already have both views.');
  if (ctx.user?.role)
    throw new ApiError(409, `This account is already a ${ctx.user.role} account.`);
  const name =
    input.name?.trim() || ctx.displayName || ctx.email?.split('@')[0] || 'BriefReady user';
  const doc: UserDoc = {
    role: input.role,
    name: name.slice(0, 80),
    email: ctx.email,
    isDemo: false,
    createdAt: ctx.now,
    termsAcceptedAt: ctx.now,
  };
  await ctx.db.doc(`users/${ctx.uid}`).set(doc);
  return { role: input.role };
}

/** Remembers when the user last opened the jobs list or the inbox (for "New" markers and badges). */
export async function markSeen(ctx: Ctx, input: { what: 'jobs' | 'inbox' }) {
  if (ctx.user?.isDemo) return { at: ctx.now };
  if (!ctx.user?.role)
    throw new ApiError(403, 'Choose whether you are a freelancer or a client first.');
  await ctx.db.doc(`users/${ctx.uid}`).update({ [`seen.${input.what}`]: ctx.now });
  return { at: ctx.now };
}

/** Updates only the profile fields of the signed-in user. Empty optional fields are removed. */
export async function updateProfile(ctx: Ctx, input: ProfileInput) {
  if (ctx.user?.isDemo) throw new ApiError(400, 'Demo accounts cannot save a profile.');
  if (ctx.email && PROTECTED_EMAILS.includes(ctx.email.toLowerCase()))
    throw new ApiError(403, "This shared demo account can't be edited.");
  if (!ctx.user?.role)
    throw new ApiError(403, 'Choose whether you are a freelancer or a client first.');
  const orDelete = (v: string | undefined) => (v ? v : FieldValue.delete());
  const update: Record<string, unknown> = {
    name: input.name,
    phone: orDelete(input.phone),
    city: orDelete(input.city),
    company: orDelete(input.company),
    bio: orDelete(input.bio),
  };
  if (ctx.user.role === 'freelancer') {
    const skills = [...new Set(input.skills ?? [])];
    update.skills = skills.length ? skills : FieldValue.delete();
    update.portfolioUrl = orDelete(input.portfolioUrl);
  }
  await ctx.db.doc(`users/${ctx.uid}`).update(update);
  return { ok: true };
}

/**
 * Deletes the account: the user's own records first (a client's jobs and the briefs on them;
 * a freelancer's briefs), then the user doc, then the sign-in itself.
 */
export async function deleteAccount(ctx: Ctx) {
  if (ctx.user?.isDemo)
    throw new ApiError(400, 'Demo accounts cannot be deleted. They expire on their own.');
  if (ctx.email && PROTECTED_EMAILS.includes(ctx.email.toLowerCase()))
    throw new ApiError(400, 'The shared judge demo accounts cannot be deleted.');
  const db = ctx.db;
  const role = ctx.user?.role ?? null;

  if (role === 'client') {
    const jobs = await db.collection('jobs').where('clientId', '==', ctx.uid).get();
    for (const job of jobs.docs) {
      const briefs = await db.collection('briefs').where('jobId', '==', job.id).get();
      await Promise.all(briefs.docs.map((b) => db.recursiveDelete(b.ref)));
      await db.recursiveDelete(job.ref);
    }
  }
  if (role === 'freelancer') {
    // Free the client's jobs: reopen the one this freelancer was accepted on, and drop them from takenBy.
    // (Other freelancers' briefs declined by that accept are left as they are: there is no inverse.)
    const [accepted, taken] = await Promise.all([
      db.collection('jobs').where('freelancerId', '==', ctx.uid).get(),
      db.collection('jobs').where('takenBy', 'array-contains', ctx.uid).get(),
    ]);
    const batch = db.batch();
    for (const job of accepted.docs)
      batch.update(job.ref, {
        status: 'open',
        freelancerId: null,
        briefId: null,
        acceptedAt: FieldValue.delete(),
        takenBy: FieldValue.arrayRemove(ctx.uid),
      });
    for (const job of taken.docs)
      if (!accepted.docs.some((a) => a.id === job.id))
        batch.update(job.ref, { takenBy: FieldValue.arrayRemove(ctx.uid) });
    await batch.commit();
  }
  const briefField = role === 'client' ? 'clientId' : 'freelancerId';
  if (role) {
    const briefs = await db.collection('briefs').where(briefField, '==', ctx.uid).get();
    await Promise.all(briefs.docs.map((b) => db.recursiveDelete(b.ref)));
  }

  await db.recursiveDelete(db.doc(`users/${ctx.uid}`));
  try {
    await adminAuth().deleteUser(ctx.uid);
  } catch (err) {
    if ((err as { code?: string }).code !== 'auth/user-not-found') throw err;
  }
  return { deleted: true };
}
