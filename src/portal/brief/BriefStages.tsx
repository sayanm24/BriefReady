// Shared pieces of the staged brief layout (BriefPage and the printable FinalBriefPage).
import type { ReactNode } from 'react';
import type { BriefDoc, FinalBrief, FinalEntry, Role } from '../../../shared/flow/types';
import { formatDate, formatDateTime } from '../actions';

/** A framed stage heading: a small "Stage N" label above the section title. */
export function StageHead({ n, id, children }: { n: number; id: string; children: ReactNode }) {
  return (
    <div className="brief-stage-head">
      <span className="brief-stage-label">Stage {n}</span>
      <h2 id={id} className="portal-subtitle">
        {children}
      </h2>
    </div>
  );
}

/** Stage 1: who, when, which version, and the client's original request. */
export function DetailsStage({
  brief,
  view,
  approvedOn,
  version,
}: {
  brief: BriefDoc;
  view: Role;
  /** Final page: the approval date replaces the last-update time. */
  approvedOn?: string;
  version?: number;
}) {
  return (
    <section className="card portal-panel brief-stage" aria-labelledby="details-title">
      <StageHead n={1} id="details-title">
        Brief details
      </StageHead>
      <dl className="brief-details">
        {approvedOn ? (
          <>
            <div>
              <dt>Freelancer</dt>
              <dd>{brief.freelancerName}</dd>
            </div>
            <div>
              <dt>Client</dt>
              <dd>{brief.clientName}</dd>
            </div>
          </>
        ) : (
          <div>
            <dt>{view === 'freelancer' ? 'Client' : 'Freelancer'}</dt>
            <dd>{view === 'freelancer' ? brief.clientName : brief.freelancerName}</dd>
          </div>
        )}
        <div>
          <dt>Sent</dt>
          <dd>{brief.sentAt ? formatDate(brief.sentAt) : 'Not yet'}</dd>
        </div>
        <div>
          <dt>Version</dt>
          <dd>{version ?? brief.currentVersion}</dd>
        </div>
        <div>
          <dt>{approvedOn ? 'Approved by both' : 'Last update'}</dt>
          <dd>{approvedOn ?? formatDateTime(brief.updatedAt)}</dd>
        </div>
      </dl>
      {brief.sourceText && (
        <>
          <h3 className="brief-details-sub">The client&rsquo;s request</h3>
          <blockquote className="brief-details-request client-words">{brief.sourceText}</blockquote>
        </>
      )}
    </section>
  );
}

export interface SignOffStep {
  label: string;
  done: boolean;
}

/**
 * The approval checklist: every point of the brief, split into what was agreed from the request
 * (before the Q&A) and what the client's answers added (after the Q&A), then the sign-off steps.
 */
export function ApprovalChecklist({
  n,
  final,
  signOff,
}: {
  n: number;
  final: FinalBrief;
  signOff: SignOffStep[];
}) {
  const pick = (source: FinalEntry['source']) =>
    final.sections.flatMap((s) =>
      s.entries.filter((e) => e.source === source).map((e) => ({ ...e, section: s.label })),
    );
  const groups = [
    { title: 'Agreed from the request (before Q&A)', items: pick('request'), done: true },
    { title: "Added from the client's answers (after Q&A)", items: pick('answer'), done: true },
    { title: 'Still to be confirmed', items: pick('tbc'), done: false },
  ].filter((g) => g.items.length > 0);

  return (
    <section className="card portal-panel brief-stage" aria-labelledby="approval-title">
      <StageHead n={n} id="approval-title">
        Approval checklist
      </StageHead>
      {groups.map((g) => (
        <div key={g.title} className="brief-check-group">
          <h3 className="brief-details-sub">
            {g.title} <span className="muted">({g.items.length})</span>
          </h3>
          <ul className="brief-checklist">
            {g.items.map((item) => (
              <li key={`${g.title}-${item.key}`} className={g.done ? 'is-done' : 'is-tbc'}>
                <span className="brief-check-mark" aria-hidden="true">
                  {g.done ? '✓' : '?'}
                </span>
                <span>
                  <span className="brief-check-section">{item.section}:</span> {item.text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <h3 className="brief-details-sub">Sign-off</h3>
      <ul className="brief-checklist">
        {signOff.map((s) => (
          <li key={s.label} className={s.done ? 'is-done' : undefined}>
            <span className="brief-check-mark" aria-hidden="true">
              {s.done ? '✓' : ''}
            </span>
            {s.label}
            <span className="visually-hidden">{s.done ? ' (done)' : ' (not yet)'}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
