import { IMPORTANT_CATEGORIES, MAX_QUESTIONS } from '../categories';
import type { Priority } from '../categories';
import { asksAbout, type EditableQuestion } from '../briefModel';
import type { AnalyzeResult } from '../types';
import { dedupeQuestions, fallbackQuestion } from './tidyQuestions';
import { isCovered, openTopics, topicQuestion, topicsAskedBy } from './topics';

const ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

function byPriority(list: EditableQuestion[]): EditableQuestion[] {
  return list
    .map((q, index) => ({ q, index }))
    .sort((a, b) => ORDER[a.q.priority] - ORDER[b.q.priority] || a.index - b.index)
    .map((x) => x.q);
}

// Without the original message, the quotes (exact client wording) stand in for it.
function clientText(result: AnalyzeResult): string {
  const quotes = result.items.flatMap((i) => i.quotes.map((q) => q.text));
  if (result.title) quotes.push(result.title.quote.text);
  return quotes.join('\n');
}

// At most 7 questions, highest priority first. Only unclear or missing things are asked about: a question
// on something the client already stated is dropped, and padding comes from relevant topics nobody covered.
export function buildQuestions(result: AnalyzeResult, original?: string): EditableQuestion[] {
  const text = original ?? clientText(result);
  const own: EditableQuestion[] = result.questions.map((q) => ({ ...q, source: 'client' }));
  // Every unclear or missing item shown in the brief needs a question for its "To be confirmed" entry to point at.
  for (const item of result.items) {
    if (item.status === 'confirmed' || own.some((q) => asksAbout(q, item.id))) continue;
    own.push({
      id: `q-${item.id}`,
      itemId: item.id,
      priority: IMPORTANT_CATEGORIES.includes(item.category) ? 'high' : 'medium',
      question: fallbackQuestion(item, result.items),
      why: item.reason,
      source: 'client',
    });
  }
  // A free-standing question about a topic the client already covered asks for something they told us.
  const asksStated = (q: EditableQuestion): boolean =>
    q.itemId === undefined &&
    topicsAskedBy(q.question).some((t) => isCovered(t, text, result.items));
  const relevantOwn = dedupeQuestions(own).filter((q) => !asksStated(q));

  // Questions behind a "To be confirmed" entry are kept first; the rest fill any remaining room.
  const unresolved = new Set(result.items.filter((i) => i.status !== 'confirmed').map((i) => i.id));
  const isLinked = (q: EditableQuestion): boolean =>
    (q.itemId !== undefined && unresolved.has(q.itemId)) ||
    (q.alsoFor ?? []).some((id) => unresolved.has(id));
  const ranked = byPriority(relevantOwn);
  const kept = new Set(
    [...ranked.filter(isLinked), ...ranked.filter((q) => !isLinked(q))].slice(0, MAX_QUESTIONS),
  );
  const sorted = ranked.filter((q) => kept.has(q));
  if (sorted.length >= MAX_QUESTIONS) return sorted;

  // Fewer than 7 is fine for a clear request: only gaps that apply to this project are added.
  const relevanceText = [text, result.title?.text ?? '', ...result.items.map((i) => i.text)].join(
    '\n',
  );
  const have = new Set(sorted.map((q) => q.id));
  const gaps = openTopics(
    text,
    result.items,
    sorted.map((q) => q.question),
    relevanceText,
  );
  for (const topic of gaps) {
    if (sorted.length >= MAX_QUESTIONS) break;
    const q = topicQuestion(topic);
    if (!have.has(q.id) && !sorted.some((s) => s.question === q.question)) sorted.push(q);
  }
  return byPriority(sorted);
}
