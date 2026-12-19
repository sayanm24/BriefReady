// One brief, for both sides: status, live questions and answers, approvals, change requests,
// version history with compare.
import { useId, useMemo, useState, type FormEvent } from 'react';
import { waitingFor } from '../../../shared/flow/approvals';
import {
  allQuestionsSettled,
  buildFinalBrief,
  type QuestionWithId,
} from '../../../shared/flow/finalBrief';
import { briefFileName, finalBriefMarkdown } from '../../../shared/flow/finalMarkdown';
import {
  approvedVersion,
  type BriefDoc,
  type FinalBrief,
  type JobDoc,
  type Role,
  type VersionDoc,
} from '../../../shared/flow/types';
import { callApi } from '../../firebase/api';
import { useLiveDoc } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
import { AcceptBrief, canAccept } from '../client/AcceptBrief';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { jobRef } from '../queries';
import { formatDate, formatDateTime, useAction } from '../actions';
import { AcceptedChip, BriefStatusChip, Notice, PageHead } from '../ui';
import { ChangesEditor } from './ChangesEditor';
import { download, PRINT_ON_OPEN_KEY } from './finalDownload';
import { ApprovalChecklist, DetailsStage, StageHead } from './BriefStages';
import { QuestionStatusTag } from './QuestionStatusTag';
import { clearCount, useBrief } from './useBrief';
import { VersionPanel } from './VersionPanel';

const OTHER: Record<Role, Role> = { freelancer: 'client', client: 'freelancer' };

function StatusBanner({
  briefId,
  brief,
  view,
  clear,
  versions,
}: {
  briefId: string;
  brief: BriefDoc;
  view: Role;
  clear: string;
  versions: (VersionDoc & { id: string })[];
}) {
  const { actingAs } = useSession();
  const approve = useAction();
  const [confirmApprove, setConfirmApprove] = useState(false);
  // A client approving a job brief that is not accepted yet also accepts this freelancer (server).
  const alsoAccepts = view === 'client' && Boolean(brief.jobId) && !brief.acceptedAt;
  const runApprove = () =>
    void approve.run(() =>
      callApi('briefs/approve', { briefId, version: brief.currentVersion, ...actingAs }),
    );
  const mineApproved = brief.approvals[view]?.version === brief.currentVersion;
  const otherApproved = brief.approvals[OTHER[view]]?.version === brief.currentVersion;

  switch (brief.status) {
    case 'draft':
      return view === 'freelancer' ? (
        <Notice>
          Not sent yet. <a href={`#/briefs/${briefId}/review`}>Continue the review</a> and send it
          to the client.
        </Notice>
      ) : (
        <Notice>The freelancer has not sent this brief yet.</Notice>
      );
    case 'sent':
    case 'answering':
      return (
        <div className="status-banner">
          <p>
            {view === 'client'
              ? 'Waiting for your answers'
              : 'Waiting for the client\u2019s answers'}
            : <strong>{clear}</strong>.
          </p>
          {view === 'client' && (
            <a className="btn" href={`#/briefs/${briefId}/answer`}>
              Answer the questions
            </a>
          )}
        </div>
      );
    case 'ready':
      return (
        <div className="status-banner status-banner-ready">
          <p>
            <strong>Ready for approval</strong> (version {brief.currentVersion}).{' '}
            {waitingFor(brief).length === 2
              ? 'Both sides need to approve this version.'
              : otherApproved
                ? `The ${OTHER[view]} has approved. Your approval locks the brief.`
                : `You approved. Waiting for the ${OTHER[view]}.`}
          </p>
          {!mineApproved && (
            <button
              type="button"
              className="btn"
              disabled={approve.busy}
              onClick={() => (alsoAccepts ? setConfirmApprove(true) : runApprove())}
            >
              {approve.busy ? 'Approving…' : `Approve version ${brief.currentVersion}`}
            </button>
          )}
          <ConfirmDialog
            open={confirmApprove}
            title={`Approve and accept ${brief.freelancerName}?`}
            message={`Approving version ${brief.currentVersion} also gives ${brief.freelancerName} this job. Every other brief for the job will be closed. This cannot be undone.`}
            confirmLabel="Yes, approve and accept"
            cancelLabel="No"
            onConfirm={() => {
              setConfirmApprove(false);
              runApprove();
            }}
            onCancel={() => setConfirmApprove(false)}
          />
          {approve.error && (
            <p className="message-error" role="alert">
              {approve.error}
            </p>
          )}
        </div>
      );
    case 'changes_requested':
      return (
        <div className="status-banner status-banner-changes">
          <p>
            <strong>Changes requested</strong> by the {brief.changeRequest?.by ?? 'other side'}
            {brief.changeRequest ? <>: &ldquo;{brief.changeRequest.note}&rdquo;</> : '.'}
          </p>
          {view === 'client' && (
            <p>The freelancer is updating the brief. You can still answer questions.</p>
          )}
        </div>
      );
    case 'declined':
      return (
        <div className="status-banner status-banner-declined">
          <p>
            <strong>Closed.</strong>{' '}
            {view === 'client'
              ? 'You accepted another freelancer for this job, so this brief is closed.'
              : 'The client chose another freelancer for this job. This brief is closed.'}
          </p>
        </div>
      );
    case 'approved':
      return (
        <div className="status-banner status-banner-approved">
          <p>
            <strong>Approved by both on {formatDate(brief.lockedAt ?? brief.updatedAt)}.</strong>{' '}
            This brief is locked.
          </p>
          <FinalDownloads briefId={briefId} brief={brief} versions={versions} />
        </div>
      );
  }
}

/** Approved brief: open it, or download it straight from the brief page (both panels). */
function FinalDownloads({
  briefId,
  brief,
  versions,
}: {
  briefId: string;
  brief: BriefDoc;
  versions: (VersionDoc & { id: string })[];
}) {
  const finalVersion = approvedVersion(versions);
  const finalHref = `#/briefs/${briefId}/final`;
  const markdown = () => {
    if (!finalVersion) return;
    download(
      briefFileName(finalVersion.final.title, 'md'),
      finalBriefMarkdown(finalVersion.final, {
        freelancer: brief.freelancerName,
        client: brief.clientName,
        approvedOn: formatDate(brief.lockedAt ?? finalVersion.createdAt),
        version: finalVersion.n,
      }),
      'text/markdown',
    );
  };
  const pdf = () => {
    try {
      sessionStorage.setItem(PRINT_ON_OPEN_KEY, briefId);
    } catch {
      // Storage blocked: the final page still has its own Print / Save as PDF button.
    }
    window.location.hash = finalHref.slice(1);
  };
  return (
    <div className="portal-actions">
      <a className="btn" href={finalHref}>
        Open the final brief
      </a>
      <button type="button" className="btn" onClick={pdf}>
        Print / Save as PDF
      </button>
      <button type="button" className="btn" onClick={markdown} disabled={!finalVersion}>
        Download Markdown
      </button>
    </div>
  );
}

/**
 * Either side asks for changes with a reason. It makes a new version, clears approvals, and can
 * reopen the questions the reason is about so the client answers them again.
 */
function RequestChanges({
  briefId,
  view,
  questions,
}: {
  briefId: string;
  view: Role;
  questions: QuestionWithId[];
}) {
  const { actingAs } = useSession();
  const [note, setNote] = useState('');
  const [reopen, setReopen] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const action = useAction();
  const id = useId();
  const answered = questions.filter((q) => q.status === 'clear' || q.status === 'not_decided');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (note.trim().length < 3) {
      action.setError('Write the reason for the change, so the other side knows what to update.');
      return;
    }
    void action.run(async () => {
      await callApi('briefs/request-changes', { briefId, note, reopen, ...actingAs });
      setNote('');
      setReopen([]);
      setOpen(false);
    });
  };

  if (!open)
    return (
      <div className="request-changes-start">
        <button type="button" className="btn" onClick={() => setOpen(true)}>
          Request changes
        </button>
        <p className="field-hint">
          Something is wrong or missing? Ask for a change. Approvals reset and a new version starts.
        </p>
      </div>
    );
  return (
    <form onSubmit={submit} className="portal-form request-changes" noValidate>
      <div className="portal-field">
        <label className="field-label" htmlFor={id}>
          What should change? <span className="field-required">(required)</span>
        </label>
        <textarea
          id={id}
          className="textarea portal-textarea"
          rows={3}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            if (action.error) action.setError(null);
          }}
          maxLength={500}
          required
          aria-invalid={action.error ? true : undefined}
        />
      </div>
      {answered.length > 0 && (
        <fieldset className="portal-field request-changes-reopen">
          <legend className="field-label">
            {view === 'client'
              ? 'Which of your answers do you want to change? (optional)'
              : 'Which answers should the client give again? (optional)'}
          </legend>
          {answered.map((q) => (
            <label key={q.id} className="check-row">
              <input
                type="checkbox"
                checked={reopen.includes(q.id)}
                onChange={(e) =>
                  setReopen((r) => (e.target.checked ? [...r, q.id] : r.filter((x) => x !== q.id)))
                }
              />{' '}
              {q.text}
            </label>
          ))}
        </fieldset>
      )}
      {view === 'freelancer' && (
        <p className="field-hint">
          After you send this you can also add a new question for the client.
        </p>
      )}
      {action.error && (
        <p className="message-error" role="alert">
          {action.error}
        </p>
      )}
      <div className="portal-actions">
        <button type="submit" className="btn" disabled={action.busy}>
          {action.busy ? 'Sending…' : 'Send change request'}
        </button>
        <button type="button" className="btn" onClick={() => setOpen(false)} disabled={action.busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Freelancer: ask the client a follow-up on an answer that still leaves something unclear. */
function FollowUpForm({ briefId, questionId }: { briefId: string; questionId: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const action = useAction();
  const id = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void action.run(async () => {
      await callApi('briefs/follow-up', { briefId, questionId, text });
      setText('');
      setOpen(false);
    });
  };

  if (!open)
    return (
      <button
        type="button"
        className="btn btn-small qa-followup-open"
        onClick={() => setOpen(true)}
      >
        Ask a follow-up
      </button>
    );
  return (
    <form onSubmit={submit} className="portal-form qa-followup-form">
      <div className="portal-field">
        <label className="field-label" htmlFor={id}>
          What is still unclear in this answer?
        </label>
        <textarea
          id={id}
          className="textarea portal-textarea"
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={400}
          placeholder="For example: Which date in March should the site go live?"
        />
      </div>
      {action.error && (
        <p className="message-error" role="alert">
          {action.error}
        </p>
      )}
      <div className="portal-actions">
        <button type="submit" className="btn" disabled={action.busy || text.trim().length < 5}>
          {action.busy ? 'Sending…' : 'Send follow-up'}
        </button>
        <button type="button" className="btn" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Stage 3: every point (before / after the Q&A) and where the sign-off stands. */
function ChecklistStage({
  brief,
  questions,
  final,
}: {
  brief: BriefDoc;
  questions: QuestionWithId[];
  final: FinalBrief;
}) {
  const v = brief.currentVersion;
  const approved = brief.status === 'approved';
  return (
    <ApprovalChecklist
      n={3}
      final={final}
      signOff={[
        { done: brief.status !== 'draft', label: 'Brief sent to the client' },
        {
          done: allQuestionsSettled(questions),
          label: `All questions answered (${clearCount(questions)})`,
        },
        {
          done: approved || brief.approvals.freelancer?.version === v,
          label: `Freelancer approved version ${v}`,
        },
        {
          done: approved || brief.approvals.client?.version === v,
          label: `Client approved version ${v}`,
        },
        { done: approved, label: 'Brief locked as final' },
      ]}
    />
  );
}

interface QuestionsPanelProps {
  briefId: string;
  questions: QuestionWithId[];
  view: Role;
  locked: boolean;
}

function QuestionsPanel({ briefId, questions, view, locked }: QuestionsPanelProps) {
  if (questions.length === 0) return null;
  return (
    <section className="card portal-panel brief-stage" aria-labelledby="qa-title">
      <StageHead n={2} id="qa-title">
        Questions and answers <span className="muted">({clearCount(questions)})</span>
      </StageHead>
      <ol className="qa-list" aria-live="polite">
        {questions.map((q) => (
          <li key={q.id} className="qa-item">
            {q.followsUp && (
              <p className="qa-followup-of">
                Follow-up on:{' '}
                {questions.find((p) => p.id === q.followsUp)?.text ?? 'an earlier answer'}
              </p>
            )}
            <p className="qa-question">
              {q.text} <QuestionStatusTag status={q.status} />
              {q.status === 'not_decided' && (
                <span className="tag tag-tbc">To be confirmed in the final brief</span>
              )}
            </p>
            {q.answers.length > 0 && (
              <ul className="qa-answers">
                {q.answers.map((a, i) => (
                  <li key={`${q.id}-${i}`} className="qa-answer">
                    <span className="qa-answer-meta">{formatDateTime(a.at)}</span>{' '}
                    <span className="client-words">{a.text}</span>
                    {(a.vagueTerms.length > 0 || Boolean(a.followUp)) && (
                      <span className="qa-vague">
                        {' '}
                        · vague
                        {a.vagueTerms.length > 0 &&
                          `: ${a.vagueTerms.map((t) => `“${t}”`).join(', ')}`}
                      </span>
                    )}
                    {a.followUp && i === q.answers.length - 1 && q.status === 'vague' && (
                      <p className="answer-followup">
                        <strong>Follow-up:</strong> {a.followUp}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {view === 'freelancer' && q.answers.length > 0 && !locked && (
              <FollowUpForm briefId={briefId} questionId={q.id} />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function BriefPage({ briefId }: { briefId: string }) {
  const { view } = useSession();
  const { brief, questions, versions, loading, error } = useBrief(briefId);
  const jobId = brief?.jobId ?? null;
  const job = useLiveDoc<JobDoc>(jobId ? jobRef(jobId) : null, jobId ?? 'no-job');
  const final = useMemo(
    () => (brief ? buildFinalBrief(brief.title, brief.points, questions) : null),
    [brief, questions],
  );

  if (loading) return <p className="portal-loading">Loading brief…</p>;
  if (!brief || !final || !view)
    return <Notice tone="error">{error ?? 'That brief was not found.'}</Notice>;
  const locked = brief.status === 'approved' || brief.status === 'declined';
  const showAccept = view === 'client' && canAccept(brief, job.data);
  const party = view === 'freelancer' ? `For ${brief.clientName}` : `From ${brief.freelancerName}`;

  return (
    <section className="brief-page">
      <p className="portal-back">
        <a href={view === 'freelancer' ? '#/briefs' : '#/inbox'}>
          <span aria-hidden="true">←</span> {view === 'freelancer' ? 'My jobs' : 'Inbox'}
        </a>
      </p>
      <PageHead title={brief.title} lede={party}>
        <BriefStatusChip status={brief.status} />
        <AcceptedChip brief={brief} />
      </PageHead>
      <div aria-live="polite">
        <StatusBanner
          briefId={briefId}
          brief={brief}
          view={view}
          clear={clearCount(questions)}
          versions={versions}
        />
        {brief.acceptedAt && brief.status !== 'approved' && (
          <Notice>
            {view === 'client'
              ? `You accepted ${brief.freelancerName} for this job.`
              : 'The client accepted your brief for this job.'}
          </Notice>
        )}
      </div>
      {showAccept && (
        <div className="status-banner status-banner-accept">
          <p>
            Like this brief? Accept {brief.freelancerName} to give them the job. You can still
            answer questions and approve afterwards.
          </p>
          <AcceptBrief briefId={briefId} freelancerName={brief.freelancerName} />
        </div>
      )}

      {/* Near the top, next to Approve, so either side finds it without scrolling. */}
      {!locked && brief.status !== 'draft' && brief.status !== 'changes_requested' && (
        <RequestChanges briefId={briefId} view={view} questions={questions} />
      )}

      {view === 'freelancer' && brief.status === 'changes_requested' && (
        <ChangesEditor briefId={briefId} brief={brief} final={final} questions={questions} />
      )}

      {brief.status !== 'draft' && (
        <div className="brief-stages">
          <DetailsStage brief={brief} view={view} />
          <QuestionsPanel briefId={briefId} questions={questions} view={view} locked={locked} />
          <ChecklistStage brief={brief} questions={questions} final={final} />
        </div>
      )}

      <VersionPanel versions={versions} />
    </section>
  );
}
