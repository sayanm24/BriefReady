// Turns a clear client answer into a Confirmed point that quotes the client's exact words.
import { CATEGORY_LABELS, type CategoryId } from '../categories';
import { unsupportedFacts } from '../trust/factTokens';
import { findQuote } from '../trust/findQuote';
import type { Point, QuestionDoc } from './types';
import { questionTopic, topicLine } from './answerTopic';
import { tidyAnswer } from './tidyAnswer';
import { questionKind } from './vagueAnswer';

const MAX_QUOTE = 280;

/**
 * The quote: the whole answer, or for a long answer the one sentence that holds every number,
 * date and amount in it. If no single sentence does, the whole answer is quoted.
 */
export function answerQuote(answer: string): string {
  const text = answer.trim();
  if (text.length <= MAX_QUOTE) return text;
  const sentences = text.split(/(?<=[.!?])\s+/);
  const holdsAll = sentences.find(
    (s) => s.length <= MAX_QUOTE && /\d/.test(s) && unsupportedFacts(text, s).length === 0,
  );
  return holdsAll ?? text;
}

const LABELS = new Set(Object.values(CATEGORY_LABELS).map((l) => l.toLowerCase()));

/**
 * A topic from the question's own words when no known topic fits: "Who can edit the menus?" →
 * "Who can edit the menus". Never a section label, and never a number (the label adds no facts).
 */
export function fallbackTopic(question: string): string {
  const own = question
    .replace(/"[^"]*"|“[^”]*”/g, ' ')
    .split(/[?,;]/)[0]
    ?.replace(
      /^\s*(?:and|also|so|please|could you (?:tell me|confirm)|can you (?:tell me|confirm))\s+/i,
      '',
    )
    .replace(/\s+/g, ' ')
    .trim();
  if (!own || /\d/.test(own) || own.split(' ').length > 8) return 'Answer';
  return own.charAt(0).toUpperCase() + own.slice(1);
}

/** "Topic: the client's words", with the label never doubled ("Features: Features: …"). */
function answerLine(question: string, answer: string): string {
  const fallback = fallbackTopic(question);
  const found = questionTopic(question, fallback);
  const topic = LABELS.has(found.toLowerCase()) ? fallback : found;
  let words = answer.trim();
  // Drop a label the answer already starts with ("Features: only managers" → "only managers").
  for (let i = 0; i < 2; i++) {
    const head = /^([^:]{1,40}):\s*/.exec(words);
    if (!head?.[1]) break;
    const h = head[1].trim().toLowerCase();
    if (!LABELS.has(h) && h !== topic.toLowerCase()) break;
    words = words.slice(head[0].length);
  }
  return topicLine(topic, words || answer.trim());
}

function categoryFor(question: string, linked: Point | undefined): CategoryId {
  if (linked) return linked.category;
  const kind = questionKind(question);
  if (kind === 'date') return 'dates';
  if (kind === 'money') return 'constraints';
  return 'open_decisions';
}

/**
 * Builds the point, then runs the same trust rules as the request: the quote must be found in the
 * answer, and every number, date and amount in the point must appear in the quote.
 * Returns null when the check fails.
 */
export function answerToPoint(
  questionId: string,
  question: Pick<QuestionDoc, 'text' | 'pointId'>,
  answer: string,
  points: Point[],
): Point | null {
  const linked = points.find((p) => p.id === question.pointId);
  const match = findQuote(answer, answerQuote(answer));
  if (!match) return null;
  const category = categoryFor(question.text, linked);
  // A short tidy line when one can be built from the client's own words, else the answer itself,
  // always under the question's topic: "Languages: English and Marathi". The quote stays exact.
  const text = tidyAnswer(question.text, match.text) ?? answerLine(question.text, match.text);
  if (unsupportedFacts(answer, match.text).length > 0) return null;
  if (unsupportedFacts(text, answer).length > 0) return null;
  return {
    id: `a-${questionId}`,
    category,
    status: 'confirmed',
    text,
    quotes: [match],
    reason: "Confirmed by the client's answer.",
    source: 'answer',
    questionId,
    topic: question.text,
    resolves: linked?.id,
  };
}
