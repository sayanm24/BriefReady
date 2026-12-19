// Builds the final brief by code: Confirmed request points plus clear client answers.
// Anything still open stays "To be confirmed".
import { CATEGORY_IDS, CATEGORY_LABELS, type CategoryId } from '../categories';
import { questionTopic } from './answerTopic';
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

/**
 * What an undecided point is about: the question's topic ("Hosting and domain"), else the point's
 * own words, never a bare category name.
 */
function tbcTopic(point: Point, question: QuestionDoc | undefined): string {
  const text = point.text.trim();
  const bare =
    !text || CATEGORY_IDS.some((id) => CATEGORY_LABELS[id].toLowerCase() === text.toLowerCase());
  const own = bare && question ? question.text : text;
  return question ? questionTopic(question.text, own) : own;
}

const tbcText = (topic: string) => `${topic}: ${TO_BE_CONFIRMED}`;

/** The vague words in a point's quote: "about 60" for the term "about" in "about 60 products". */
export function vaguePhrase(point: Pick<Point, 'quotes' | 'text' | 'vagueTerm'>): string | null {
  const term = point.vagueTerm?.trim();
  if (!term) return null;
  const source = point.quotes[0]?.text ?? point.text;
  const at = source.toLowerCase().indexOf(term.toLowerCase());
  if (at < 0) return term;
  const tail = /^\s+(?:₹\s*)?[\d,.]+(?:\s*(?:k|lakhs?|%))?/i.exec(source.slice(at + term.length));
  return source.slice(at, at + term.length + (tail?.[0].length ?? 0));
}

/**
 * True when a point holds more than its vague words, for example "A Shopify store with about 60
 * products, in Hindi and English": an answer to "about 60" must not replace the rest.
 */
// A hedge ("probably Android and iPhone", "maybe through Paytm") makes the whole point open, so
// nothing in it is listed as Agreed. An approximation ("about 60 products") leaves the rest agreed.
const HEDGE =
  /^(?:maybe|perhaps|probably|possibly|might|not sure|some(?: kind of)?|or something|let'?s see|-?ish)$/i;

function holdsOtherFacts(point: Point): boolean {
  const phrase = vaguePhrase(point);
  if (!phrase) return false;
  if (HEDGE.test(point.vagueTerm?.trim() ?? '')) return false;
  const rest = point.text
    .toLowerCase()
    .replace(phrase.toLowerCase(), ' ')
    .split(/[^a-z0-9₹]+/)
    .filter(
      (w) => w.length > 2 && !['the', 'and', 'with', 'for', 'our', 'need', 'want'].includes(w),
    );
  return rest.length > 2;
}

// An answered open decision is no longer open: it goes to the section its topic belongs to.
const SETTLED_SECTION: Record<string, CategoryId> = {
  'Hosting and domain': 'responsibilities',
  Maintenance: 'responsibilities',
  'Final approval': 'responsibilities',
  'Content updates': 'responsibilities',
  Languages: 'features',
  Notifications: 'features',
  Payments: 'features',
  Logins: 'features',
  'Admin panel': 'features',
  Integrations: 'features',
  Analytics: 'features',
  References: 'constraints',
  Design: 'constraints',
  Platform: 'constraints',
  Platforms: 'constraints',
  Budget: 'constraints',
  'Launch date': 'dates',
  Deadline: 'dates',
  Date: 'dates',
};

/** Where an answer is filed: its own section, unless it settles an Open decision. */
export function answerSection(category: string, question: string | undefined): string {
  if (category !== 'open_decisions' || !question) return category;
  const to = SETTLED_SECTION[questionTopic(question, '')];
  if (to) return to;
  return /^who\b|\bwho (?:will|is|should|would|can)\b/i.test(question.trim())
    ? 'responsibilities'
    : category;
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

  const openFor = new Set<string>();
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
      const quote = answer.quotes[0]?.text;
      const phrase = vaguePhrase(point);
      // The answer settles the vague part only: the point's other facts and its quote stay.
      const keep = holdsOtherFacts(point);
      const text = keep && quote ? `${point.text} (Client's answer: "${quote}")` : answer.text;
      add(answerSection(point.category, answer.topic ?? question?.text), {
        key: point.id,
        text,
        source: 'answer',
        quote,
        ...(keep && point.quotes[0] ? { requestQuote: point.quotes[0].text } : {}),
        topic: answer.topic ? questionTopic(answer.topic) : undefined,
        question: answer.topic,
        // The whole point before and after, so Compare reads as a sentence, not a lone word.
        ...(phrase && quote ? { change: { from: point.text, to: text } } : {}),
      });
      continue;
    }
    // Only the vague part is undecided: the rest of the point stays, in the client's words.
    const keep = holdsOtherFacts(point);
    // Two conflicting points under one open question ("10 March", "25 March"): one line.
    if (!keep && question && openFor.has(question.id)) continue;
    if (question) openFor.add(question.id);
    const topic = keep
      ? questionTopic(question?.text ?? '', point.text)
      : tbcTopic(point, question);
    if (keep)
      add(point.category, {
        key: `${point.id}:stated`,
        text: point.text,
        source: 'request',
        quote: point.quotes[0]?.text,
      });
    add(point.category, {
      key: point.id,
      text: tbcText(topic),
      source: 'tbc',
      topic,
    });
  }

  // "Not decided yet" on a question that was not about a listed point: keep it To be confirmed.
  for (const question of questions) {
    if (question.status !== 'not_decided' || question.pointId || question.alsoFor.length) continue;
    const topic = questionTopic(question.text, question.text);
    add('open_decisions', {
      key: `q:${question.id}`,
      text: tbcText(topic),
      source: 'tbc',
      topic,
    });
  }

  // Answers to questions that were not about a listed point (for example a gap like hosting).
  for (const answer of answers) {
    if (used.has(answer.id) || answer.resolves) continue;
    const question = questions.find((q) => q.id === answer.questionId);
    if (!question || question.status !== 'clear') continue;
    add(answerSection(answer.category, question.text), {
      key: `q:${question.id}`,
      text: answer.text,
      source: 'answer',
      quote: answer.quotes[0]?.text,
      topic: questionTopic(question.text),
      question: question.text,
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
