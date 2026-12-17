import type { Firestore } from 'firebase-admin/firestore';
import type { Role, UserDoc } from '../../shared/flow/types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface Ctx {
  db: Firestore;
  uid: string;
  email: string | null;
  displayName: string | null;
  user: UserDoc | null;
  now: number;
}

/** Who is acting. In demo mode one visitor plays both sides; the client side has its own id. */
export interface Actor {
  id: string;
  role: Role;
  name: string;
  demoOwner: string | null;
}

export const DEMO_TTL_MS = 24 * 60 * 60 * 1000;

export const demoClientId = (uid: string): string => `${uid}_client`;

export function actorFor(ctx: Ctx, as: Role | undefined): Actor {
  const user = ctx.user;
  if (!user || !user.role)
    throw new ApiError(403, 'Choose whether you are a freelancer or a client first.');
  if (user.isDemo) {
    return as === 'client'
      ? { id: demoClientId(ctx.uid), role: 'client', name: DEMO_CLIENT_NAME, demoOwner: ctx.uid }
      : { id: ctx.uid, role: 'freelancer', name: user.name, demoOwner: ctx.uid };
  }
  if (as && as !== user.role) throw new ApiError(403, `This account is a ${user.role} account.`);
  return { id: ctx.uid, role: user.role, name: user.name, demoOwner: null };
}

export function requireRole(actor: Actor, role: Role): void {
  if (actor.role !== role)
    throw new ApiError(
      403,
      role === 'client' ? 'Only the client can do this.' : 'Only the freelancer can do this.',
    );
}

/** Demo records only for their own visitor; real records only for real accounts. */
export function sameWorld(actor: Actor, record: { demoOwner: string | null }): boolean {
  return (record.demoOwner ?? null) === actor.demoOwner;
}

export const DEMO_CLIENT_NAME = 'Priya Sharma (demo client)';
