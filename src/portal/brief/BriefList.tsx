import type { BriefDoc } from '../../../shared/flow/types';
import { useLiveQuery } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
import { myBriefsQuery } from '../queries';
import { formatDate } from '../actions';
import { AcceptedChip, BriefStatusChip, Notice, PageHead } from '../ui';

/** Freelancer: "My briefs". Client: the inbox of briefs sent to them (drafts stay hidden). */
export function BriefList() {
  const { user, isDemo, view } = useSession();
  const uid = user?.uid ?? '';
  const briefs = useLiveQuery<BriefDoc>(myBriefsQuery({ uid, isDemo }), `briefs-${uid}-${isDemo}`);
  const isClient = view === 'client';
  const shown = briefs.data
    .filter((b) => (isClient ? b.status !== 'draft' : true))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <section>
      <PageHead
        title={isClient ? 'Inbox' : 'My jobs'}
        lede={
          isClient
            ? 'Briefs freelancers sent you. Answer their questions and approve the final brief.'
            : 'Jobs you took. Open a draft to continue its brief, or a sent one to follow it.'
        }
      />
      {briefs.error && <Notice tone="error">{briefs.error}</Notice>}
      {briefs.loading ? (
        <p className="portal-loading">Loading…</p>
      ) : shown.length === 0 ? (
        <p className="portal-empty">
          {isClient
            ? 'No briefs yet. When a freelancer sends one, it appears here.'
            : 'No briefs yet. Take a job to start one.'}{' '}
          {!isClient && <a href="#/jobs">Find jobs</a>}
        </p>
      ) : (
        <ul className="portal-list">
          {shown.map((b) => (
            <li key={b.id}>
              <a
                className="portal-item card"
                href={b.status === 'draft' ? `#/briefs/${b.id}/review` : `#/briefs/${b.id}`}
              >
                <span className="portal-item-head">
                  <span className="portal-item-title">{b.title}</span>
                  <BriefStatusChip status={b.status} />
                  {!!b.acceptedAt && <AcceptedChip brief={b} />}
                </span>
                <span className="portal-item-meta">
                  {isClient ? `From ${b.freelancerName}` : `For ${b.clientName}`} · updated{' '}
                  {formatDate(b.updatedAt)}
                  {!isClient && b.status === 'draft' ? ' · continue the brief' : ''}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
