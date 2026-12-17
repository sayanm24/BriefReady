// Writes the fallback question for an open point, and removes duplicate questions.
import type { ReviewItem } from '../types';
import { clarifyQuestion } from './clarify';

interface QuestionLike {
  itemId?: string;
  alsoFor?: string[];
  question: string;
}

const MONTH =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DATE_PHRASE = new RegExp(
  `\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH})|(?:${MONTH})\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\\b`,
  'i',
);

export function normaliseQuestion(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The date words in a point: the first date phrase in its quotes, else in its text. */
export function datePhrase(item: ReviewItem): string | null {
  for (const source of [...item.quotes.map((q) => q.text), item.text]) {
    const m = DATE_PHRASE.exec(source);
    if (m) return m[0];
  }
  return null;
}

/** Other open date points that name a different date from this one. */
export function conflictingDates(item: ReviewItem, items: ReviewItem[]): ReviewItem[] {
  const own = datePhrase(item);
  if (item.category !== 'dates' || item.status === 'confirmed' || !own) return [];
  return items.filter((other) => {
    if (other.id === item.id || other.category !== 'dates' || other.status === 'confirmed')
      return false;
    const theirs = datePhrase(other);
    return theirs !== null && normaliseQuestion(theirs) !== normaliseQuestion(own);
  });
}

/** A real question for an open point; never "Could you clarify: <point text>?". */
export function fallbackQuestion(item: ReviewItem, items: ReviewItem[]): string {
  const rivals = conflictingDates(item, items);
  if (rivals.length > 0) {
    // Same order for every point in the conflict, so their questions match and merge into one.
    const dates = items
      .filter((i) => i === item || rivals.includes(i))
      .map((i) => datePhrase(i) as string);
    const list =
      dates.length === 2
        ? `${dates[0]} and ${dates[1]}`
        : `${dates.slice(0, -1).join(', ')} and ${dates.at(-1)}`;
    return `You mentioned both ${list}. Which is the launch date?`;
  }
  return clarifyQuestion({
    text: item.text,
    category: item.category,
    vagueTerm: item.vagueTerm,
    quote: item.quotes[0]?.text,
  });
}

/**
 * Keeps the first question for each wording and each point. A dropped duplicate's extra points
 * move to the question that was kept, so every point still has a question.
 */
export function dedupeQuestions<Q extends QuestionLike>(questions: Q[]): Q[] {
  const kept: Q[] = [];
  for (const q of questions) {
    const sameText = kept.find(
      (k) => normaliseQuestion(k.question) === normaliseQuestion(q.question),
    );
    const samePoint =
      q.itemId === undefined
        ? undefined
        : kept.find((k) => k.itemId === q.itemId || (k.alsoFor ?? []).includes(q.itemId as string));
    const match = sameText ?? samePoint;
    if (!match) {
      kept.push({ ...q });
      continue;
    }
    const extra = [q.itemId, ...(q.alsoFor ?? [])].filter(
      (id): id is string =>
        id !== undefined && id !== match.itemId && !(match.alsoFor ?? []).includes(id),
    );
    if (extra.length > 0) match.alsoFor = [...(match.alsoFor ?? []), ...extra];
  }
  return kept;
}
