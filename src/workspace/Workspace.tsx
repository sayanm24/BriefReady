import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { AnalyzeResult } from '../../shared/types';
import { isTbcEntry, type EntrySource, type WorkspaceState } from '../../shared/briefModel';
import { computeReadiness } from '../../shared/build/readiness';
import { useWorkspace } from '../state/useWorkspace';
import { BriefEditor } from './BriefEditor';
import { Checklist } from './Checklist';
import { CopyActions } from './CopyActions';
import { QuestionsPanel } from './QuestionsPanel';
import { RequestPanel } from './RequestPanel';
import { ReviewPanel } from './ReviewPanel';
import { TrustBar } from './TrustBar';
import '../styles/workspace.css';

export type TabId = 'review' | 'brief' | 'questions';
const TABS: { id: TabId; label: string }[] = [
  { id: 'review', label: 'Review' },
  { id: 'brief', label: 'Brief' },
  { id: 'questions', label: 'Questions' },
];

interface WorkspaceProps {
  original: string;
  result: AnalyzeResult;
  onStartOver: () => void;
  /** Controlled tab; omit to let the workspace manage it. */
  tab?: TabId;
  onTabChange?: (tab: TabId) => void;
  /** Keep edits in this browser between visits (the paste flow does; job briefs do not). */
  persist?: boolean;
  /** Extra actions shown above the workspace, given the current edits and the points still kept. */
  actions?: (state: WorkspaceState, keptItemIds: Set<string>) => ReactNode;
}

export function Workspace({
  original,
  result,
  onStartOver,
  tab: tabProp,
  onTabChange,
  persist = true,
  actions,
}: WorkspaceProps) {
  const { state, canUndo, dispatch } = useWorkspace(original, result, persist);
  const readiness = useMemo(() => computeReadiness(result), [result]);
  const [innerTab, setInnerTab] = useState<TabId>('review');
  const tab = tabProp ?? innerTab;
  const setTab = useCallback(
    (next: TabId) => {
      setInnerTab(next);
      onTabChange?.(next);
    },
    [onTabChange],
  );
  const tabRefs = useRef(new Map<TabId, HTMLButtonElement>());

  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Bumped to trigger scroll + pulse in the request panel (point clicked).
  const [markNonce, setMarkNonce] = useState(0);
  // Bumped to scroll the review list to the selected point (highlight clicked).
  const [pointNonce, setPointNonce] = useState(0);
  const [questionFocus, setQuestionFocus] = useState<{ id: string | null; nonce: number }>({
    id: null,
    nonce: 0,
  });

  const itemLabel = useCallback(
    (id: string) => result.items.find((i) => i.id === id)?.text ?? 'point',
    [result.items],
  );

  const selectPoint = (id: string) => {
    setSelectedId(id);
    setMarkNonce((n) => n + 1);
  };

  const selectFromMark = (id: string) => {
    setSelectedId(id);
    setTab('review');
    setPointNonce((n) => n + 1);
    setMarkNonce((n) => n + 1);
  };

  const questionIds = useMemo(() => new Set(state.questions.map((q) => q.id)), [state.questions]);
  const liveItemIds = useMemo(
    () => new Set(state.brief.sections.flatMap((sec) => sec.entries.map((e) => e.itemId ?? ''))),
    [state.brief],
  );

  const goToQuestion = (questionId: string) => {
    setTab('questions');
    setQuestionFocus((f) => ({ id: questionId, nonce: f.nonce + 1 }));
  };

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (e.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    else return;
    e.preventDefault();
    const t = TABS[next];
    if (!t) return;
    setTab(t.id);
    tabRefs.current.get(t.id)?.focus();
  };

  // A point deleted from the brief stops being highlighted in the client's message.
  const highlighted = result.items.filter((i) => liveItemIds.has(i.id));

  return (
    <div className="ws">
      {actions?.(state, liveItemIds)}
      <TrustBar
        trust={result.trust}
        rechecked={result.mode === 'ai'}
        readiness={readiness}
        onStartOver={onStartOver}
      />
      <div className="ws-layout">
        <RequestPanel
          original={original}
          items={highlighted}
          selectedId={selectedId}
          pulseNonce={markNonce}
          onSelectItem={selectFromMark}
          itemLabel={itemLabel}
        />
        <section className="ws-main card" aria-label="Review and brief">
          <div className="ws-tabs" role="tablist" aria-label="Workspace views">
            {TABS.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => {
                  if (el) tabRefs.current.set(t.id, el);
                  else tabRefs.current.delete(t.id);
                }}
                type="button"
                role="tab"
                id={`ws-tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`ws-tabpanel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                className={`ws-tab${tab === t.id ? ' is-active' : ''}`}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                {t.label}
                {t.id === 'questions' && (
                  <span className="ws-tab-count">{state.questions.length}</span>
                )}
              </button>
            ))}
          </div>
          {TABS.map((t) => (
            <div
              key={t.id}
              role="tabpanel"
              id={`ws-tabpanel-${t.id}`}
              aria-labelledby={`ws-tab-${t.id}`}
              className="ws-tabpanel"
              hidden={tab !== t.id}
            >
              {t.id === 'review' && (
                <ReviewPanel
                  items={result.items}
                  selectedId={selectedId}
                  focusNonce={pointNonce}
                  onSelect={selectPoint}
                />
              )}
              {t.id === 'brief' && (
                <>
                  <BriefEditor
                    brief={state.brief}
                    questionIds={questionIds}
                    dispatch={dispatch}
                    onGoToQuestion={goToQuestion}
                  />
                  <Checklist checklist={state.checklist} dispatch={dispatch} />
                </>
              )}
              {t.id === 'questions' && (
                <QuestionsPanel
                  questions={state.questions}
                  dispatch={dispatch}
                  focusId={questionFocus.id}
                  focusNonce={questionFocus.nonce}
                />
              )}
            </div>
          ))}
          <CopyActions state={state} canUndo={canUndo} onUndo={() => dispatch({ type: 'undo' })} />
        </section>
      </div>
      <PrintView state={state} />
    </div>
  );
}

function edited(source: EntrySource): string {
  return source === 'edited' ? ' (edited by you)' : '';
}

/** Clean, read-only version of the brief used only by @media print. */
function PrintView({ state }: { state: WorkspaceState }) {
  const { brief, checklist, questions } = state;
  return (
    <div className="ws-print" aria-hidden="true">
      <h1>
        {brief.title.text}
        {edited(brief.title.source)}
      </h1>
      <p>
        {brief.summary.text}
        {edited(brief.summary.source)}
      </p>
      {brief.sections.map((s) =>
        s.entries.length === 0 ? null : (
          <section key={s.id}>
            <h2>{s.label}</h2>
            <ul>
              {s.entries.map((e) => (
                <li key={e.id}>
                  {isTbcEntry(e) ? `${e.topic ? `${e.topic}: ` : ''}To be confirmed` : e.text}
                  {edited(e.source)}
                </li>
              ))}
            </ul>
          </section>
        ),
      )}
      {checklist.length > 0 && (
        <section>
          <h2>Checklist</h2>
          <ul className="ws-print-checklist">
            {checklist.map((c) => (
              <li key={c.id}>
                {c.done ? '[x]' : '[ ]'} {c.text}
                {edited(c.source)}
              </li>
            ))}
          </ul>
        </section>
      )}
      {questions.length > 0 && (
        <section>
          <h2>Questions to ask</h2>
          <ol>
            {questions.map((q) => (
              <li key={q.id}>
                {q.question}
                {edited(q.source)}
                {q.why && <div className="ws-print-why">Why: {q.why}</div>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
