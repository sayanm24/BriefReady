import type { JobDoc } from '../../../shared/flow/types';
import { callApi } from '../../firebase/api';
import { useLiveDoc } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
import { ASSIGNED_MESSAGE, takersOf } from '../../../shared/flow/jobFlow';
import { jobRef } from '../queries';
import { navigate } from '../router';
import { formatDate, useAction } from '../actions';
import { JobStatusChip, Notice, PageHead } from '../ui';

export function JobDetail({ jobId }: { jobId: string }) {
  const { user } = useSession();
  const job = useLiveDoc<JobDoc>(jobRef(jobId), jobId);
  const take = useAction();

  if (job.loading) return <p className="portal-loading">Loading job…</p>;
  if (!job.data)
    return (
      <Notice tone="error">
        This job is not available. The client may have given it to another freelancer.{' '}
        <a href="#/jobs">Back to jobs</a>
      </Notice>
    );
  const j = job.data;
  const uid = user?.uid ?? '';
  const tookIt = takersOf(j).includes(uid);
  const assignedToMe = j.status === 'taken' && j.freelancerId === uid;
  const assignedElsewhere = j.status !== 'open' && !assignedToMe;

  const onTake = () =>
    take.run(async () => {
      // Taking again is safe: the server hands back the brief this freelancer already has.
      const res = await callApi<{ briefId: string; alreadyYours: boolean; draft?: boolean }>(
        'jobs/take',
        { jobId },
      );
      navigate(
        res.alreadyYours && !res.draft ? `/briefs/${res.briefId}` : `/briefs/${res.briefId}/review`,
      );
    });

  return (
    <section aria-labelledby="job-title">
      <p className="portal-back">
        <a href="#/jobs">
          <span aria-hidden="true">←</span> All jobs
        </a>
      </p>
      <PageHead title={j.title} lede={`${j.clientName} · posted ${formatDate(j.createdAt)}`}>
        <JobStatusChip status={j.status} mine={tookIt || assignedToMe} />
      </PageHead>
      <div className="card portal-message">
        <h2 className="portal-subtitle">Client&rsquo;s message</h2>
        <p className="client-words portal-message-text">{j.message}</p>
      </div>
      <div className="portal-actions">
        {j.status === 'open' && !tookIt && (
          <button type="button" className="btn" onClick={() => void onTake()} disabled={take.busy}>
            {take.busy ? 'Taking…' : 'Take this job'}
          </button>
        )}
        {j.status === 'open' && tookIt && (
          <button type="button" className="btn" onClick={() => void onTake()} disabled={take.busy}>
            {take.busy ? 'Opening…' : 'Open your brief'}
          </button>
        )}
        {assignedToMe && j.briefId && (
          <a className="btn" href={`#/briefs/${j.briefId}`}>
            Open your brief
          </a>
        )}
        {j.status === 'open' && !tookIt && takersOf(j).length > 0 && (
          <Notice>
            {takersOf(j).length === 1
              ? 'One freelancer has'
              : `${takersOf(j).length} freelancers have`}{' '}
            already taken this job. You can still send your own brief; the client picks one.
          </Notice>
        )}
        {assignedElsewhere && <Notice>{ASSIGNED_MESSAGE}</Notice>}
      </div>
      {take.error && <Notice tone="error">{take.error}</Notice>}
    </section>
  );
}
