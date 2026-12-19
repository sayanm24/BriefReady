// The locked final brief, shown in both panels, with Markdown and PDF downloads.
import { useEffect } from 'react';
import { briefFileName, finalBriefMarkdown } from '../../../shared/flow/finalMarkdown';
import { approvedVersion } from '../../../shared/flow/types';
import { useSession } from '../../firebase/sessionContext';
import { formatDate } from '../actions';
import { Notice, PageHead } from '../ui';
import { ApprovalChecklist, DetailsStage, StageHead } from './BriefStages';
import { FinalBriefView } from './FinalBriefView';
import { QuestionStatusTag } from './QuestionStatusTag';
import { download, PRINT_ON_OPEN_KEY } from './finalDownload';
import { useBrief } from './useBrief';

export function FinalBriefPage({ briefId }: { briefId: string }) {
  const { view } = useSession();
  const { brief, versions, loading, error } = useBrief(briefId);
  // The approved snapshot is the record of what both sides approved.
  const finalVersion = approvedVersion(versions);
  const ready = brief?.status === 'approved' && !!finalVersion;
  useEffect(() => {
    if (!ready) return;
    let wanted = false;
    try {
      wanted = sessionStorage.getItem(PRINT_ON_OPEN_KEY) === briefId;
      sessionStorage.removeItem(PRINT_ON_OPEN_KEY);
    } catch {
      // Storage blocked: the person uses the Print / Save as PDF button on this page instead.
    }
    if (!wanted) return;
    const t = window.setTimeout(() => window.print(), 300);
    return () => window.clearTimeout(t);
  }, [ready, briefId]);

  if (loading) return <p className="portal-loading">Loading…</p>;
  if (!brief) return <Notice tone="error">{error ?? 'That brief was not found.'}</Notice>;
  if (brief.status !== 'approved' || !finalVersion)
    return (
      <Notice>
        This brief is not approved by both sides yet.{' '}
        <a href={`#/briefs/${briefId}`}>Back to the brief</a>
      </Notice>
    );

  const final = finalVersion.final;
  const approvedOn = formatDate(brief.lockedAt ?? finalVersion.createdAt);
  const markdown = () =>
    download(
      briefFileName(final.title, 'md'),
      finalBriefMarkdown(final, {
        freelancer: brief.freelancerName,
        client: brief.clientName,
        approvedOn,
        version: finalVersion.n,
      }),
      'text/markdown',
    );

  return (
    <section className="final-page">
      <p className="portal-back no-print">
        <a href={`#/briefs/${briefId}`}>
          <span aria-hidden="true">←</span> Back to the brief
        </a>
      </p>
      <div className="final-banner" role="status">
        <span aria-hidden="true">🔒</span> Approved by both on {approvedOn}. Locked at version{' '}
        {finalVersion.n}.
      </div>
      <PageHead
        title={final.title}
        lede={view === 'client' ? `Prepared by ${brief.freelancerName}` : `For ${brief.clientName}`}
      >
        <div className="portal-actions no-print">
          <button type="button" className="btn btn-small" onClick={markdown}>
            Download Markdown
          </button>
          <button type="button" className="btn btn-small" onClick={() => window.print()}>
            Print / Save as PDF
          </button>
        </div>
      </PageHead>
      <p className="muted no-print">
        For the PDF, choose &ldquo;Save as PDF&rdquo; in the print window.
      </p>
      <div className="brief-stages">
        <DetailsStage
          brief={brief}
          view={view ?? 'client'}
          approvedOn={approvedOn}
          version={finalVersion.n}
        />
        <section className="card portal-panel brief-stage" aria-labelledby="final-brief-title">
          <StageHead n={2} id="final-brief-title">
            Agreed brief
          </StageHead>
          <FinalBriefView brief={final} headingLevel={3} />
        </section>
        {finalVersion.questions.length > 0 && (
          <section className="card portal-panel brief-stage" aria-labelledby="final-qa-title">
            <StageHead n={3} id="final-qa-title">
              Questions and answers
            </StageHead>
            <ol className="qa-list final-qa">
              {finalVersion.questions.map((q, i) => (
                <li key={i} className="qa-item">
                  <p className="qa-question">
                    {q.text} <QuestionStatusTag status={q.status} />
                  </p>
                  <p className="qa-answer">
                    <span className="client-words">
                      {q.answer ?? 'No answer: kept as To be confirmed'}
                    </span>
                  </p>
                </li>
              ))}
            </ol>
          </section>
        )}
        <ApprovalChecklist
          n={finalVersion.questions.length > 0 ? 4 : 3}
          final={final}
          signOff={[
            {
              done: true,
              label: `Brief sent to the client${brief.sentAt ? ` on ${formatDate(brief.sentAt)}` : ''}`,
            },
            { done: true, label: 'All questions answered or kept as To be confirmed' },
            {
              done: true,
              label: `Freelancer (${brief.freelancerName}) approved version ${finalVersion.n}`,
            },
            {
              done: true,
              label: `Client (${brief.clientName}) approved version ${finalVersion.n}`,
            },
            { done: true, label: `Brief locked as final on ${approvedOn}` },
          ]}
        />
      </div>
    </section>
  );
}
