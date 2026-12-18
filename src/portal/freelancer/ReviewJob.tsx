// The freelancer reviews a taken job with the existing review workspace, then sends it.
import { useEffect, useRef, useState } from 'react';
import type { WorkspaceState } from '../../../shared/briefModel';
import type { BriefDoc } from '../../../shared/flow/types';
import type { AnalyzeResult } from '../../../shared/types';
import { analyzeText } from '../../api/analyzeClient';
import { ScanScreen, SCAN_MIN_MS } from '../../components/PasteScreen';
import { callApi } from '../../firebase/api';
import { useLiveDoc } from '../../firebase/live';
import { Workspace } from '../../workspace/Workspace';
import { briefRef } from '../queries';
import { navigate } from '../router';
import { errorText, useAction } from '../actions';
import { Notice, PageHead } from '../ui';

function useReview(text: string | null) {
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (!text) return;
    let live = true;
    setResult(null);
    setError(null);
    // Show the rule-based draft at once, then swap in the AI recheck when it arrives.
    analyzeText(text, { draftOnly: true })
      .then((draft) => {
        if (!live) return;
        setResult(draft);
        if (draft.recheckAvailable)
          analyzeText(text)
            .then((rechecked) => live && setResult(rechecked))
            .catch(() => {});
      })
      .catch((err) => live && setError(errorText(err)));
    return () => {
      live = false;
    };
  }, [text, run]);
  return { result, error, retry: () => setRun((n) => n + 1) };
}

function sendPayload(
  briefId: string,
  result: AnalyzeResult,
  state: WorkspaceState,
  kept: Set<string>,
) {
  return {
    briefId,
    title: state.brief.title.text,
    items: result.items.filter((i) => kept.has(i.id)),
    questions: state.questions.map((q) => ({
      question: q.question,
      why: q.why,
      priority: q.priority,
      itemId: q.itemId,
      alsoFor: q.alsoFor,
    })),
  };
}

export function ReviewJob({ briefId }: { briefId: string }) {
  const brief = useLiveDoc<BriefDoc>(briefRef(briefId), briefId);
  const isDraft = brief.data?.status === 'draft';
  const review = useReview(isDraft ? (brief.data?.sourceText ?? null) : null);
  const send = useAction();
  const [workspaceKey, setWorkspaceKey] = useState(0);
  // The scan plays for at least SCAN_MIN_MS each time a draft job is opened (mount or new briefId).
  // "Start over" only bumps workspaceKey, so it does not replay it.
  const [minPassed, setMinPassed] = useState(false);
  useEffect(() => {
    setMinPassed(false);
    if (!isDraft) return;
    const id = window.setTimeout(() => setMinPassed(true), SCAN_MIN_MS);
    return () => window.clearTimeout(id);
  }, [briefId, isDraft]);
  const scanning = isDraft && !review.error && (!review.result || !minPassed);

  // The scan text holds focus while scanning; move it to the page heading once the scan is removed.
  const sectionRef = useRef<HTMLElement>(null);
  const wasScanning = useRef(false);
  useEffect(() => {
    if (wasScanning.current && !scanning) {
      const heading = sectionRef.current?.querySelector<HTMLElement>('.portal-title');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
    wasScanning.current = scanning;
  }, [scanning]);

  if (brief.loading) return <p className="portal-loading">Loading…</p>;
  if (!brief.data) return <Notice tone="error">That brief was not found.</Notice>;
  if (!isDraft)
    return (
      <Notice>
        This brief was already sent. <a href={`#/briefs/${briefId}`}>Open it</a>
      </Notice>
    );

  const onSend = (state: WorkspaceState, kept: Set<string>) =>
    send.run(async () => {
      if (!review.result) return;
      await callApi('briefs/send', sendPayload(briefId, review.result, state, kept));
      navigate(`/briefs/${briefId}`);
    });

  return (
    <section ref={sectionRef} className="portal-review">
      <p className="portal-back">
        <a href="#/briefs">
          <span aria-hidden="true">←</span> My jobs
        </a>
      </p>
      <PageHead
        title={`Review: ${brief.data.title}`}
        lede={`For ${brief.data.clientName}. Check the points and questions, then send the brief.`}
      />
      {review.error && (
        <Notice tone="error">
          {review.error}{' '}
          <button type="button" className="text-link" onClick={review.retry}>
            Try again
          </button>
        </Notice>
      )}
      {scanning && <ScanScreen text={brief.data.sourceText} result={review.result} from={null} />}
      {!scanning && review.result && (
        <Workspace
          key={workspaceKey}
          original={brief.data.sourceText}
          result={review.result}
          persist={false}
          onStartOver={() => setWorkspaceKey((k) => k + 1)}
          actions={(state, kept) => (
            <div className="portal-send-bar card">
              <p className="portal-send-text">
                The client will see the Confirmed points and answer {state.questions.length}{' '}
                {state.questions.length === 1 ? 'question' : 'questions'}.
              </p>
              <button
                type="button"
                className="btn"
                onClick={() => void onSend(state, kept)}
                disabled={send.busy}
              >
                {send.busy ? 'Sending…' : 'Send to client'}
              </button>
              {send.error && (
                <p className="message-error" role="alert">
                  {send.error}
                </p>
              )}
            </div>
          )}
        />
      )}
    </section>
  );
}
