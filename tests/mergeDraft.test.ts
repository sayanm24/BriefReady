import { describe, expect, it } from 'vitest';
import { droppedDraftItems, mergeWithDraft, passesTrustCheck } from '../server/mergeDraft';
import type { AiItem, AiResponse } from '../shared/types';

const TEXT =
  'Need a shop website for my saree business. Customers should pay with UPI or cards. Launch before Diwali.';

const item = (id: string, quote: string, extra: Partial<AiItem> = {}): AiItem => ({
  id,
  category: 'features',
  status: 'confirmed',
  text: quote,
  quotes: [quote],
  reason: 'Stated.',
  ...extra,
});

const response = (items: AiItem[], questions: AiResponse['questions'] = []): AiResponse => ({
  title: null,
  items,
  questions,
});

describe('AI merge rule', () => {
  it('restores a clear draft point the AI dropped ("pay with UPI or cards")', () => {
    const draft = response([
      item('i1', 'a shop website', { category: 'deliverables' }),
      item('i2', 'pay with UPI or cards'),
    ]);
    const ai = response([item('i1', 'a shop website', { category: 'deliverables' })]);
    const merged = mergeWithDraft(TEXT, draft, ai);
    expect(merged.items.map((i) => i.quotes[0])).toContain('pay with UPI or cards');
  });

  it('lets the AI relabel a point: the AI version wins when the quotes overlap', () => {
    const draft = response([item('i1', 'Launch before Diwali', { category: 'dates' })]);
    const ai = response([
      item('a1', 'before Diwali', {
        category: 'dates',
        status: 'unclear',
        vagueTerm: 'before Diwali',
      }),
    ]);
    const merged = mergeWithDraft(TEXT, draft, ai);
    expect(merged.items).toHaveLength(1);
    expect(merged.items[0]?.status).toBe('unclear');
  });

  it('keeps points the AI added', () => {
    const draft = response([item('i1', 'a shop website')]);
    const ai = response([item('i1', 'a shop website'), item('i2', 'saree business')]);
    expect(mergeWithDraft(TEXT, draft, ai).items).toHaveLength(2);
  });

  it('does not restore a draft point whose quote is not in the message', () => {
    const draft = response([item('i1', 'a mobile app')]);
    expect(droppedDraftItems(TEXT, draft, response([]))).toHaveLength(0);
  });

  it('does not restore a draft point whose numbers are not in its quote', () => {
    expect(passesTrustCheck(TEXT, item('i1', 'pay with UPI or cards', { text: 'Pay ₹500' }))).toBe(
      false,
    );
  });

  it('does not restore Missing draft points (they have no quote)', () => {
    const missing = item('m1', '', { status: 'missing', quotes: [], text: 'Budget not stated' });
    expect(droppedDraftItems(TEXT, response([missing]), response([]))).toHaveLength(0);
  });

  it('gives restored points a fresh id when the AI already used it, and brings their question', () => {
    const draft = response(
      [item('i1', 'Launch before Diwali', { category: 'dates', status: 'unclear' })],
      [{ id: 'q-i1', itemId: 'i1', priority: 'high', question: 'Which date?', why: 'Vague.' }],
    );
    const ai = response([item('i1', 'a shop website')]);
    const merged = mergeWithDraft(TEXT, draft, ai);
    expect(merged.items.map((i) => i.id)).toEqual(['i1', 'd-i1']);
    expect(merged.questions).toEqual([
      expect.objectContaining({ id: 'd-q-i1', itemId: 'd-i1', question: 'Which date?' }),
    ]);
  });

  it('returns the AI reply unchanged when nothing was dropped', () => {
    const ai = response([item('i1', 'a shop website')]);
    expect(mergeWithDraft(TEXT, response([item('x', 'a shop website')]), ai)).toBe(ai);
  });
});
