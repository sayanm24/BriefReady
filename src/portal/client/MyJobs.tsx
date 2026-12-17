import type { JobDoc } from '../../../shared/flow/types';
import { useLiveQuery } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
import { clientJobsQuery } from '../queries';
import { formatDate } from '../actions';
import { JobStatusChip, Notice, PageHead } from '../ui';

export function MyJobs() {
  const { user, isDemo } = useSession();
  const uid = user?.uid ?? '';
  const jobs = useLiveQuery<JobDoc>(
    clientJobsQuery({ uid, isDemo }),
    `client-jobs-${uid}-${isDemo}`,
  );
  const sorted = [...jobs.data].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <section>
      <PageHead
        title="My jobs"
        lede="Jobs you posted. When a freelancer sends a brief, it appears in your inbox."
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
          {sorted.map((job) => (
            <li key={job.id} className="portal-item card">
              <span className="portal-item-head">
                <span className="portal-item-title">{job.title}</span>
                <JobStatusChip status={job.status} />
              </span>
              <span className="portal-item-text">{job.message}</span>
              <span className="portal-item-meta">
                Posted {formatDate(job.createdAt)}
                {job.status === 'taken' && ' · a freelancer is working on the brief'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
