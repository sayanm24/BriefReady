// Pure rules for jobs taken by several freelancers and accepted by the client.
import { FlowError } from './approvals';
import type { BriefDoc, JobDoc } from './types';

export const ASSIGNED_MESSAGE = 'This job has been given to another freelancer.';

/** Every freelancer who took the job. Legacy jobs only have `freelancerId`. */
export function takersOf(job: Pick<JobDoc, 'takenBy' | 'freelancerId'>): string[] {
  return job.takenBy ?? (job.freelancerId ? [job.freelancerId] : []);
}

export type TakeDecision =
  { kind: 'create' } | { kind: 'existing'; briefId: string } | { kind: 'refuse'; message: string };

export function takeDecision(
  job: JobDoc,
  uid: string,
  existingBriefId: string | null,
): TakeDecision {
  if (existingBriefId) return { kind: 'existing', briefId: existingBriefId };
  if (job.status === 'open') return { kind: 'create' };
  if (job.freelancerId === uid && job.briefId) return { kind: 'existing', briefId: job.briefId };
  return { kind: 'refuse', message: ASSIGNED_MESSAGE };
}

export interface AcceptPlan {
  declineIds: string[];
}

type WithId = BriefDoc & { id: string };

export function acceptPlan(job: JobDoc, brief: WithId, siblings: WithId[]): AcceptPlan {
  if (brief.status === 'draft')
    throw new FlowError('Wait until the freelancer has sent this brief.');
  if (brief.status === 'declined')
    throw new FlowError('This brief was closed: the client chose another freelancer.');
  if (job.status !== 'open') {
    if (job.briefId === brief.id) return { declineIds: [] };
    throw new FlowError('You already accepted a freelancer for this job.');
  }
  return {
    declineIds: siblings
      .filter((s) => s.id !== brief.id && s.status !== 'approved' && s.status !== 'declined')
      .map((s) => s.id),
  };
}

export function isUnreadJob(job: JobDoc, uid: string, seenAt: number | undefined): boolean {
  return job.status === 'open' && !takersOf(job).includes(uid) && job.createdAt > (seenAt ?? 0);
}

export function isUnreadBrief(
  b: Pick<BriefDoc, 'status' | 'sentAt' | 'updatedAt'>,
  seenAt: number | undefined,
): boolean {
  // Only briefs actually sent count: a never-sent draft declined by an accept has no sentAt.
  // Older briefs without sentAt count as read, so the client's own edits never look new.
  return b.status !== 'draft' && b.sentAt != null && b.sentAt > (seenAt ?? 0);
}

export type ApprovalsTab = 'approved' | 'pending';

export function approvalsTab(
  b: Pick<BriefDoc, 'status'> & Partial<Pick<BriefDoc, 'approvals' | 'currentVersion'>>,
): ApprovalsTab | null {
  if (b.status === 'approved') return 'approved';
  // The client approved this version and waits for the freelancer: it is approved on their side.
  if (b.approvals?.client && b.approvals.client.version === b.currentVersion) return 'approved';
  if (b.status === 'draft' || b.status === 'declined') return null;
  return 'pending';
}
