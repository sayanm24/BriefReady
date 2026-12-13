import { useEffect, useRef, useState } from 'react';
import type { EditableQuestion } from '../../shared/briefModel';
import type { Priority } from '../../shared/categories';
import type { WorkspaceAction } from '../state/workspaceReducer';
import { newId } from '../state/useWorkspace';
import { AddForm, EditableText, EditedTag, RowControls } from './EditableText';

const PRIORITY_WORDS: Record<Priority, string> = {
  high: 'High priority',
  medium: 'Medium priority',
  low: 'Low priority',
};

interface QuestionsPanelProps {
  questions: EditableQuestion[];
  dispatch: (action: WorkspaceAction) => void;
  /** Question to focus (from a "To be confirmed" link); changes with focusNonce. */
  focusId: string | null;
  focusNonce: number;
}

export function QuestionsPanel({ questions, dispatch, focusId, focusNonce }: QuestionsPanelProps) {
  const refs = useRef(new Map<string, HTMLLIElement>());
  // The jump highlight fades after a few seconds instead of staying on.
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    if (!focusId || focusNonce === 0) return;
    setFlash(focusId);
    const t = window.setTimeout(() => setFlash(null), 2500);
    return () => window.clearTimeout(t);
  }, [focusId, focusNonce]);

  useEffect(() => {
    if (!focusId || focusNonce === 0) return;
    const el = refs.current.get(focusId);
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  }, [focusId, focusNonce]);

  return (
    <div className="ws-questions">
      <p className="ws-hint">Send these to the client before you quote. Most important first.</p>
      {questions.length === 0 ? (
        <p className="ws-empty">No questions. Add one below if something still needs checking.</p>
      ) : (
        <ol className="ws-rows">
          {questions.map((q, i) => {
            const short = q.question.length > 40 ? `${q.question.slice(0, 40)}…` : q.question;
            const focused = q.id === flash;
            return (
              <li
                key={q.id}
                id={`ws-q-${q.id}`}
                tabIndex={-1}
                ref={(el) => {
                  if (el) refs.current.set(q.id, el);
                  else refs.current.delete(q.id);
                }}
                className={`ws-row ws-question${focused ? ' is-targeted' : ''}`}
              >
                <div className="ws-question-body">
                  <div className="ws-question-tags">
                    <span className="ws-question-num">{i + 1}.</span>
                    <select
                      className={`tag ws-priority ws-priority-${q.priority}`}
                      aria-label={`Priority of question ${i + 1}`}
                      value={q.priority}
                      onChange={(e) =>
                        dispatch({
                          type: 'setPriority',
                          id: q.id,
                          priority: e.target.value as Priority,
                        })
                      }
                    >
                      {(Object.keys(PRIORITY_WORDS) as Priority[]).map((p) => (
                        <option key={p} value={p}>
                          {PRIORITY_WORDS[p]}
                        </option>
                      ))}
                    </select>
                    {q.source === 'edited' && <EditedTag />}
                  </div>
                  <EditableText
                    value={q.question}
                    label={`question: ${short}`}
                    multiline
                    onSave={(text) =>
                      dispatch({ type: 'editQuestion', id: q.id, question: text, why: q.why })
                    }
                  />
                  <div className="ws-question-why">
                    <span className="ws-field-label">Why ask</span>
                    <EditableText
                      value={q.why || 'Added by you (no reason yet; edit to add one).'}
                      label={`reason for question: ${short}`}
                      multiline
                      onSave={(text) =>
                        dispatch({
                          type: 'editQuestion',
                          id: q.id,
                          question: q.question,
                          why: text,
                        })
                      }
                    />
                  </div>
                </div>
                <RowControls
                  label={short}
                  index={i}
                  count={questions.length}
                  onMove={(dir) => dispatch({ type: 'moveQuestion', id: q.id, dir })}
                  onDelete={() => dispatch({ type: 'deleteQuestion', id: q.id })}
                />
              </li>
            );
          })}
        </ol>
      )}
      <AddForm
        label="Add a question"
        placeholder="Add your own question"
        withPriority
        withReason
        onAdd={(text, priority, reason) =>
          dispatch({
            type: 'addQuestion',
            id: newId(),
            question: text,
            priority: priority ?? 'medium',
            ...(reason ? { why: reason } : {}),
          })
        }
      />
    </div>
  );
}
