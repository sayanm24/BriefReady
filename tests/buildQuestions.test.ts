import { describe, expect, it } from 'vitest';
import { buildQuestions } from '../shared/build/buildQuestions';
import { RESULT } from './fixtures';

describe('buildQuestions', () => {
  it('keeps its own questions, at most 7, high priority first', () => {
    const qs = buildQuestions(RESULT);
    expect(qs.length).toBeGreaterThanOrEqual(2);
    expect(qs.length).toBeLessThanOrEqual(7);
    expect(qs[0]?.id).toBe('q2');
    const order = qs.map((q) => ({ high: 0, medium: 1, low: 2 })[q.priority]);
    expect(order).toEqual([...order].sort());
  });

  it('caps at 7', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      id: `x${i}`,
      priority: i % 2 ? ('low' as const) : ('high' as const),
      question: `Q${i}?`,
      why: '',
    }));
    const qs = buildQuestions({ ...RESULT, questions: many });
    expect(qs).toHaveLength(7);
    expect(qs.slice(0, 6).every((q) => q.priority === 'high')).toBe(true);
  });

  it('does not duplicate standard questions', () => {
    const ids = buildQuestions({ ...RESULT, questions: [] }).map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
