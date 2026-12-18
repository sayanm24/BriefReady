// One brief, for both sides: status, live questions and answers, approvals, change requests,
// version history with compare.
import { useId, useMemo, useState, type FormEvent } from 'react';
import { waitingFor } from '../../../shared/flow/approvals';
import {
  allQuestionsSettled,
  buildFinalBrief,
  type QuestionWithId,
} from '../../../shared/flow/finalBrief';
import type { BriefDoc, FinalBrief, JobDoc, Role } from '../../../shared/flow/types';
import { callApi } from '../../firebase/api';
import { useLiveDoc } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
import { AcceptBrief, canAccept } from '../client/AcceptBrief';
import { jobRef } from '../queries';
import { formatDate, formatDateTime, useAction } from '../actions';
import { AcceptedChip, BriefStatusChip, Notice, PageHead } from '../ui';
import { ChangesEditor } from './ChangesEditor';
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
}: {
  briefId: string;
  brief: BriefDoc;
  view: Role;
  clear: string;
}) {
  const { actingAs } = useSession();
  const approve = useAction();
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
            Waiting for the client&rsquo;s answers: <strong>{clear}</strong>.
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
              onClick={() =>
                void approve.run(() => callApi('briefs/approve', { briefId, ...actingAs }))
              }
            >
              {approve.busy ? 'Approving…' : `Approve version ${brief.currentVersion}`}
            </button>
          )}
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
          <a className="btn" href={`#/briefs/${briefId}/final`}>
            Open the final brief
          </a>
        </div>
      );
  }
}

function RequestChanges({ briefId }: { briefId: string }) {
  const { actingAs } = useSession();
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(false);
  const action = useAction();
  const id = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void action.run(async () => {
      await callApi('briefs/request-changes', { briefId, note, ...actingAs });
      setNote('');
      setOpen(false);
    });
  };

  if (!open)
    return (
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        Request changes
      </button>
    );
  return (
    <form onSubmit={submit} className="portal-form request-changes">
      <div className="portal-field">
        <label className="field-label" htmlFor={id}>
          What should change?
        </label>
        <textarea
          id={id}
          className="textarea portal-textarea"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
        />
      </div>
      {action.error && (
        <p className="message-error" role="alert">
          {action.error}
        </p>
      )}
      <div className="portal-actions">
        <button type="submit" className="btn" disabled={action.busy || !note.trim()}>
          Send change request
        </button>
        <button type="button" className="btn" onClick={() => setOpen(false)}>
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
  const tbc = useAction();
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
              {q.status === 'not_decided' && q.acceptedAsTbc && (
                <span className="tag tag-tbc">Kept as To be confirmed</span>
              )}
            </p>
            {q.answers.length > 0 && (
              <ul className="qa-answers">
                {q.answers.map((a, i) => (
                  <li key={`${q.id}-${i}`} className="qa-answer">
                    <span className="qa-answer-meta">{formatDateTime(a.at)}</span>{' '}
                    <span className="client-words">{a.text}</span>
                    {a.vagueTerms.length > 0 && (
                      <span className="qa-vague">
                        {' '}
                        · vague: {a.vagueTerms.map((t) => `“${t}”`).join(', ')}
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
            {view === 'freelancer' && q.status === 'not_decided' && !q.acceptedAsTbc && !locked && (
              <button
                type="button"
                className="btn btn-small"
                disabled={tbc.busy}
                onClick={() =>
                  void tbc.run(() => callApi('briefs/continue-tbc', { briefId, questionId: q.id }))
                }
              >
                Continue with this as To be confirmed
              </button>
            )}
            {view === 'freelancer' && q.answers.length > 0 && !locked && (
              <FollowUpForm briefId={briefId} questionId={q.id} />
            )}
          </li>
        ))}
      </ol>
      {tbc.error && (
        <p className="message-error" role="alert">
          {tbc.error}
        </p>
      )}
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
        <StatusBanner briefId={briefId} brief={brief} view={view} clear={clearCount(questions)} />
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

      {view === 'freelancer' && brief.status === 'changes_requested' && (
        <ChangesEditor briefId={briefId} brief={brief} />
      )}

      {brief.status !== 'draft' && (
        <div className="brief-stages">
          <DetailsStage brief={brief} view={view} />
          <QuestionsPanel briefId={briefId} questions={questions} view={view} locked={locked} />
          <ChecklistStage brief={brief} questions={questions} final={final} />
        </div>
      )}

      {!locked && brief.status !== 'draft' && (
        <div className="portal-actions">
          <RequestChanges briefId={briefId} />
        </div>
      )}

      <VersionPanel versions={versions} />
    </section>
  );
}
