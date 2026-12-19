// Small shared pieces for the portal screens.
import type { ReactNode } from 'react';
import type { BriefDoc, BriefStatus, JobStatus } from '../../shared/flow/types';
import { BRIEF_STATUS_LABELS, JOB_STATUS_LABELS } from '../../shared/flow/types';

/** An error notice always offers "Try again" (reloads the live data), unless `retry` is false. */
export function Notice({
  children,
  tone = 'info',
  retry,
}: {
  children: ReactNode;
  tone?: 'info' | 'error';
  retry?: boolean | (() => void);
}) {
  const onRetry =
    typeof retry === 'function'
      ? retry
      : tone === 'error' && retry !== false
        ? () => window.location.reload()
        : null;
  return (
    <p
      className={`portal-notice portal-notice-${tone}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {children}
      {onRetry && (
        <>
          {' '}
          <button type="button" className="text-link notice-retry" onClick={onRetry}>
            Try again
          </button>
        </>
      )}
    </p>
  );
}

export function BriefStatusChip({ status }: { status: BriefStatus }) {
  return <span className={`chip chip-${status}`}>{BRIEF_STATUS_LABELS[status]}</span>;
}

export function JobStatusChip({ status, mine }: { status: JobStatus; mine?: boolean }) {
  return (
    <span className={`chip chip-job-${status}`}>
      {mine ? (status === 'taken' ? 'Assigned to you' : 'Taken by you') : JOB_STATUS_LABELS[status]}
    </span>
  );
}

/** Whether the client accepted this brief, or closed it by accepting another one. */
export function AcceptedChip({ brief }: { brief: Pick<BriefDoc, 'status' | 'acceptedAt'> }) {
  if (brief.acceptedAt) return <span className="chip chip-accepted">Accepted</span>;
  if (brief.status === 'declined') return <span className="chip chip-declined">Closed</span>;
  return null;
}

/** "New" marker for items that arrived after the user last looked. */
export function NewChip() {
  return <span className="chip chip-new">New</span>;
}

/** Friendly empty list: one line and one clear action. */
export function EmptyState({
  children,
  href,
  action,
}: {
  children: ReactNode;
  href: string;
  action: string;
}) {
  return (
    <div className="portal-empty portal-empty-box">
      <p>{children}</p>
      <a className="btn btn-small" href={href}>
        {action}
      </a>
    </div>
  );
}

export function PageHead({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="portal-head">
      <div>
        <h1 className="portal-title">{title}</h1>
        {lede && <p className="portal-lede">{lede}</p>}
      </div>
      {children && <div className="portal-head-actions">{children}</div>}
    </div>
  );
}
