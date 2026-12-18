// Live stage counts for one client job: who is still drafting, and whose brief awaits the client.
import type { BriefStatus } from './types';

export interface JobStageInput {
  takenBy?: string[];
  /** Briefs of this job the client can read (drafts are ignored). */
  briefs: { freelancerId: string; status: BriefStatus }[];
}

export interface JobStages {
  /** Freelancers who took the job but have not sent a brief yet. */
  briefing: number;
  /** Briefs sent and still waiting for answers or approval. */
  awaiting: number;
  /** No one has taken the job. */
  open: boolean;
}

export function jobStages({ takenBy = [], briefs }: JobStageInput): JobStages {
  const sent = briefs.filter((b) => b.status !== 'draft');
  const senders = new Set(sent.map((b) => b.freelancerId));
  const drafting = new Set(takenBy.filter((id) => !senders.has(id)));
  const awaiting = sent.filter((b) => b.status !== 'declined' && b.status !== 'approved').length;
  return {
    briefing: drafting.size,
    awaiting,
    open: takenBy.length === 0 && sent.length === 0,
  };
}
