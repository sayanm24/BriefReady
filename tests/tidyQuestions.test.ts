import { describe, expect, it } from 'vitest';
import { buildQuestions } from '../shared/build/buildQuestions';
import {
  conflictingDates,
  datePhrase,
  dedupeQuestions,
  fallbackQuestion,
  normaliseQuestion,
} from '../shared/build/tidyQuestions';
import { trustCheck } from '../shared/trust/trustCheck';
import type { AnalyzeResult, ReviewItem } from '../shared/types';

const point = (id: string, quote: string, extra: Partial<ReviewItem> = {}): ReviewItem => ({
  id,
  category: 'dates',
  status: 'unclear',
  text: quote,
  quotes: [{ text: quote, start: 0, end: quote.length }],
  reason: 'Two dates.',
  ...extra,
});

describe('normaliseQuestion', () => {
  it('ignores case, punctuation and spacing', () => {
    expect(normaliseQuestion('  What is the BUDGET?? ')).toBe(
      normaliseQuestion('what is the budget'),
    );
  });
});

describe('datePhrase', () => {
  it.each([
    ['Launch 10 February', '10 February'],
    ['by March 3rd please', 'March 3rd'],
    ['go live 15/08', '15/08'],
    ['ready by Friday', 'Friday'],
  ])('finds the date in "%s"', (text, expected) => {
    expect(datePhrase(point('a', text))).toBe(expected);
  });

  it('returns null when there is no date', () => {
    expect(datePhrase(point('a', 'soon'))).toBeNull();
  });
});

describe('fallbackQuestion', () => {
  it('asks which date is right when two open date points disagree', () => {
    const items = [point('a', 'Launch 10 February'), point('b', 'actually 15 February')];
    expect(fallbackQuestion(items[0] as ReviewItem, items)).toBe(
      'You mentioned both 10 February and 15 February. Which is the launch date?',
    );
    // Both points get the same wording, so dedupe merges them into one question.
    expect(fallbackQuestion(items[1] as ReviewItem, items)).toBe(
      fallbackQuestion(items[0] as ReviewItem, items),
    );
  });

  it('never repeats the point text as "Could you clarify: …?"', () => {
    const items = [point('a', 'Launch 10 February')];
    expect(fallbackQuestion(items[0] as ReviewItem, items)).not.toMatch(/^Could you clarify/);
  });

  it('ignores confirmed date points when looking for a conflict', () => {
    const items = [
      point('a', 'Launch 10 February'),
      point('b', 'kickoff 2 January', { status: 'confirmed' }),
    ];
    expect(conflictingDates(items[0] as ReviewItem, items)).toEqual([]);
  });
});

describe('dedupeQuestions', () => {
  it('drops a question with the same wording and moves its point onto the kept one', () => {
    const out = dedupeQuestions([
      { id: 'q1', itemId: 'a', question: 'Which date?' },
      { id: 'q2', itemId: 'b', question: 'which date' },
    ]);
    expect(out).toEqual([{ id: 'q1', itemId: 'a', question: 'Which date?', alsoFor: ['b'] }]);
  });

  it('keeps one question per point', () => {
    const out = dedupeQuestions([
      { id: 'q1', itemId: 'a', question: 'What is the budget?' },
      { id: 'q2', itemId: 'a', question: 'Could you clarify: budget?' },
    ]);
    expect(out.map((q) => q.id)).toEqual(['q1']);
  });

  it('treats a point covered through alsoFor as already asked', () => {
    const out = dedupeQuestions([
      { id: 'q1', itemId: 'a', alsoFor: ['b'], question: 'Which date?' },
      { id: 'q2', itemId: 'b', question: 'When is launch?' },
    ]);
    expect(out.map((q) => q.id)).toEqual(['q1']);
  });

  it('keeps different questions without a point', () => {
    const out = dedupeQuestions([
      { id: 'q1', question: 'Who hosts it?' },
      { id: 'q2', question: 'Who writes content?' },
    ]);
    expect(out).toHaveLength(2);
  });
});

describe('question builders use the tidy-up', () => {
  const TEXT = 'Launch 10 February. Actually make it 15 February.';
  const ai = {
    title: null,
    items: [
      {
        id: 'i1',
        category: 'dates' as const,
        status: 'unclear' as const,
        text: 'Launch 10 February',
        quotes: ['Launch 10 February'],
        reason: 'Two dates.',
      },
      {
        id: 'i2',
        category: 'dates' as const,
        status: 'unclear' as const,
        text: 'Launch 15 February',
        quotes: ['15 February'],
        reason: 'Two dates.',
      },
    ],
    questions: [],
  };

  it('trustCheck writes one conflict question for both dates', () => {
    const out = trustCheck(TEXT, ai);
    expect(out.questions).toHaveLength(1);
    expect(out.questions[0]?.question).toBe(
      'You mentioned both 10 February and 15 February. Which is the launch date?',
    );
    expect(out.questions[0]?.alsoFor).toEqual(['i2']);
  });

  it('buildQuestions adds no duplicate for a point already asked about', () => {
    const checked = trustCheck(TEXT, ai);
    const result: AnalyzeResult = { ...checked, mode: 'basic', cached: false };
    const qs = buildQuestions(result, TEXT);
    const texts = qs.map((q) => normaliseQuestion(q.question));
    expect(new Set(texts).size).toBe(texts.length);
    expect(qs.filter((q) => q.question.startsWith('Could you clarify'))).toHaveLength(0);
  });
});
