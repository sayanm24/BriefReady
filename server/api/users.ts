import type { Role, UserDoc } from '../../shared/flow/types';
import { ApiError, type Ctx } from './context';

/** Saves the role once, on the first real sign-up. It cannot be changed later from the browser. */
export async function setRole(ctx: Ctx, input: { role: Role; name?: string }) {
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
