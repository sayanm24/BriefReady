// Builds the final brief by code: Confirmed request points plus clear client answers.
// Anything still open stays "To be confirmed".
import { CATEGORY_IDS, CATEGORY_LABELS } from '../categories';
import type { FinalBrief, FinalEntry, Point, QuestionDoc } from './types';

export type QuestionWithId = QuestionDoc & { id: string };

export const TO_BE_CONFIRMED = 'To be confirmed';

const covers = (q: QuestionDoc, pointId: string): boolean =>
  q.pointId === pointId || q.alsoFor.includes(pointId);

/**
 * True when every question is either clear or answered "Not decided yet". An undecided point does
 * not block approval: it goes into the final brief as "To be confirmed: <what>".
 */
export function allQuestionsSettled(questions: QuestionDoc[]): boolean {
  return questions.every(isQuestionSettled);
}

export const isQuestionSettled = (q: Pick<QuestionDoc, 'status'>): boolean =>
  q.status === 'clear' || q.status === 'not_decided';

/** Questions that still need an answer (open or vague), in order. */
export function questionsLeft<T extends Pick<QuestionDoc, 'status'>>(questions: T[]): T[] {
  return questions.filter((q) => !isQuestionSettled(q));
}

/** What an undecided point is about: the point's own words, never a bare category name. */
function tbcTopic(point: Point, question: QuestionDoc | undefined): string {
  const text = point.text.trim();
  const bare =
    !text || CATEGORY_IDS.some((id) => CATEGORY_LABELS[id].toLowerCase() === text.toLowerCase());
  return bare && question ? question.text : text;
}

export function buildFinalBrief(
  title: string,
  points: Point[],
  questions: QuestionWithId[],
): FinalBrief {
  const answers = points.filter((p) => p.source === 'answer' && p.status === 'confirmed');
  const answerFor = (questionId: string): Point | undefined =>
    answers.find((a) => a.questionId === questionId);
  const used = new Set<string>();
  const byCategory = new Map<string, FinalEntry[]>();
  const add = (category: string, entry: FinalEntry) =>
    byCategory.set(category, [...(byCategory.get(category) ?? []), entry]);

  for (const point of points.filter((p) => p.source === 'request')) {
    if (point.status === 'confirmed') {
      add(point.category, {
        key: point.id,
        text: point.text,
        source: 'request',
        quote: point.quotes[0]?.text,
      });
      continue;
    }
    const question = questions.find((q) => covers(q, point.id));
    const answer = question && question.status === 'clear' ? answerFor(question.id) : undefined;
    if (answer && used.has(answer.id)) continue; // one answer settled several points: show it once
    if (answer) {
      used.add(answer.id);
      add(point.category, {
        key: point.id,
        text: answer.text,
        source: 'answer',
        quote: answer.quotes[0]?.text,
        topic: answer.topic,
      });
      continue;
    }
    const topic = tbcTopic(point, question);
    add(point.category, {
      key: point.id,
      text: `${TO_BE_CONFIRMED}: ${topic}`,
      source: 'tbc',
      topic,
    });
  }

  // "Not decided yet" on a question that was not about a listed point: keep it To be confirmed.
  for (const question of questions) {
    if (question.status !== 'not_decided' || question.pointId || question.alsoFor.length) continue;
    add('open_decisions', {
      key: `q:${question.id}`,
      text: `${TO_BE_CONFIRMED}: ${question.text}`,
      source: 'tbc',
      topic: question.text,
    });
  }

  // Answers to questions that were not about a listed point (for example a gap like hosting).
  for (const answer of answers) {
    if (used.has(answer.id) || answer.resolves) continue;
    const question = questions.find((q) => q.id === answer.questionId);
    if (!question || question.status !== 'clear') continue;
    add(answer.category, {
      key: `q:${question.id}`,
      text: answer.text,
      source: 'answer',
      quote: answer.quotes[0]?.text,
      topic: answer.topic,
    });
  }

  return {
    title,
    sections: CATEGORY_IDS.filter((id) => byCategory.has(id)).map((id) => ({
      id,
      label: CATEGORY_LABELS[id],
      entries: byCategory.get(id) ?? [],
    })),
  };
}
