import type { BriefDoc, JobDoc } from '../../../shared/flow/types';
import { useLiveQuery } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
import { clientJobsQuery, myBriefsQuery } from '../queries';
import { formatDate } from '../actions';
import { JobStatusChip, Notice, PageHead } from '../ui';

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
  const assignedName = (job: JobDoc) =>
    job.briefId ? briefs.data.find((b) => b.id === job.briefId)?.freelancerName : undefined;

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
      {jobs.error && <Notice tone="error">{jobs.error}</Notice>}
      {jobs.loading ? (
        <p className="portal-loading">Loading…</p>
      ) : sorted.length === 0 ? (
        <p className="portal-empty">You have not posted a job yet.</p>
      ) : (
        <ul className="portal-list">
          {sorted.map((job) => {
            const sent = sentFor(job.id);
            const name = assignedName(job);
            return (
              <li key={job.id} className="portal-item card">
                <span className="portal-item-head">
                  <span className="portal-item-title">{job.title}</span>
                  <JobStatusChip status={job.status} />
                </span>
                <span className="portal-item-text">{job.message}</span>
                <span className="portal-item-meta">
                  Posted {formatDate(job.createdAt)}
                  {job.status === 'taken'
                    ? ` · assigned to ${name ?? 'a freelancer'}`
                    : briefs.loading
                      ? ''
                      : ` · ${sent.length === 0 ? 'no briefs yet' : `${sent.length} ${sent.length === 1 ? 'brief' : 'briefs'} received`}`}
                </span>
                {sent.length > 0 && (
                  <a className="portal-item-link" href="#/inbox">
                    {job.status === 'taken' ? 'Open in inbox' : 'Compare briefs in inbox'}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
