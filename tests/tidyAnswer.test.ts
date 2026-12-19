import { describe, expect, it } from 'vitest';
import { answerToPoint } from '../shared/flow/answerPoint';
import { finalBriefMarkdown } from '../shared/flow/finalMarkdown';
import { clientWhy, tidyAnswer } from '../shared/flow/tidyAnswer';
import { unsupportedFacts } from '../shared/trust/factTokens';

const MONEY_Q = 'What is your budget for this project?';
const DATE_Q = 'What exact date should the website go live?';
const COUNT_Q = 'How many pages do you need?';

describe('tidyAnswer', () => {
  it.each([
    [MONEY_Q, 'i can give 50k', 'Budget: ₹50,000'],
    [MONEY_Q, 'Rs 1,50,000 including hosting', 'Budget: ₹1,50,000'],
    [MONEY_Q, '1.5 lakh total', 'Budget: ₹1,50,000'],
    [MONEY_Q, '₹40,000', 'Budget: ₹40,000'],
    [DATE_Q, 'launch on 14 march 2027 please', 'Launch date: 14 March 2027'],
    [DATE_Q, 'By 10th February, before the Holi sale.', 'Launch date: 10th February'],
    [COUNT_Q, '5 pages: Home, Menu, About, Gallery, Contact', 'Number of pages: 5'],
  ])('%s / "%s" → "%s"', (q, a, line) => {
    const out = tidyAnswer(q, a);
    expect(out).toBe(line);
    // Only numbers, dates and amounts from the client's own words.
    expect(unsupportedFacts(out ?? '', a)).toEqual([]);
  });

  it('gives no tidy line when there is no fact to tidy', () => {
    expect(tidyAnswer('Who will write the text?', 'My sister Anjali')).toBeNull();
    expect(tidyAnswer('Do you need a login?', 'Yes')).toBeNull();
  });

  it('keeps the exact quote next to the tidy line in the point and the Markdown', () => {
    const point = answerToPoint('q1', { text: MONEY_Q, pointId: null }, 'i can give 50k', []);
    expect(point?.text).toBe('Budget: ₹50,000');
    expect(point?.quotes[0]?.text).toBe('i can give 50k');
    const md = finalBriefMarkdown(
      {
        title: 'Cafe site',
        sections: [
          {
            id: 'constraints',
            label: 'Constraints',
            entries: [
              {
                key: 'q:q1',
                text: point?.text ?? '',
                source: 'answer',
                quote: point?.quotes[0]?.text,
              },
            ],
          },
        ],
      },
      { freelancer: 'Arjun', client: 'Priya', approvedOn: '19 Dec 2026', version: 3 },
    );
    expect(md).toContain(`- Budget: ₹50,000 (Client's answer: "i can give 50k")`);
  });
});

describe('clientWhy', () => {
  it('speaks to the client in plain words', () => {
    expect(clientWhy('What look and colours do you want?')).toBe(
      'This helps the designer match the look you want.',
    );
    expect(clientWhy(MONEY_Q)).toMatch(/budget/);
    expect(clientWhy('Which features do you need?')).not.toMatch(/\bask\b/i);
  });
});
