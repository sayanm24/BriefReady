// Runs a request through the same pure steps as the portal (Basic mode, trust check, questions,
// client answers, final brief) without Firestore, so tests can read the brief end to end.
import { basicAnalyze } from '../server/basicAnalyze';
import { buildQuestions } from '../shared/build/buildQuestions';
import { answerToPoint } from '../shared/flow/answerPoint';
import { buildFinalBrief, type QuestionWithId } from '../shared/flow/finalBrief';
import type { FinalBrief, Point } from '../shared/flow/types';
import { checkAnswer } from '../shared/flow/vagueAnswer';
import { trustCheck } from '../shared/trust/trustCheck';

export interface SimResult {
  points: Point[];
  questions: QuestionWithId[];
  first: FinalBrief;
  final: FinalBrief;
}

/** `answer` returns the client's reply to a question, or null for "Not decided yet". */
export function simulate(message: string, answer: (question: string) => string | null): SimResult {
  const checked = trustCheck(message, basicAnalyze(message));
  const asked = buildQuestions({ ...checked, mode: 'basic', cached: false }, message);
  let points: Point[] = checked.items.map((i) => ({ ...i, source: 'request' }));
  const ids = new Set(points.map((p) => p.id));
  let questions: QuestionWithId[] = asked.map((q, order) => ({
    id: `q${order + 1}`,
    text: q.question,
    why: q.why,
    priority: q.priority,
    pointId: q.itemId ?? null,
    alsoFor: (q.alsoFor ?? []).filter((id) => ids.has(id)),
    order,
    status: 'open',
    answers: [],
    acceptedAsTbc: false,
  }));
  const first = buildFinalBrief('Brief', points, questions);
  for (const q of questions) {
    const text = answer(q.text);
    const check = text === null ? null : checkAnswer(q.text, text);
    const point = text !== null && check?.clear ? answerToPoint(q.id, q, text, points) : null;
    const status = point ? 'clear' : text === null ? 'not_decided' : 'vague';
    points = points.filter((p) => p.questionId !== q.id);
    if (point) points.push(point);
    questions = questions.map((x) => (x.id === q.id ? { ...x, status } : x));
  }
  return { points, questions, first, final: buildFinalBrief('Brief', points, questions) };
}

/** Every line of a final brief, as the client reads it. */
export function briefLines(brief: FinalBrief): string[] {
  return brief.sections.flatMap((s) =>
    s.entries.map((e) => (e.source === 'tbc' ? `${e.topic ?? ''}: To be confirmed` : e.text)),
  );
}
