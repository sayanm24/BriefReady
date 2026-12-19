import type { BriefDoc, JobDoc } from '../../../shared/flow/types';
import { jobStages } from '../../../shared/flow/jobStages';
import { useLiveQuery } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
import { clientJobsQuery, myBriefsQuery } from '../queries';
import { formatDate } from '../actions';
import { DemoReset } from '../DemoReset';
import { EmptyState, JobStatusChip, Notice, PageHead } from '../ui';

export function MyJobs() {
  const { user, isDemo } = useSession();
  const uid = user?.uid ?? '';
  const jobs = useLiveQuery<JobDoc>(
    clientJobsQuery({ uid, isDemo }),
    `client-jobs-${uid}-${isDemo}`,
  );
  const briefs = useLiveQuery<BriefDoc>(myBriefsQuery({ uid, isDemo }), `briefs-${uid}-${isDemo}`);
  const sorted = [...jobs.data].sort((a, b) => b.createdAt - a.createdAt);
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
      {jobs.loading ? (
        <p className="portal-loading">Loading…</p>
      ) : sorted.length === 0 ? (
        <EmptyState href="#/post" action="Post your first job">
          No jobs yet.
        </EmptyState>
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
                      {stages.awaiting > 0 && (
                        <span className="chip chip-accepted">
                          Awaiting approval · {stages.awaiting}
                        </span>
                      )}
                      {job.status === 'taken' && !stages.briefing && !stages.awaiting && (
                        <span className="chip chip-job-taken">Assigned</span>
                      )}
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
