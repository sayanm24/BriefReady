// Freelancer inbox: open client jobs, newest first, with "New" on the ones posted since the last visit.
import { useMemo } from 'react';
import { isUnreadJob, takersOf } from '../../../shared/flow/jobFlow';
import type { BriefDoc, JobDoc } from '../../../shared/flow/types';
import { useLiveQuery } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
import { InboxUpdates } from '../InboxUpdates';
import { freelancerJobsQuery, myBriefsQuery } from '../queries';
import { formatDate } from '../actions';
import { useSeenOnMount } from '../useSeen';
import { EmptyState, JobStatusChip, NewChip, Notice, PageHead } from '../ui';

export function JobInbox() {
  const { user, isDemo } = useSession();
  const uid = user?.uid ?? '';
  const seenBefore = useSeenOnMount('jobs');
  const jobs = useLiveQuery<JobDoc>(freelancerJobsQuery({ uid, isDemo }), `jobs-${uid}-${isDemo}`);
  // Updates (client answers, approvals) use their own seen time.
  const updatesSeenBefore = useSeenOnMount('inbox');
  const briefs = useLiveQuery<BriefDoc>(myBriefsQuery({ uid, isDemo }), `briefs-${uid}-${isDemo}`);

  const open = useMemo(
    () => jobs.data.filter((j) => j.status === 'open').sort((a, b) => b.createdAt - a.createdAt),
    [jobs.data],
  );
  // Open jobs you haven't taken are "new"; the rest (taken by you, or assigned) list separately.
  const fresh = open.filter((j) => !takersOf(j).includes(uid));
  const took = useMemo(
    () =>
      jobs.data
        .filter((j) => takersOf(j).includes(uid) || j.freelancerId === uid)
        .sort((a, b) => b.createdAt - a.createdAt),
    [jobs.data, uid],
  );
  const newCount = fresh.filter((j) => isUnreadJob(j, uid, seenBefore)).length;
  const renderJob = (job: JobDoc & { id: string }) => {
    const mine = takersOf(job).includes(uid) || job.freelancerId === uid;
    return (
      <li key={job.id}>
        <a className="portal-item card" href={`#/jobs/${job.id}`}>
          <span className="portal-item-head">
            <span className="portal-item-title">{job.title}</span>
            <span className="portal-item-chips">
              {!mine && isUnreadJob(job, uid, seenBefore) && <NewChip />}
              <JobStatusChip status={job.status} mine={mine} />
            </span>
          </span>
          <span className="portal-item-text">{job.message}</span>
          <span className="portal-item-meta">
            {job.clientName} · posted {formatDate(job.createdAt)}
          </span>
        </a>
      </li>
    );
  };

  return (
    <section aria-label="Inbox">
      <PageHead
        title="Inbox"
        lede="Updates on your briefs, and new client jobs. Open one to read it and take it; several freelancers can send a brief."
      >
        <a className="btn btn-small" href="#/briefs">
          My jobs
        </a>
      </PageHead>
      {jobs.error && <Notice tone="error">{jobs.error}</Notice>}
      {!briefs.loading && (
        <InboxUpdates briefs={briefs.data} role="freelancer" seenBefore={updatesSeenBefore} />
      )}
      <p className="visually-hidden" aria-live="polite">
        {jobs.loading || newCount === 0 ? '' : `${newCount} new ${newCount === 1 ? 'job' : 'jobs'}`}
      </p>
      {jobs.loading ? (
        <p className="portal-loading">Loading jobs…</p>
      ) : fresh.length === 0 && took.length === 0 ? (
        <EmptyState href="#/briefs" action="Open my jobs">
          No open jobs right now. New ones appear here as clients post them.
        </EmptyState>
      ) : (
        <>
          <h2 id="inbox-new-jobs" className="portal-subtitle inbox-group-title">
            New jobs ({fresh.length})
          </h2>
          {fresh.length === 0 ? (
            <p className="portal-empty">
              No new jobs right now. New ones appear here as clients post them.
            </p>
          ) : (
            <ul className="portal-list" aria-labelledby="inbox-new-jobs">
              {fresh.map(renderJob)}
            </ul>
          )}
          {took.length > 0 && (
            <>
              <h2 id="inbox-took-jobs" className="portal-subtitle inbox-group-title">
                Jobs you took ({took.length})
              </h2>
              <ul className="portal-list" aria-labelledby="inbox-took-jobs">
                {took.map(renderJob)}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
