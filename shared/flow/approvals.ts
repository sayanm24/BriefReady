// Approval rules: both sides approve the same version, then the brief locks. Any change after an
// approval clears it.
import type { Approvals, BriefDoc, BriefStatus, QuestionDoc, Role } from './types';
import { allQuestionsSettled } from './finalBrief';

export const NO_APPROVALS: Approvals = { freelancer: null, client: null };

export class FlowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FlowError';
  }
}

export function hasAnyApproval(approvals: Approvals): boolean {
  return approvals.freelancer !== null || approvals.client !== null;
}

/** Approvals to store after the brief changed: always cleared, so nobody approves unseen changes. */
export function approvalsAfterChange(): Approvals {
  return { ...NO_APPROVALS };
}

/** Status once the client's answers change: ready for approval only when every question is settled. */
export function statusAfterAnswers(questions: QuestionDoc[]): BriefStatus {
  return allQuestionsSettled(questions) ? 'ready' : 'answering';
}

export function assertNotLocked(brief: Pick<BriefDoc, 'status'>): void {
  if (brief.status === 'approved')
    throw new FlowError('This brief is approved and locked. It can no longer change.');
  if (brief.status === 'declined')
    throw new FlowError('This brief was closed: the client chose another freelancer.');
}

export interface ApprovalResult {
  approvals: Approvals;
  locked: boolean;
  /** This side had already approved this version: nothing to write (a double click). */
  unchanged?: boolean;
}

/**
 * Records one side's approval of the current version; locks when both approved that version.
 * `version` is the version the person was looking at: approving an older one is rejected.
 */
export function applyApproval(
  brief: Pick<BriefDoc, 'status' | 'currentVersion' | 'approvals'>,
  side: Role,
  now: number,
  version?: number,
): ApprovalResult {
  // A repeat click after the brief locked, or on a version already approved: no change, no error.
  if (brief.status === 'approved')
    return { approvals: brief.approvals, locked: true, unchanged: true };
  assertNotLocked(brief);
  if (version !== undefined && version !== brief.currentVersion)
    throw new FlowError(
      `This brief has changed since you opened it: it is now version ${brief.currentVersion}. Review it, then approve again.`,
    );
  if (brief.status !== 'ready')
    throw new FlowError(
      'The brief can be approved once every question is answered clearly or marked "Not decided yet".',
    );
  if (brief.approvals[side]?.version === brief.currentVersion)
    return { approvals: brief.approvals, locked: false, unchanged: true };
  const approvals: Approvals = {
    ...brief.approvals,
    [side]: { version: brief.currentVersion, at: now },
  };
  const { freelancer, client } = approvals;
  const locked =
    freelancer !== null &&
    client !== null &&
    freelancer.version === brief.currentVersion &&
    client.version === brief.currentVersion;
  return { approvals, locked };
}

/** Who still has to approve the current version. */
export function waitingFor(brief: Pick<BriefDoc, 'currentVersion' | 'approvals'>): Role[] {
  return (['freelancer', 'client'] as const).filter(
    (side) => brief.approvals[side]?.version !== brief.currentVersion,
  );
}
