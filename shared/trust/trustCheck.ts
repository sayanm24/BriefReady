import { IMPORTANT_CATEGORIES, MAX_MISSING_ITEMS } from '../categories';
import type { CategoryId } from '../categories';
import type {
  AiItem,
  AiResponse,
  Question,
  QuoteMatch,
  ReviewItem,
  TrustCheckOutput,
} from '../types';
import { dedupeQuestions, fallbackQuestion } from '../build/tidyQuestions';
import { unsupportedFacts } from './factTokens';
import { findQuote } from './findQuote';
import { findVagueTerm } from './vagueTerms';

const NEUTRAL_MISSING: Record<CategoryId, string> = {
  deliverables: 'Deliverables not stated',
  features: 'Features not stated',
  constraints: 'Constraints not stated',
  dates: 'Dates not stated',
  responsibilities: 'Responsibilities not stated',
  open_decisions: 'Decision not stated',
};

function resolveQuotes(original: string, quotes: string[]): QuoteMatch[] {
  const found: QuoteMatch[] = [];
  for (const q of quotes) {
    const m = findQuote(original, q);
    if (m && !found.some((f) => f.start === m.start && f.end === m.end)) found.push(m);
  }
  return found;
}

function missingItem(id: string, category: CategoryId, text: string, reason: string): ReviewItem {
  return { id, category, status: 'missing', text, quotes: [], reason };
}

function checkItem(
  original: string,
  item: AiItem,
  out: { blocked: number; items: ReviewItem[] },
): void {
  if (item.status === 'missing') {
    out.items.push(missingItem(item.id, item.category, item.text, item.reason));
    return;
  }
  const quotes = resolveQuotes(original, item.quotes);
  if (quotes.length === 0) {
    out.blocked += 1;
    if (IMPORTANT_CATEGORIES.includes(item.category)) {
      const text = NEUTRAL_MISSING[item.category];
      if (!out.items.some((i) => i.status === 'missing' && i.text === text)) {
        const m = missingItem(
          item.id,
          item.category,
          text,
          "The request doesn't say this clearly.",
        );
        out.items.push({ ...m, blocked: 'No matching words were found in the request.' });
      }
    }
    return;
  }
  const evidence = quotes.map((q) => q.text).join(' ');
  const bad = unsupportedFacts(item.text, evidence);
  if (bad.length > 0) {
    out.blocked += 1;
    out.items.push({
      id: item.id,
      category: item.category,
      status: 'unclear',
      text: quotes[0]?.text ?? item.text,
      quotes,
      reason:
        "A figure or date in this point doesn't match the client's words, so it needs confirming.",
      blocked: `Not found in the request: ${bad.join(', ')}`,
    });
    return;
  }
  const vague = findVagueTerm(evidence);
  if (vague && item.status === 'confirmed') {
    out.items.push({
      id: item.id,
      category: item.category,
      status: 'unclear',
      text: item.text,
      quotes,
      reason: vague.reason,
      vagueTerm: vague.term,
    });
    return;
  }
  const kept: ReviewItem = {
    id: item.id,
    category: item.category,
    status: item.status,
    text: item.text,
    quotes,
    reason: item.reason,
  };
  const term = item.vagueTerm ?? vague?.term;
  if (term && item.status === 'unclear') kept.vagueTerm = term;
  out.items.push(kept);
}

function fallbackFor(item: ReviewItem, items: ReviewItem[]): Question {
  return {
    id: `q-${item.id}`,
    itemId: item.id,
    priority: 'high',
    question: fallbackQuestion(item, items),
    why: item.reason,
  };
}

export function trustCheck(original: string, ai: AiResponse): TrustCheckOutput {
  let quotesChecked = 0;
  const state = { blocked: 0, items: [] as ReviewItem[] };

  let title: TrustCheckOutput['title'] = null;
  if (ai.title) {
    quotesChecked += 1;
    const q = findQuote(original, ai.title.quote);
    if (q)
      title = {
        text: unsupportedFacts(ai.title.text, q.text).length > 0 ? q.text : ai.title.text,
        quote: q,
      };
  }

  for (const item of ai.items) {
    quotesChecked += item.quotes.length;
    checkItem(original, item, state);
  }

  let missingSeen = 0;
  const items = state.items.filter(
    (i) => i.status !== 'missing' || (missingSeen += 1) <= MAX_MISSING_ITEMS,
  );

  const ids = new Set(items.map((i) => i.id));
  const questions = ai.questions
    .filter((q) => !q.itemId || ids.has(q.itemId))
    .map((q) => (q.alsoFor ? { ...q, alsoFor: q.alsoFor.filter((id) => ids.has(id)) } : q));
  for (const item of items) {
    const needs = item.status !== 'confirmed' && IMPORTANT_CATEGORIES.includes(item.category);
    if (needs && !questions.some((q) => q.itemId === item.id || q.alsoFor?.includes(item.id)))
      questions.push(fallbackFor(item, items));
  }

  return {
    title,
    items,
    questions: dedupeQuestions(questions),
    trust: { quotesChecked, claimsBlocked: state.blocked },
  };
}
