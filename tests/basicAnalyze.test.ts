import { describe, expect, it } from 'vitest';
import { basicAnalyze } from '../server/basicAnalyze';
import { trustCheck } from '../shared/trust/trustCheck';

const TEXT =
  'Hi there! We need a modern website for our bakery. It should have an online order form. ' +
  'Our budget is around $2,000. Later: we can\u2019t go over $1,500. We open on 15 May.';

describe('basicAnalyze', () => {
  const ai = basicAnalyze(TEXT);
  const result = trustCheck(TEXT, ai);

  it('quotes only exact substrings so nothing is blocked', () => {
    expect(result.trust.claimsBlocked).toBe(0);
    for (const item of ai.items) for (const q of item.quotes) expect(TEXT).toContain(q);
  });

  it('files sentences by keyword', () => {
    const cat = (needle: string) => result.items.find((i) => i.text.includes(needle))?.category;
    expect(cat('order form')).toBe('features');
    expect(cat('15 May')).toBe('dates');
  });

  it('marks vague wording unclear', () => {
    const site = result.items.find((i) => i.text.includes('website'));
    expect(site).toMatchObject({ status: 'unclear', vagueTerm: 'modern' });
  });

  it('shows differing budget figures as one unclear item with both quotes', () => {
    const budget = result.items.find((i) => i.category === 'constraints');
    expect(budget?.status).toBe('unclear');
    expect(budget?.quotes).toHaveLength(2);
  });

  it('adds standard missing decisions only when absent', () => {
    const missing = result.items.filter((i) => i.status === 'missing').map((i) => i.text);
    expect(missing).toContain('Hosting not stated');
    expect(missing).not.toContain('Budget not stated');
    expect(missing).not.toContain('Deadline not stated');
  });

  it('asks a question for every unclear or missing item', () => {
    for (const item of result.items.filter((i) => i.status !== 'confirmed')) {
      expect(result.questions.some((q) => q.itemId === item.id)).toBe(true);
    }
  });
});

describe('basicAnalyze clauses', () => {
  const SMOKE =
    'Hi, we need a modern website for our bakery ASAP. It should have an online order form and show our menu. Budget around $500.';
  const result = trustCheck(SMOKE, basicAnalyze(SMOKE));
  const quotes = result.items.flatMap((i) => i.quotes.map((q) => q.text));

  it('quotes the shortest clause that carries the point', () => {
    expect(quotes).toEqual(
      expect.arrayContaining([
        'a modern website for our bakery',
        'an online order form',
        'show our menu',
        'ASAP',
        'Budget around $500',
      ]),
    );
    expect(quotes.some((q) => /^hi\b/i.test(q))).toBe(false);
  });

  it('keeps the budget as an unclear constraint with its vague term', () => {
    const budget = result.items.find((i) => i.quotes.some((q) => q.text === 'Budget around $500'));
    expect(budget).toMatchObject({
      category: 'constraints',
      status: 'unclear',
      vagueTerm: 'around',
    });
  });

  it('turns ASAP into an unclear date', () => {
    const asap = result.items.find((i) => i.quotes.some((q) => q.text === 'ASAP'));
    expect(asap).toMatchObject({ category: 'dates', status: 'unclear', vagueTerm: 'asap' });
  });

  it('gives every vague-word item a vagueTerm', () => {
    for (const i of result.items.filter((x) => x.status === 'unclear'))
      expect(i.vagueTerm).toBeTruthy();
  });

  it('does not split a point whose second half has no meaning alone', () => {
    const t = 'Customers must be able to pay by card and by PayPal.';
    const quotesOut = trustCheck(t, basicAnalyze(t)).items.flatMap((i) =>
      i.quotes.map((q) => q.text),
    );
    expect(quotesOut.some((q) => q.includes('by card and by PayPal'))).toBe(true);
  });
});

describe('basicAnalyze deadlines', () => {
  it('does not treat opening hours as a deadline', () => {
    const r = basicAnalyze('Restaurant website showing opening hours and menu');
    expect(r.items.map((i) => i.text)).toContain('Deadline not stated');
  });

  it('counts "in 48 hours" as a deadline', () => {
    const r = basicAnalyze('Need a site for my restaurant, deliver in 48 hours');
    expect(r.items.map((i) => i.text)).not.toContain('Deadline not stated');
  });

  const run = (t: string) => {
    const result = trustCheck(t, basicAnalyze(t));
    for (const i of result.items) for (const q of i.quotes) expect(t).toContain(q.text);
    expect(result.trust.claimsBlocked).toBe(0);
    const missing = result.items.filter((i) => i.status === 'missing').map((i) => i.text);
    const dates = result.items.filter((i) => i.category === 'dates' && i.status !== 'missing');
    return { result, missing, dates };
  };

  it('cuts "in 3 days" out as its own date and keeps the deliverable', () => {
    const { result, missing, dates } = run('I want a website for e commerce in 3 days');
    expect(dates.map((d) => d.text.toLowerCase())).toEqual(['in 3 days']);
    expect(dates[0]?.status).toBe('confirmed');
    expect(result.items.find((i) => i.category === 'deliverables')?.text.toLowerCase()).toBe(
      'a website for e commerce',
    );
    expect(missing).not.toContain('Deadline not stated');
  });

  it.each([
    ['launch within 2 weeks', 'within 2 weeks'],
    ['need it by Friday', 'by Friday'],
    ['ready by tomorrow', 'by tomorrow'],
    ['deliver by 15th', 'by 15th'],
  ])('treats "%s" as a stated deadline', (t, phrase) => {
    const { missing, dates } = run(t);
    expect(missing).not.toContain('Deadline not stated');
    expect(dates.some((d) => d.text.includes(phrase))).toBe(true);
  });

  it('finds both deadline and budget in one sentence', () => {
    const { missing } = run('website in 10 days and budget ₹20,000');
    expect(missing).not.toContain('Deadline not stated');
    expect(missing).not.toContain('Budget not stated');
  });

  it('does not read weekday names inside other words', () => {
    const { missing, dates } = run('We need a Sunset themed site for our Saturnalia shop');
    expect(dates).toHaveLength(0);
    expect(missing).toContain('Deadline not stated');
  });
});

describe('basicAnalyze judge re-test cases', () => {
  const find = (msg: string, part: string) =>
    basicAnalyze(msg).items.find((i) => i.text.toLowerCase().includes(part.toLowerCase()));

  it('treats "if possible" as a wish, not a confirmed date', () => {
    expect(find('We want it live by 15 January if possible.', '15 January')?.status).toBe(
      'unclear',
    );
  });

  it('marks both dates unclear when the client corrects themselves', () => {
    const items = basicAnalyze(
      'We need an app. Launch 1 March, no wait, launch 10 February.',
    ).items.filter((i) => i.category === 'dates');
    expect(items.length).toBeGreaterThanOrEqual(2);
    expect(items.every((i) => i.status === 'unclear')).toBe(true);
  });

  it('marks "8 November or 15 November" unclear', () => {
    expect(find('The sangeet is on 8 November or 15 November.', 'November')?.status).toBe(
      'unclear',
    );
  });

  it('keeps separate milestone dates confirmed', () => {
    const items = basicAnalyze(
      'First milestone due 15 January. Full tool live by 31 March.',
    ).items.filter((i) => i.category === 'dates');
    expect(items.every((i) => i.status === 'confirmed')).toBe(true);
  });

  it('picks up a family member sending material as a responsibility', () => {
    expect(find('My brother will send the photos.', 'brother')?.category).toBe('responsibilities');
  });
});
