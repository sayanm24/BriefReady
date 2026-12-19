// The client answers the freelancer's questions, one at a time, with instant vague-answer feedback.
import { useEffect, useId, useState, type FormEvent } from 'react';
import type { QuestionStatus } from '../../../shared/flow/types';
import { callApi } from '../../firebase/api';
import { useSession } from '../../firebase/sessionContext';
import { questionsLeft } from '../../../shared/flow/finalBrief';
import { clientWhy } from '../../../shared/flow/tidyAnswer';
import { clearCount, isSettled, useBrief } from '../brief/useBrief';
import { QuestionStatusTag } from '../brief/QuestionStatusTag';
import { useAction } from '../actions';
import { Notice, PageHead } from '../ui';

interface AnswerResult {
  questionStatus: QuestionStatus;
  followUp: string | null;
}

export function AnswerScreen({ briefId }: { briefId: string }) {
  const { brief, questions, loading, error } = useBrief(briefId);
  const { actingAs } = useSession();
  const [index, setIndex] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [feedback, setFeedback] = useState('');
  const save = useAction();
  const ids = { answer: useId(), hint: useId(), feedback: useId() };

  // Start at the first question that still needs an answer.
  useEffect(() => {
    if (index === null && questions.length > 0) {
      const first = questions.findIndex((q) => !isSettled(q));
      setIndex(first === -1 ? 0 : first);
    }
  }, [questions, index]);

  if (loading) return <p className="portal-loading">Loading…</p>;
  if (!brief) return <Notice tone="error">{error ?? 'That brief was not found.'}</Notice>;
  if (brief.status === 'draft') return <Notice>This brief has not been sent to you yet.</Notice>;
  const locked = brief.status === 'approved';
  const current = index === null ? undefined : questions[index];
  const left = questionsLeft(questions);
  const allDone = questions.length > 0 && left.length === 0;

  const go = (next: number) => {
    setIndex(next);
    setText('');
    setFeedback('');
  };

  const nextOpen = (from: number) => {
    for (let i = 1; i <= questions.length; i += 1) {
      const at = (from + i) % questions.length;
      const q = questions[at];
      if (q && !isSettled(q)) return at;
    }
    return null;
  };

  const submit = async (notDecided: boolean) => {
    if (!current || index === null) return;
    const res = await save.run(() =>
      callApi<AnswerResult>('briefs/answer', {
        briefId,
        questionId: current.id,
        ...(notDecided ? { notDecided: true } : { text }),
        ...actingAs,
      }),
    );
    if (!res) return;
    if (res.questionStatus === 'vague') {
      // The vague answer moves up to "Your last answer"; the box is empty for the new one.
      setText('');
      setFeedback(`This answer is not clear yet. ${res.followUp ?? ''}`);
      requestAnimationFrame(() => document.getElementById(ids.answer)?.focus());
      return;
    }
    const next = nextOpen(index);
    setText('');
    setFeedback(
      res.questionStatus === 'clear'
        ? `Thanks, your answer to question ${index + 1} is clear and was added to the brief.`
        : 'Saved as "Not decided yet". It stays "To be confirmed" in the brief, and you can still approve.',
    );
    if (next !== null) setIndex(next);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      save.setError('Write an answer, or choose "Not decided yet".');
      return;
    }
    void submit(false);
  };

  const last = current?.answers.at(-1);

  return (
    <section className="answer-screen">
      <p className="portal-back">
        <a href={`#/briefs/${briefId}`}>
          <span aria-hidden="true">←</span> Back to the brief
        </a>
      </p>
      <PageHead title="Answer the questions" lede={brief.title} />
      <div className="answer-progress">
        <span className="answer-progress-label" id="answer-progress-label">
          {clearCount(questions)}
        </span>
        <div
          className="ws-readiness-track"
          role="progressbar"
          aria-labelledby="answer-progress-label"
          aria-valuemin={0}
          aria-valuemax={questions.length}
          aria-valuenow={questions.filter((q) => q.status === 'clear').length}
        >
          <div
            className="ws-readiness-fill"
            style={{
              width: `${questions.length ? (100 * questions.filter((q) => q.status === 'clear').length) / questions.length : 0}%`,
            }}
          />
        </div>
      </div>

      <nav className="answer-steps" aria-label="Questions">
        <ol>
          {questions.map((q, i) => (
            <li key={q.id}>
              <button
                type="button"
                className={`answer-step answer-step-${q.status}`}
                aria-current={i === index ? 'step' : undefined}
                onClick={() => go(i)}
              >
                <span aria-hidden="true">{i + 1}</span>
                <span className="visually-hidden">
                  Question {i + 1}:{' '}
                  {q.status === 'open' ? 'not answered' : q.status.replace('_', ' ')}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <p className="visually-hidden" aria-live="polite" id={ids.feedback}>
        {feedback}
      </p>

      {locked && <Notice>This brief is approved and locked. Answers can no longer change.</Notice>}
      {allDone && !locked && (
        <Notice>
          Every question has an answer. <a href={`#/briefs/${briefId}`}>Open the brief</a> to review
          and approve it.
        </Notice>
      )}
      {!allDone && !locked && questions.length > 0 && (
        <div className="answer-left">
          <p>
            {left.length === 1
              ? '1 question still needs an answer:'
              : `${left.length} questions still need an answer:`}
          </p>
          <ul>
            {left.map((q) => (
              <li key={q.id}>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => go(questions.indexOf(q))}
                >
                  Question {questions.indexOf(q) + 1}: {q.text}
                </button>
                {q.status === 'vague' ? ' (needs a clearer answer)' : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {current && index !== null && (
        <article className="card answer-card" aria-labelledby={`${ids.answer}-q`}>
          <p className="answer-count">
            Question {index + 1} of {questions.length} <QuestionStatusTag status={current.status} />
          </p>
          <h2 id={`${ids.answer}-q`} className="answer-question">
            {current.text}
          </h2>
          <p className="ws-question-why">Why we ask: {clientWhy(current.text)}</p>

          {last && (
            <div className={`answer-last answer-last-${current.status}`}>
              <p className="answer-last-label">Your last answer</p>
              <p className="client-words">{last.text}</p>
              {current.status === 'vague' && last.followUp && (
                <p className="answer-followup">
                  <strong>Follow-up:</strong> {last.followUp}
                </p>
              )}
            </div>
          )}

          {/* A vague answer's follow-up already shows in "Your last answer" above. */}
          {feedback && current.status !== 'vague' && (
            <p className="answer-feedback" aria-hidden="true">
              {feedback}
            </p>
          )}

          {!locked && (
            <form onSubmit={onSubmit} className="portal-form" noValidate>
              <div className="portal-field">
                <label className="field-label" htmlFor={ids.answer}>
                  {last ? 'Your new answer' : 'Your answer'}
                </label>
                <textarea
                  id={ids.answer}
                  className="textarea portal-textarea"
                  rows={3}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  aria-describedby={ids.hint}
                  maxLength={1000}
                />
                <p id={ids.hint} className="field-hint">
                  Exact dates, amounts and numbers help, for example &ldquo;14 March&rdquo; or
                  &ldquo;₹40,000&rdquo;.
                </p>
              </div>
              {save.error && (
                <p className="message-error" role="alert">
                  {save.error}
                </p>
              )}
              <div className="portal-actions">
                <button type="submit" className="btn" disabled={save.busy}>
                  {save.busy ? 'Saving…' : 'Send answer'}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => void submit(true)}
                  disabled={save.busy}
                >
                  Not decided yet
                </button>
              </div>
            </form>
          )}
          <div className="answer-nav">
            <button
              type="button"
              className="text-link"
              onClick={() => go(index - 1)}
              disabled={index === 0}
            >
              <span aria-hidden="true">←</span> Previous
            </button>
            <button
              type="button"
              className="text-link"
              onClick={() => go(index + 1)}
              disabled={index >= questions.length - 1}
            >
              Next <span aria-hidden="true">→</span>
            </button>
          </div>
        </article>
      )}
    </section>
  );
}
