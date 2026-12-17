// Builds the final brief by code: Confirmed request points plus clear client answers.
// Anything still open stays "To be confirmed".
import { CATEGORY_IDS, CATEGORY_LABELS } from '../categories';
import type { FinalBrief, FinalEntry, Point, QuestionDoc } from './types';

export type QuestionWithId = QuestionDoc & { id: string };

export const TO_BE_CONFIRMED = 'To be confirmed';

const covers = (q: QuestionDoc, pointId: string): boolean =>
  q.pointId === pointId || q.alsoFor.includes(pointId);

/** True when every question has a clear answer, or the freelancer accepted it as To be confirmed. */
export function allQuestionsSettled(questions: QuestionDoc[]): boolean {
  return questions.every(
    (q) => q.status === 'clear' || (q.status === 'not_decided' && q.acceptedAsTbc),
  );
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
    add(point.category, { key: point.id, text: TO_BE_CONFIRMED, source: 'tbc', topic: point.text });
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
