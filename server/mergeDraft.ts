// Merge rule for the AI recheck: the AI may relabel points or add new ones, but it may never
// delete a rule-based point whose quote passes the trust check.
import type { AiItem, AiResponse, QuoteMatch } from '../shared/types';
import { findQuote } from '../shared/trust/findQuote';
import { trustCheck } from '../shared/trust/trustCheck';

function spans(original: string, quotes: string[]): QuoteMatch[] {
  return quotes.map((q) => findQuote(original, q)).filter((m): m is QuoteMatch => m !== null);
}

const overlaps = (a: QuoteMatch, b: QuoteMatch): boolean => a.start < b.end && b.start < a.end;

/** True when the draft point's quote survives the trust check on its own. */
export function passesTrustCheck(original: string, item: AiItem): boolean {
  if (item.status === 'missing') return false;
  const checked = trustCheck(original, { title: null, items: [item], questions: [] }).items[0];
  return checked !== undefined && !checked.blocked && checked.quotes.length > 0;
}

/** Draft points the AI dropped although their quotes check out. */
export function droppedDraftItems(original: string, draft: AiResponse, ai: AiResponse): AiItem[] {
  const aiSpans = ai.items.flatMap((i) => spans(original, i.quotes));
  return draft.items.filter((item) => {
    const own = spans(original, item.quotes);
    const coveredByAi = own.some((s) => aiSpans.some((a) => overlaps(s, a)));
    return !coveredByAi && passesTrustCheck(original, item);
  });
}

export function mergeWithDraft(original: string, draft: AiResponse, ai: AiResponse): AiResponse {
  const restored = droppedDraftItems(original, draft, ai);
  if (restored.length === 0) return ai;

  // Draft and AI ids are both short ("i1"), so restored points get a prefix to stay unique.
  const taken = new Set(ai.items.map((i) => i.id));
  const renamed = new Map<string, string>();
  const items = restored.map((item) => {
    const id = taken.has(item.id) ? `d-${item.id}` : item.id;
    renamed.set(item.id, id);
    return { ...item, id };
  });
  const questions = draft.questions
    .filter((q) => q.itemId !== undefined && renamed.has(q.itemId))
    .map((q) => ({
      ...q,
      id: `d-${q.id}`,
      itemId: renamed.get(q.itemId as string),
      alsoFor: q.alsoFor?.filter((id) => renamed.has(id)).map((id) => renamed.get(id) as string),
    }));
  return { ...ai, items: [...ai.items, ...items], questions: [...ai.questions, ...questions] };
}
