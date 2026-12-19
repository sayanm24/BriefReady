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
  const text =
    tidyAnswer(question.text, match.text) ??
    topicLine(questionTopic(question.text, CATEGORY_LABELS[category]), match.text);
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
