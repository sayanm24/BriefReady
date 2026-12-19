import { useEffect, useState } from 'react';
import type { BriefDoc, JobDoc } from '../../../shared/flow/types';
import { jobStages } from '../../../shared/flow/jobStages';
import { useLiveQuery } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
import { clientJobsQuery, myBriefsQuery } from '../queries';
import { formatDate } from '../actions';
import { DemoReset } from '../DemoReset';
import { EmptyState, JobStatusChip, Notice, PageHead } from '../ui';
import { clearPendingJob, readPendingJob } from './pendingJob';

export function MyJobs() {
  const { user, isDemo } = useSession();
  const uid = user?.uid ?? '';
  const jobs = useLiveQuery<JobDoc>(
    clientJobsQuery({ uid, isDemo }),
    `client-jobs-${uid}-${isDemo}`,
  );
  const briefs = useLiveQuery<BriefDoc>(myBriefsQuery({ uid, isDemo }), `briefs-${uid}-${isDemo}`);
  const sorted = [...jobs.data].sort((a, b) => b.createdAt - a.createdAt);
  // A job just posted shows at once with "Posting…" until the live list has it.
  const [pending, setPending] = useState(readPendingJob);
  const arrived = pending !== null && jobs.data.some((j) => j.id === pending.id);
  useEffect(() => {
    if (arrived) {
      clearPendingJob();
      setPending(null);
    }
  }, [arrived]);
  const posting = pending && !arrived ? pending : null;
  const sentFor = (jobId: string) =>
    briefs.data.filter((b) => b.jobId === jobId && b.status !== 'draft');

  return (
    <section>
      <PageHead
        title="My jobs"
        lede="Jobs you posted. Freelancers' briefs arrive in your inbox; accept the one you want."
      >
        <a className="btn btn-small" href="#/post">
          Post a job
        </a>
      </PageHead>
      <DemoReset />
      {jobs.error && <Notice tone="error">{jobs.error}</Notice>}
      {posting && (
        <ul className="portal-list" aria-live="polite">
          <li className="portal-item card">
            <span className="portal-item-head">
              <span className="portal-item-title">{posting.title}</span>
              <span className="chip chip-job-open">Posting…</span>
            </span>
            <span className="portal-item-text">{posting.message}</span>
          </li>
        </ul>
      )}
      {jobs.loading ? (
        posting ? null : (
          <p className="portal-loading">Loading…</p>
        )
      ) : sorted.length === 0 ? (
        posting ? null : (
          <EmptyState href="#/post" action="Post your first job">
            No jobs yet.
          </EmptyState>
        )
      ) : (
        <ul className="portal-list">
          {sorted.map((job) => {
            const sent = sentFor(job.id);
            const stages = jobStages({ takenBy: job.takenBy, briefs: sent });
            return (
              <li key={job.id} className={`portal-item card${sent.length > 0 ? ' is-link' : ''}`}>
                <span className="portal-item-head">
                  {sent.length > 0 ? (
                    <a className="portal-item-title portal-stretch" href="#/inbox">
                      {job.title}
                    </a>
                  ) : (
                    <span className="portal-item-title">{job.title}</span>
                  )}
                  {job.status === 'closed' ? (
                    <JobStatusChip status={job.status} />
                  ) : (
                    <span className="portal-stage-chips">
                      {stages.open && <span className="chip chip-job-open">Open</span>}
                      {stages.briefing > 0 && (
                        <span className="chip chip-job-taken">Briefing · {stages.briefing}</span>
                      )}
                      {stages.answering > 0 && (
                        <span className="chip chip-job-taken">
                          Waiting for your answers · {stages.answering}
                        </span>
                      )}
                      {stages.awaiting > 0 && (
                        <span className="chip chip-accepted">
                          Awaiting approval · {stages.awaiting}
                        </span>
                      )}
                      {job.status === 'taken' &&
                        !stages.briefing &&
                        !stages.awaiting &&
                        !stages.answering && <span className="chip chip-job-taken">Assigned</span>}
                    </span>
                  )}
                </span>
                <span className="portal-item-text">{job.message}</span>
                <span className="portal-item-meta">Posted {formatDate(job.createdAt)}</span>
                {sent.length > 0 && (
                  <span className="portal-item-link">
                    {job.status === 'taken' ? 'Open in inbox' : 'Compare briefs in inbox'}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
