// Client approvals: briefs split into Approved / Not approved tabs (same tab look as the workspace).
import { useRef, useState, type KeyboardEvent } from 'react';
import { approvalsTab, type ApprovalsTab } from '../../../shared/flow/jobFlow';
import type { BriefDoc } from '../../../shared/flow/types';
import { useLiveQuery } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
import { myBriefsQuery } from '../queries';
import { formatDate } from '../actions';
import { AcceptedChip, BriefStatusChip, EmptyState, Notice, PageHead } from '../ui';

const TABS: { id: ApprovalsTab; label: string; empty: string; href: string; action: string }[] = [
  {
    id: 'approved',
    label: 'Approved',
    empty: 'No approved briefs yet.',
    href: '#/inbox',
    action: 'Open inbox',
  },
  {
    id: 'pending',
    label: 'Not approved',
    empty: 'Nothing is waiting for approval.',
    href: '#/my-jobs',
    action: 'See my jobs',
  },
];

export function Approvals() {
  const { user, isDemo } = useSession();
  const uid = user?.uid ?? '';
  const briefs = useLiveQuery<BriefDoc>(myBriefsQuery({ uid, isDemo }), `briefs-${uid}-${isDemo}`);
  const [tab, setTab] = useState<ApprovalsTab>('pending');
  const tabRefs = useRef(new Map<ApprovalsTab, HTMLButtonElement>());

  const sorted = [...briefs.data].sort((a, b) => b.updatedAt - a.updatedAt);
  const byTab = (id: ApprovalsTab) => sorted.filter((b) => approvalsTab(b) === id);

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let next = -1;
    if (e.key === 'ArrowRight') next = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    setTab(TABS[next]!.id);
    tabRefs.current.get(TABS[next]!.id)?.focus();
  };

  return (
    <section aria-label="Approvals">
      <PageHead
        title="Approvals"
        lede="Briefs you approved, and the ones still waiting for your answers or approval."
      />
      {briefs.error && <Notice tone="error">{briefs.error}</Notice>}
      {briefs.loading ? (
        <p className="portal-loading">Loading…</p>
      ) : (
        <div className="approvals card">
          <div className="ws-tabs" role="tablist" aria-label="Approval status">
            {TABS.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => {
                  if (el) tabRefs.current.set(t.id, el);
                  else tabRefs.current.delete(t.id);
                }}
                type="button"
                role="tab"
                id={`approvals-tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`approvals-panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                className={`ws-tab${tab === t.id ? ' is-active' : ''}`}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                {t.label}
                <span className="ws-tab-count">{byTab(t.id).length}</span>
              </button>
            ))}
          </div>
          {TABS.map((t) => {
            const items = byTab(t.id);
            return (
              <div
                key={t.id}
                role="tabpanel"
                id={`approvals-panel-${t.id}`}
                aria-labelledby={`approvals-tab-${t.id}`}
                className="ws-tabpanel"
                hidden={tab !== t.id}
                tabIndex={0}
              >
                {items.length === 0 ? (
                  <EmptyState href={t.href} action={t.action}>
                    {t.empty}
                  </EmptyState>
                ) : (
                  <ul className="portal-list">
                    {items.map((b) => (
                      <li key={b.id}>
                        <a className="portal-item card" href={`#/briefs/${b.id}`}>
                          <span className="portal-item-head">
                            <span className="portal-item-title">{b.title}</span>
                            <span className="portal-item-chips">
                              <BriefStatusChip status={b.status} />
                              <AcceptedChip brief={b} />
                            </span>
                          </span>
                          <span className="portal-item-meta">
                            From {b.freelancerName} ·{' '}
                            {t.id === 'approved'
                              ? `approved ${formatDate(b.lockedAt ?? b.updatedAt)}`
                              : `updated ${formatDate(b.updatedAt)}`}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
