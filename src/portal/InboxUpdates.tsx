// Inbox "Updates": notices from the briefs (answers, follow-ups, approvals) for this side.
import { useMemo } from 'react';
import { activityFeed } from '../../shared/flow/activity';
import type { BriefDoc, Role } from '../../shared/flow/types';
import { formatDateTime } from './actions';
import { NewChip } from './ui';

const SHOWN = 10;

export function InboxUpdates({
  briefs,
  role,
  seenBefore,
}: {
  briefs: (BriefDoc & { id: string })[];
  role: Role;
  seenBefore: number | undefined;
}) {
  const feed = useMemo(() => activityFeed(briefs, role).slice(0, SHOWN), [briefs, role]);
  if (feed.length === 0) return null;
  const fresh = feed.filter((a) => a.at > (seenBefore ?? 0)).length;
  return (
    <section className="inbox-updates" aria-labelledby="inbox-updates-title">
      <h2 id="inbox-updates-title" className="portal-subtitle">
        Updates {fresh > 0 && <span className="muted">({fresh} new)</span>}
      </h2>
      <p className="visually-hidden" aria-live="polite">
        {fresh > 0 ? `${fresh} new ${fresh === 1 ? 'update' : 'updates'}` : ''}
      </p>
      <ul className="portal-list">
        {feed.map((a) => (
          <li key={`${a.briefId}-${a.at}-${a.kind}`}>
            <a
              className={`portal-item card inbox-update inbox-update-${a.kind}`}
              href={`#/briefs/${a.briefId}`}
            >
              <span className="portal-item-head">
                <span className="portal-item-title">{a.text}</span>
                {a.at > (seenBefore ?? 0) && (
                  <span className="portal-item-chips">
                    <NewChip />
                  </span>
                )}
              </span>
              <span className="portal-item-meta">
                {a.title} · {formatDateTime(a.at)}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
