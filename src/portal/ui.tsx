// Small shared pieces for the portal screens.
import type { ReactNode } from 'react';
import type { BriefStatus, JobStatus } from '../../shared/flow/types';
import { BRIEF_STATUS_LABELS, JOB_STATUS_LABELS } from '../../shared/flow/types';

export function Notice({
  children,
  tone = 'info',
}: {
  children: ReactNode;
  tone?: 'info' | 'error';
}) {
  return (
    <p
      className={`portal-notice portal-notice-${tone}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {children}
    </p>
  );
}

export function BriefStatusChip({ status }: { status: BriefStatus }) {
  return <span className={`chip chip-${status}`}>{BRIEF_STATUS_LABELS[status]}</span>;
}

export function JobStatusChip({ status, mine }: { status: JobStatus; mine?: boolean }) {
  return (
    <span className={`chip chip-job-${status}`}>
      {status === 'taken' && mine ? 'Taken by you' : JOB_STATUS_LABELS[status]}
    </span>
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
