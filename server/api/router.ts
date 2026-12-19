// One entry point for every checked write: verifies the Firebase ID token, validates the body,
// then runs the action. Used by the local Express server and the Vercel function.
import { z } from 'zod';
import { PrioritySchema, ReviewItemSchema } from '../../shared/schemas';
import type { UserDoc } from '../../shared/flow/types';
import { adminAuth, db } from '../firebase/admin';
import {
  addQuestion,
  answerQuestion,
  approveBrief,
  askFollowUp,
  continueAsTbc,
  editPoint,
  finishChanges,
  removePoint,
  requestChanges,
  sendBrief,
} from './briefs';
import { ApiError, type Ctx } from './context';
import { seedDemo } from './demo';
import { resetDemoAccounts } from './judgeDemo';
import { acceptBrief, createJob, takeJob } from './jobs';
import {
  deleteAccount,
  markSeen,
  ProfileSchema,
  RoleInputSchema,
  setRole,
  updateProfile,
} from './users';

const RoleSchema = z.enum(['freelancer', 'client']);
const id = z.string().min(1).max(128);
const BriefRef = { briefId: id };

interface Route {
  schema: z.ZodTypeAny;
  run: (ctx: Ctx, input: never, token: { anonymous: boolean }) => Promise<unknown>;
}

const route = <S extends z.ZodTypeAny>(
  schema: S,
  run: (ctx: Ctx, input: z.infer<S>, token: { anonymous: boolean }) => Promise<unknown>,
): Route => ({ schema, run: run as Route['run'] });

const ROUTES: Record<string, Route> = {
  'users/role': route(RoleInputSchema, async (ctx, input, token) => {
    if (token.anonymous) throw new ApiError(400, 'Sign up with Google or email to choose a role.');
    return setRole(ctx, input);
  }),
  'users/profile': route(ProfileSchema, (ctx, input, token) => {
    if (token.anonymous) throw new ApiError(400, 'Sign in to save your profile.');
    return updateProfile(ctx, input);
  }),
  'users/delete': route(z.object({ confirm: z.literal('DELETE') }), (ctx, _input, token) => {
    if (token.anonymous) throw new ApiError(400, 'Demo accounts cannot be deleted.');
    return deleteAccount(ctx);
  }),
  'demo/seed': route(z.object({}), (ctx, _input, token) => seedDemo(ctx, token.anonymous)),
  'demo/reset-accounts': route(
    z.object({ phase: z.enum(['clear', 'seed', 'all']).optional() }),
    (ctx, input, token) => {
      if (token.anonymous) throw new ApiError(400, 'Sign in with a demo account to reset it.');
      return resetDemoAccounts(ctx, input.phase ?? 'all');
    },
  ),
  'jobs/create': route(
    z.object({
      title: z.string().max(200),
      message: z.string(),
      as: z.literal('client').optional(),
    }),
    createJob,
  ),
  'jobs/take': route(z.object({ jobId: id }), takeJob),
  'jobs/accept': route(z.object({ ...BriefRef, as: z.literal('client').optional() }), acceptBrief),
  'users/seen': route(z.object({ what: z.enum(['jobs', 'inbox']) }), (ctx, input, token) => {
    if (token.anonymous) throw new ApiError(400, 'Sign in to save what you have seen.');
    return markSeen(ctx, input);
  }),
  'briefs/send': route(
    z.object({
      ...BriefRef,
      title: z.string().max(200),
      items: z.array(ReviewItemSchema).max(80),
      questions: z
        .array(
          z.object({
            question: z.string().max(500),
            why: z.string().max(500),
            priority: PrioritySchema,
            itemId: z.string().optional(),
            alsoFor: z.array(z.string()).optional(),
          }),
        )
        .max(40),
    }),
    sendBrief,
  ),
  'briefs/answer': route(
    z.object({
      ...BriefRef,
      questionId: id,
      text: z.string().max(2000).optional(),
      notDecided: z.boolean().optional(),
      as: RoleSchema.optional(),
    }),
    answerQuestion,
  ),
  'briefs/continue-tbc': route(z.object({ ...BriefRef, questionId: id }), continueAsTbc),
  'briefs/approve': route(
    z.object({
      ...BriefRef,
      version: z.number().int().positive().optional(),
      as: RoleSchema.optional(),
    }),
    approveBrief,
  ),
  'briefs/request-changes': route(
    z.object({
      ...BriefRef,
      note: z.string().max(1000),
      reopen: z.array(id).max(50).optional(),
      as: RoleSchema.optional(),
    }),
    requestChanges,
  ),
  'briefs/edit-point': route(
    z.object({ ...BriefRef, pointId: id, text: z.string().max(1000) }),
    editPoint,
  ),
  'briefs/remove-point': route(z.object({ ...BriefRef, pointId: id }), removePoint),
  'briefs/add-question': route(
    z.object({ ...BriefRef, text: z.string().max(500), why: z.string().max(500).optional() }),
    addQuestion,
  ),
  'briefs/follow-up': route(
    z.object({ ...BriefRef, questionId: id, text: z.string().max(500) }),
    askFollowUp,
  ),
  'briefs/finish-changes': route(z.object(BriefRef), finishChanges),
};

export interface ApiResponse {
  status: number;
  json: unknown;
}

export async function handleApi(
  path: string,
  body: unknown,
  authorization: string | undefined,
): Promise<ApiResponse> {
  const target = ROUTES[path];
  if (!target) return { status: 404, json: { error: 'Unknown action.' } };
  const token = /^Bearer (.+)$/.exec(authorization ?? '')?.[1];
  if (!token) return { status: 401, json: { error: 'Please sign in first.' } };

  try {
    const decoded = await adminAuth()
      .verifyIdToken(token)
      .catch(() => {
        throw new ApiError(401, 'Your sign-in has expired. Please sign in again.');
      });
    const input = target.schema.safeParse(body ?? {});
    if (!input.success) return { status: 400, json: { error: 'That request was not valid.' } };
    const firestore = db();
    const userSnap = await firestore.doc(`users/${decoded.uid}`).get();
    const ctx: Ctx = {
      db: firestore,
      uid: decoded.uid,
      email: decoded.email ?? null,
      displayName: typeof decoded.name === 'string' ? decoded.name : null,
      user: (userSnap.data() as UserDoc | undefined) ?? null,
      now: Date.now(),
    };
    const anonymous = decoded.firebase.sign_in_provider === 'anonymous';
    return { status: 200, json: await target.run(ctx, input.data as never, { anonymous }) };
  } catch (err) {
    if (err instanceof ApiError) return { status: err.status, json: { error: err.message } };
    console.error(`API ${path} failed`, err);
    return { status: 500, json: { error: 'Something went wrong. Please try again.' } };
  }
}
