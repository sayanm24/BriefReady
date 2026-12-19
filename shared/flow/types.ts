// Shapes of the Round 3 records (Firestore documents and API payloads). Times are epoch milliseconds.
import type { CategoryId, ItemStatus, Priority } from '../categories';
import type { QuoteMatch } from '../types';
import type { Activity } from './activity';

export type Role = 'freelancer' | 'client';
export type JobStatus = 'open' | 'taken' | 'closed';
export type BriefStatus =
  'draft' | 'sent' | 'answering' | 'ready' | 'changes_requested' | 'approved' | 'declined';
export type QuestionStatus = 'open' | 'clear' | 'vague' | 'not_decided';
export type VersionReason = 'sent' | 'answers' | 'changes_requested' | 'approved';

export interface UserDoc {
  role: Role | null;
  name: string;
  email: string | null;
  isDemo: boolean;
  createdAt: number;
  seen?: { jobs?: number; inbox?: number };
  /** When the user accepted the Terms and confirmed they are 18 or older (sign-up). */
  termsAcceptedAt?: number;
  phone?: string;
  city?: string;
  company?: string;
  bio?: string;
  /** Freelancer only. */
  skills?: string[];
  /** Freelancer only. */
  portfolioUrl?: string;
}

export interface JobDoc {
  clientId: string;
  clientName: string;
  title: string;
  message: string;
  status: JobStatus;
  freelancerId: string | null;
  briefId: string | null;
  takenBy?: string[];
  acceptedAt?: number | null;
  createdAt: number;
  demoOwner: string | null;
}

/**
 * A point in a brief. `source: 'request'` points quote the original request; `source: 'answer'`
 * points quote the client's answer and settle the point named in `resolves` (if any).
 */
export interface Point {
  id: string;
  category: CategoryId;
  status: ItemStatus;
  text: string;
  quotes: QuoteMatch[];
  reason: string;
  vagueTerm?: string;
  source: 'request' | 'answer';
  questionId?: string;
  // For an answer point: the question it answers.
  topic?: string;
  resolves?: string;
}

export interface Approval {
  version: number;
  at: number;
}

export interface Approvals {
  freelancer: Approval | null;
  client: Approval | null;
}

export interface ChangeRequest {
  by: Role;
  note: string;
  at: number;
}

export interface BriefDoc {
  jobId: string | null;
  title: string;
  freelancerId: string;
  freelancerName: string;
  clientId: string;
  clientName: string;
  members: string[];
  sourceText: string;
  points: Point[];
  status: BriefStatus;
  currentVersion: number;
  approvals: Approvals;
  changeRequest: ChangeRequest | null;
  createdAt: number;
  updatedAt: number;
  lockedAt: number | null;
  sentAt?: number | null;
  acceptedAt?: number | null;
  declinedAt?: number | null;
  demoOwner: string | null;
  /** Notices for the inboxes: answers, follow-ups, approvals (newest last, capped). */
  activity?: Activity[];
}

export interface Answer {
  text: string;
  at: number;
  notDecided: boolean;
  vagueTerms: string[];
  followUp: string | null;
}

export interface QuestionDoc {
  text: string;
  why: string;
  priority: Priority;
  pointId: string | null;
  // Other points the same question settles (for example two conflicting dates).
  alsoFor: string[];
  order: number;
  status: QuestionStatus;
  answers: Answer[];
  // The freelancer chose "Continue with this as To be confirmed" for a "Not decided yet" reply.
  acceptedAsTbc: boolean;
  /** A follow-up the freelancer asked after an answer: the id of the answered question. */
  followsUp?: string;
}

export type FinalEntrySource = 'request' | 'answer' | 'tbc';

export interface FinalEntry {
  // Stable across versions: the request point the entry is about, so compare can match them.
  key: string;
  text: string;
  source: FinalEntrySource;
  quote?: string;
  // What the entry is about, as a short label: "Hosting and domain", "Languages".
  topic?: string;
  // For an answer that kept the rest of a point: what the client first wrote.
  requestQuote?: string;
  // For an answer: the question it answers.
  question?: string;
  // For an answer that settled a vague part: what changed ("about 60" → "60 products at launch").
  change?: { from: string; to: string };
}

export interface FinalSection {
  id: CategoryId;
  label: string;
  entries: FinalEntry[];
}

export interface FinalBrief {
  title: string;
  sections: FinalSection[];
}

export interface VersionQuestion {
  text: string;
  status: QuestionStatus;
  answer: string | null;
}

export interface VersionDoc {
  n: number;
  points: Point[];
  final: FinalBrief;
  questions: VersionQuestion[];
  reason: VersionReason;
  note: string | null;
  createdBy: Role;
  createdAt: number;
  /** Set when both sides approved this version: it is the final brief ("Final (version n)"). */
  approvedAt?: number | null;
}

/** The version both sides approved: marked approvedAt, or (older briefs) the "approved" snapshot. */
export function approvedVersion<T extends Pick<VersionDoc, 'n' | 'reason' | 'approvedAt'>>(
  versions: T[],
): T | undefined {
  return versions.find((v) => v.approvedAt) ?? versions.find((v) => v.reason === 'approved');
}

export const BRIEF_STATUS_LABELS: Record<BriefStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  answering: 'Answering',
  ready: 'Ready for approval',
  changes_requested: 'Changes requested',
  approved: 'Approved',
  declined: 'Closed',
};

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  open: 'Open',
  taken: 'Assigned',
  closed: 'Closed',
};
