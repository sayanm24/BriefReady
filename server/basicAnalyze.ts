import { MAX_MISSING_ITEMS, MAX_QUESTIONS } from '../shared/categories';
import type { CategoryId } from '../shared/categories';
import type { AiItem, AiQuestion, AiResponse } from '../shared/types';
import { extractFacts } from '../shared/trust/factTokens';
import { findVagueTerm } from '../shared/trust/vagueTerms';
import { DATE_RE, DEADLINE_RE, MONEY_RE } from '../shared/build/patterns';
import { openTopics } from '../shared/build/topics';

const CONSTRAINT_RE =
  /\b(budget|cost|price|must|can'?t|cannot|only|no more than|not more than|limit|within|gdpr|accessib\w+|compliant)\b/i;
const RESPONSIBILITY_RE =
  /\b(we(?:'ll| will) (?:send|provide|supply|write|handle|take care)|i(?:'ll| will) (?:send|provide|supply|write|handle)|you(?:'ll| will| should) (?:handle|provide|write|manage)|our team will|sign[- ]off|approve[sd]?)\b/i;
const NEED_RE = /\b(need|want|looking for|would like|build|create|make|require)\b/i;
const DELIVERABLE_RE =
  /\b(website|web site|web app|app|application|online store|store|shop|landing page|portal|platform|system|logo|branding|site)\b/i;
const FEATURE_RE =
  /\b(form|login|log in|sign[- ]?up|page|payment|pay|booking|book|calendar|search|cart|checkout|gallery|blog|menu|notifications?|reminders?|dashboard|admin|email|chat|map|integrat\w*|feature|allow|let (?:customers|users|patients|people|clients)|should be able)\b/i;

interface Sentence {
  text: string;
}

interface Clause extends Sentence {
  category: CategoryId;
  start: number;
}

const TIME_RE = /\b(asap|as soon as possible|soon)\b/i;
const SEPARATOR_RE = /\s*[,;]\s*|\s+(?:and|but|also)\s+/gi;
// Lead-in words are dropped so the quote is the shortest wording that carries the point.
const LEAD_IN_RE =
  /^(?:(?:also\s+)?(?:we|i)(?:'d| would)?\s+(?:really\s+)?(?:need|want|like|looking for)(?:\s+to have)?|we(?:'re| are) looking for|it\s+(?:should|must)\s+(?:have|include)|please\s+(?:add|include)|can you (?:also )?(?:add|make))\s+/i;

function trimmed(text: string, start: number, end: number): { start: number; end: number } | null {
  let s = start;
  let e = end;
  while (s < e && /[\s"'(]/.test(text.charAt(s))) s += 1;
  while (e > s && /[\s.!?"')]/.test(text.charAt(e - 1))) e -= 1;
  return e > s ? { start: s, end: e } : null;
}

function sentenceSpans(text: string): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  for (const m of text.matchAll(/.+?(?:[.!?]+(?=\s|$)|$)/gm)) {
    out.push({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  }
  return out;
}

function pieceSpans(text: string, start: number, end: number): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  let from = start;
  const slice = text.slice(start, end);
  for (const m of slice.matchAll(SEPARATOR_RE)) {
    const at = start + (m.index ?? 0);
    out.push({ start: from, end: at });
    from = at + m[0].length;
  }
  out.push({ start: from, end });
  return out;
}

// Clauses are exact substrings of the message; a piece with no recognisable point is folded into the one before it.
function splitClauses(text: string): Clause[] {
  const out: Clause[] = [];
  const kind = (span: { start: number; end: number } | null) =>
    span ? categorise(text.slice(span.start, span.end)) : null;
  const ownPoint = (c: CategoryId | null) => c !== null && c !== 'dates';
  for (const sentence of sentenceSpans(text)) {
    let previous: Clause | undefined;
    const handle = (span: { start: number; end: number }): void => {
      const slice = text.slice(span.start, span.end);
      const asap = TIME_RE.exec(slice);
      const time = asap ?? DEADLINE_RE.exec(slice);
      if (time) {
        const at = span.start + time.index;
        const before = trimmed(text, span.start, at);
        const after = trimmed(text, at + time[0].length, span.end);
        // A deadline phrase is cut out only when the rest has a point of its own ("a website ... in 3 days");
        // otherwise the whole piece ("launch within 2 weeks") is the date.
        if (asap || ownPoint(kind(before)) || ownPoint(kind(after))) {
          if (before) handle(before);
          out.push({ text: text.slice(at, at + time[0].length), category: 'dates', start: at });
          if (after) handle(after);
          return;
        }
        if (!MONEY_RE.test(slice)) {
          out.push({ text: slice, category: 'dates', start: span.start });
          return;
        }
      }
      let category = categorise(text.slice(span.start, span.end));
      if (category === 'deliverables' || category === 'features') {
        const lead = LEAD_IN_RE.exec(text.slice(span.start, span.end));
        if (lead) span = { start: span.start + lead[0].length, end: span.end };
      }
      category = categorise(text.slice(span.start, span.end)) ?? category;
      if (!category) {
        if (previous) previous.text = text.slice(previous.start, span.end);
        return;
      }
      previous = { text: text.slice(span.start, span.end), category, start: span.start };
      out.push(previous);
    };
    for (const piece of pieceSpans(text, sentence.start, sentence.end)) {
      const span = trimmed(text, piece.start, piece.end);
      if (span) handle(span);
    }
  }
  return out;
}

function categorise(s: string): CategoryId | null {
  if (MONEY_RE.test(s) || CONSTRAINT_RE.test(s)) return 'constraints';
  if (DATE_RE.test(s)) return 'dates';
  if (RESPONSIBILITY_RE.test(s)) return 'responsibilities';
  if (NEED_RE.test(s) && DELIVERABLE_RE.test(s)) return 'deliverables';
  if (FEATURE_RE.test(s)) return 'features';
  return null;
}

function nounFor(s: string): string {
  const m = s.match(DELIVERABLE_RE);
  const noun = (m?.[1] ?? 'project').toLowerCase().replace('web site', 'website');
  return `${noun.charAt(0).toUpperCase()}${noun.slice(1)} project`;
}

function questionFor(item: AiItem, term: string | undefined, important: boolean): AiQuestion {
  const text = term
    ? `You mentioned "${term}". What does that look like in practice?`
    : `Could you clarify: ${item.text.replace(/[.?!]+$/, '')}?`;
  return {
    id: `q-${item.id}`,
    itemId: item.id,
    priority: important ? 'high' : 'medium',
    question: text,
    why: item.reason,
  };
}

export function basicAnalyze(text: string): AiResponse {
  const items: AiItem[] = [];
  const questions: AiQuestion[] = [];
  const moneySentences: Sentence[] = [];
  let title: AiResponse['title'] = null;

  for (const sentence of splitClauses(text)) {
    const category = sentence.category;
    if (category === 'constraints' && MONEY_RE.test(sentence.text)) {
      moneySentences.push(sentence);
      continue;
    }
    const id = `i${items.length + 1}`;
    const vague = findVagueTerm(sentence.text);
    items.push({
      id,
      category,
      status: vague ? 'unclear' : 'confirmed',
      text: sentence.text,
      quotes: [sentence.text],
      reason: vague ? vague.reason : 'The client wrote this directly.',
      ...(vague ? { vagueTerm: vague.term } : {}),
    });
    if (category === 'deliverables' && !title)
      title = { text: nounFor(sentence.text), quote: sentence.text };
  }

  addMoney(moneySentences, items);
  for (const item of items) {
    if (item.status === 'unclear') {
      const important =
        item.category === 'constraints' ||
        item.category === 'dates' ||
        item.category === 'deliverables';
      questions.push(questionFor(item, item.vagueTerm, important));
    }
  }

  // Gaps come from the shared topic list: only decisions that apply to this project and that the
  // message does not already settle. Capped so every missing item can keep its question.
  const room = Math.min(MAX_MISSING_ITEMS, Math.max(MAX_QUESTIONS - questions.length, 2));
  const gaps = openTopics(
    text,
    items,
    questions.map((q) => q.question),
  ).slice(0, room);
  for (const topic of gaps) {
    const id = `m-${topic.id}`;
    items.push({
      id,
      category: topic.category,
      status: 'missing',
      text: topic.missing,
      quotes: [],
      reason: "The request doesn't mention this.",
    });
    questions.push({
      id: `q-${id}`,
      itemId: id,
      priority: topic.priority,
      question: topic.question,
      why: topic.why,
    });
  }

  return { title, items, questions };
}

// Two different amounts in one message are shown together as a contradiction for the freelancer to resolve.
function addMoney(sentences: Sentence[], items: AiItem[]): void {
  if (sentences.length === 0) return;
  const amounts = new Set(sentences.flatMap((s) => [...extractFacts(s.text)]));
  const conflict = sentences.length > 1 && amounts.size > 1;
  const id = `i${items.length + 1}`;
  if (conflict) {
    items.push({
      id,
      category: 'constraints',
      status: 'unclear',
      text: 'The budget is mentioned with different amounts',
      quotes: sentences.map((s) => s.text),
      reason: 'The message gives more than one budget figure.',
    });
    return;
  }
  const only = sentences[0];
  if (!only) return;
  const vague = findVagueTerm(only.text);
  items.push({
    id,
    category: 'constraints',
    status: vague ? 'unclear' : 'confirmed',
    text: only.text,
    quotes: [only.text],
    reason: vague ? vague.reason : 'The client wrote this directly.',
    ...(vague ? { vagueTerm: vague.term } : {}),
  });
}
