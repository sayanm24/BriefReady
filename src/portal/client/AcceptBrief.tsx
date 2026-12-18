// Client: accept one freelancer's brief for a job, after a confirm step.
// The server locks the job to that freelancer and closes every other brief for it.
import { useEffect, useRef, useState } from 'react';
import type { BriefDoc, JobDoc } from '../../../shared/flow/types';
import { callApi } from '../../firebase/api';
import { useSession } from '../../firebase/sessionContext';
import { useAction } from '../actions';

/** Accept is offered for a sent job brief that is not accepted yet, while the job is still open. */
export function canAccept(
  brief: Pick<BriefDoc, 'jobId' | 'status' | 'acceptedAt'>,
  job: Pick<JobDoc, 'status'> | null | undefined,
): boolean {
  return (
    !!brief.jobId &&
    brief.status !== 'draft' &&
    brief.status !== 'declined' &&
    !brief.acceptedAt &&
    job?.status === 'open'
  );
}

export function AcceptBrief({
  briefId,
  freelancerName,
  small,
}: {
  briefId: string;
  freelancerName: string;
  small?: boolean;
}) {
  const { actingAs } = useSession();
  const action = useAction();
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const cls = small ? 'btn btn-small' : 'btn';

  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
    else if (returnFocus.current) {
      returnFocus.current = false;
      triggerRef.current?.focus();
    }
  }, [confirming]);

  const accept = () =>
    void action.run(async () => {
      await callApi<{ jobId: string; declined: number }>('jobs/accept', { briefId, ...actingAs });
      setDone(true);
      setConfirming(false);
    });

  if (done)
    return (
      <p className="accept-done" role="status">
        You accepted {freelancerName}. Other briefs for this job are now closed.
      </p>
    );

  return (
    <div className="accept-brief">
      {confirming ? (
        <div
          className="accept-confirm"
          role="group"
          aria-label={`Confirm accepting ${freelancerName}`}
        >
          <p>
            Accept {freelancerName} for this job? Every other brief for it will be closed. This
            cannot be undone.
          </p>
          <div className="portal-actions">
            <button
              ref={confirmRef}
              type="button"
              className={cls}
              disabled={action.busy}
              onClick={accept}
            >
              {action.busy ? 'Accepting…' : 'Yes, accept'}
            </button>
            <button
              type="button"
              className={cls}
              disabled={action.busy}
              onClick={() => {
                returnFocus.current = true;
                setConfirming(false);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          className={cls}
          onClick={() => {
            action.setError(null);
            setConfirming(true);
          }}
        >
          Accept this freelancer
        </button>
      )}
      {action.error && (
        <p className="message-error" role="alert">
          {action.error}
        </p>
      )}
    </div>
  );
}
