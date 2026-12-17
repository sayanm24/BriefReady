import type { JobDoc } from '../../../shared/flow/types';
import { callApi } from '../../firebase/api';
import { useLiveDoc } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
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
        This job is not available. Another freelancer may have taken it.{' '}
        <a href="#/jobs">Back to jobs</a>
      </Notice>
    );
  const j = job.data;
  const mine = j.freelancerId === user?.uid;

  const onTake = () =>
    take.run(async () => {
      const res = await callApi<{ briefId: string }>('jobs/take', { jobId });
      navigate(`/briefs/${res.briefId}/review`);
    });

  return (
    <section aria-labelledby="job-title">
      <p className="portal-back">
        <a href="#/jobs">
          <span aria-hidden="true">←</span> All jobs
        </a>
      </p>
      <PageHead title={j.title} lede={`${j.clientName} · posted ${formatDate(j.createdAt)}`}>
        <JobStatusChip status={j.status} mine={mine} />
      </PageHead>
      <div className="card portal-message">
        <h2 className="portal-subtitle">Client&rsquo;s message</h2>
        <p className="client-words portal-message-text">{j.message}</p>
      </div>
      <div className="portal-actions">
        {j.status === 'open' && (
          <button type="button" className="btn" onClick={() => void onTake()} disabled={take.busy}>
            {take.busy ? 'Taking…' : 'Take this job'}
          </button>
        )}
        {mine && j.briefId && (
          <a className="btn" href={`#/briefs/${j.briefId}`}>
            Open the brief
          </a>
        )}
        {j.status !== 'open' && !mine && (
          <Notice>Another freelancer has already taken this job.</Notice>
        )}
      </div>
      {take.error && <Notice tone="error">{take.error}</Notice>}
    </section>
  );
}
