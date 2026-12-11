import { describe, expect, it } from 'vitest';
import { basicAnalyze } from '../server/basicAnalyze';
import { extractFacts, unsupportedFacts } from '../shared/trust/factTokens';
import { trustCheck } from '../shared/trust/trustCheck';

describe('Indian amounts', () => {
  it('treats every spelling of one amount as equal', () => {
    for (const spelling of [
      '\u20B91,50,000',
      'Rs 1,50,000',
      'Rs. 150000',
      'INR 1.5 lakh',
      '1.5 lakhs',
      '150k',
    ]) {
      expect(extractFacts(spelling)).toContain('150000');
    }
    expect(extractFacts('Rs 40k')).toContain('40000');
    expect(extractFacts('\u20B92 crore')).toContain('20000000');
  });

  it('matches 1.5 lakh against 1,50,000 but not against 15 lakh', () => {
    expect(unsupportedFacts('\u20B91.5 lakh', 'budget is \u20B91,50,000')).toEqual([]);
    expect(unsupportedFacts('\u20B915 lakh', 'budget is \u20B91,50,000')).toEqual(['1500000']);
  });

  it('blocks a confirmed item whose rupee amount is not in its quote', () => {
    const text = 'Our budget is \u20B940,000 and we want a website for our shop in Pune.';
    const r = trustCheck(text, {
      title: null,
      items: [
        {
          id: 'a',
          category: 'constraints',
          status: 'confirmed',
          text: 'Budget is \u20B950,000',
          quotes: ['Our budget is \u20B940,000'],
          reason: 'x',
        },
      ],
      questions: [],
    });
    expect(r.items[0]?.status).toBe('unclear');
    expect(r.items[0]?.blocked).toContain('50000');
    expect(r.trust.claimsBlocked).toBe(1);
  });

  it('keeps an item that says 1.5 lakh when the quote says 1,50,000', () => {
    const text = 'Our budget is \u20B91,50,000, fixed. Please build the site.';
    const r = trustCheck(text, {
      title: null,
      items: [
        {
          id: 'a',
          category: 'constraints',
          status: 'confirmed',
          text: 'Budget of 1.5 lakh',
          quotes: ['Our budget is \u20B91,50,000, fixed'],
          reason: 'x',
        },
      ],
      questions: [],
    });
    expect(r.items[0]?.status).toBe('confirmed');
  });
});

describe('basicAnalyze with Indian text', () => {
  const text =
    'Namaste, we need a website for our sweet shop in Pune. Budget is Rs 40k. We want it live before Diwali.';
  const r = trustCheck(text, basicAnalyze(text));

  it('recognises rupee budgets and festival dates', () => {
    expect(r.items.find((i) => i.quotes[0]?.text === 'Budget is Rs 40k')?.category).toBe(
      'constraints',
    );
    expect(r.items.find((i) => i.quotes[0]?.text.includes('Diwali'))?.category).toBe('dates');
    expect(r.items.some((i) => i.text === 'Budget not stated')).toBe(false);
  });
});
