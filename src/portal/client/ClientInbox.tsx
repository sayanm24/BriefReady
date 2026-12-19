// Client inbox: every brief freelancers sent for the client's jobs, grouped by job, newest first.
import { useMemo } from 'react';
import { isUnreadBrief } from '../../../shared/flow/jobFlow';
import type { BriefDoc, JobDoc } from '../../../shared/flow/types';
import { useLiveQuery } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
import { clientJobsQuery, myBriefsQuery } from '../queries';
import { formatDate } from '../actions';
import { useSeenOnMount } from '../useSeen';
import {
  AcceptedChip,
  BriefStatusChip,
  EmptyState,
  JobStatusChip,
  NewChip,
  Notice,
  PageHead,
} from '../ui';
import { InboxUpdates } from '../InboxUpdates';
import { AcceptBrief, canAccept } from './AcceptBrief';

type Brief = BriefDoc & { id: string };
type Job = JobDoc & { id: string };

const sentTime = (b: BriefDoc) => b.sentAt ?? b.updatedAt;

export function ClientInbox() {
  const { user, isDemo } = useSession();
  const uid = user?.uid ?? '';
  const who = { uid, isDemo };
  const seenBefore = useSeenOnMount('inbox');
  const briefs = useLiveQuery<BriefDoc>(myBriefsQuery(who), `briefs-${uid}-${isDemo}`);
  const jobs = useLiveQuery<JobDoc>(clientJobsQuery(who), `client-jobs-${uid}-${isDemo}`);

  const groups = useMemo(() => {
    const jobById = new Map<string, Job>(jobs.data.map((j) => [j.id, j]));
    const byKey = new Map<
      string,
      { key: string; title: string; job: Job | null; items: Brief[] }
    >();
    for (const b of briefs.data) {
      // Drafts, and drafts declined before they were ever sent, never reached the client.
      if (b.status === 'draft' || (b.status === 'declined' && !b.sentAt)) continue;
      const key = b.jobId ?? `brief-${b.id}`;
      const job = b.jobId ? (jobById.get(b.jobId) ?? null) : null;
      const group = byKey.get(key) ?? { key, title: job?.title ?? b.title, job, items: [] };
      group.items.push(b);
      byKey.set(key, group);
    }
    const list = [...byKey.values()];
    for (const g of list) g.items.sort((a, b) => sentTime(b) - sentTime(a));
    return list.sort((a, b) => sentTime(b.items[0]!) - sentTime(a.items[0]!));
  }, [briefs.data, jobs.data]);

  const newCount = groups.reduce(
    (n, g) => n + g.items.filter((b) => isUnreadBrief(b, seenBefore)).length,
    0,
  );
  const loading = briefs.loading || jobs.loading;

  return (
    <section aria-label="Inbox">
      <PageHead
        title="Inbox"
        lede="Briefs freelancers sent for your jobs. Open one to answer its questions, then accept the freelancer you want."
      />
      {(briefs.error || jobs.error) && <Notice tone="error">{briefs.error ?? jobs.error}</Notice>}
      <p className="visually-hidden" aria-live="polite">
        {loading
          ? ''
          : newCount > 0
            ? `${newCount} new ${newCount === 1 ? 'brief' : 'briefs'}`
            : ''}
      </p>
      {!loading && <InboxUpdates briefs={briefs.data} role="client" seenBefore={seenBefore} />}
      {loading ? (
        <p className="portal-loading">Loading…</p>
      ) : groups.length === 0 ? (
        <EmptyState href="#/my-jobs" action="See my jobs">
          No briefs yet. Freelancers' briefs for your jobs appear here.
        </EmptyState>
      ) : (
        groups.map((g) => (
          <section key={g.key} className="inbox-group" aria-labelledby={`inbox-${g.key}`}>
            <h2 id={`inbox-${g.key}`} className="portal-subtitle inbox-group-title">
              {g.title} {g.job && <JobStatusChip status={g.job.status} />}{' '}
              <span className="muted">
                ({g.items.length} {g.items.length === 1 ? 'brief' : 'briefs'})
              </span>
            </h2>
            <ul className="portal-list">
              {g.items.map((b) => (
                <li key={b.id} className="portal-item card is-link">
                  <span className="portal-item-head">
                    <a className="portal-item-title portal-stretch" href={`#/briefs/${b.id}`}>
                      {b.freelancerName}
                      <span className="visually-hidden">: {b.title}</span>
                    </a>
                    <span className="portal-item-chips">
                      {isUnreadBrief(b, seenBefore) && <NewChip />}
                      <BriefStatusChip status={b.status} />
                      <AcceptedChip brief={b} />
                    </span>
                  </span>
                  <span className="portal-item-meta">
                    {b.title} · sent {formatDate(sentTime(b))}
                  </span>
                  {canAccept(b, g.job) && (
                    <div className="portal-above">
                      <AcceptBrief briefId={b.id} freelancerName={b.freelancerName} small />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </section>
  );
}
