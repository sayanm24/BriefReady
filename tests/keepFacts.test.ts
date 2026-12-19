// Answers must never delete facts: a client's answer settles the vague part of a point, and every
// fact the client stated stays in the final brief with its own quote.
import { describe, expect, it } from 'vitest';
import { sampleAnswer, SEED_JOBS } from '../server/api/judgeDemo';
import { answerToPoint } from '../shared/flow/answerPoint';
import { compareVersions, settledChange } from '../shared/flow/compareVersions';
import { buildFinalBrief, type QuestionWithId } from '../shared/flow/finalBrief';
import type { Point } from '../shared/flow/types';
import { questionKind } from '../shared/flow/vagueAnswer';
import { briefLines, simulate } from './flowSim';

/** A plain, clear answer a client might give, by what the question asks. */
function reply(question: string): string | null {
  if (/approv/i.test(question)) return 'I give final approval, Priya Sharma.';
  if (/notif/i.test(question)) return 'WhatsApp only.';
  if (/platform|android|iphone|website, an/i.test(question)) return 'An Android app first.';
  if (/host|domain/i.test(question)) return null;
  switch (questionKind(question)) {
    case 'count':
      return /products/i.test(question) ? '60 products at launch.' : '12 at launch.';
    case 'date':
      return 'Launch on 25 March 2027.';
    case 'money':
      return 'Our budget is ₹90,000 in total.';
    case 'who':
      return 'My brother Rohan will update products.';
    default:
      return 'Yes, please include it.';
  }
}

const CASES: { name: string; message: string; facts: string[] }[] = [
  {
    name: 'the seeded saree store',
    message: SEED_JOBS.ready.message,
    facts: ['Shopify', 'Hindi and English', 'cash on delivery and Razorpay', '15 March'],
  },
  {
    name: 'a WooCommerce store',
    message:
      'We need a WooCommerce store with around 40 products, in English and Tamil, with UPI and cash on delivery.',
    facts: ['WooCommerce', 'English and Tamil', 'UPI and cash on delivery'],
  },
  {
    name: 'a booking app',
    message:
      'Need a booking app with about 15 services, in Hindi and English, with UPI and card payments.',
    facts: ['booking app', 'Hindi and English', 'UPI and card payments'],
  },
  {
    name: 'a Wix website',
    message:
      'I want a Wix website with roughly 8 pages, in English and Bengali, with a WhatsApp chat button and a contact form.',
    facts: ['Wix', 'English and Bengali', 'WhatsApp chat button', 'contact form'],
  },
  {
    name: 'a Shopify store with approx',
    message:
      'We need a Shopify store with approx 120 products, in English and Gujarati, with Razorpay and PayU.',
    facts: ['Shopify', 'English and Gujarati', 'Razorpay and PayU'],
  },
  {
    name: 'an online store with nearly',
    message:
      'We need an online store with nearly 200 products, in English and Kannada, with cash on delivery and Paytm.',
    facts: ['online store', 'English and Kannada', 'cash on delivery and Paytm'],
  },
];

describe('answers never delete facts', () => {
  for (const c of CASES) {
    it(`keeps every confirmed fact of version 1 in the final brief: ${c.name}`, () => {
      const run = simulate(c.message, reply);
      const final = briefLines(run.final).join('\n');
      const firstConfirmed = run.first.sections
        .flatMap((s) => s.entries)
        .filter((e) => e.source === 'request');
      expect(firstConfirmed.length).toBeGreaterThan(0);
      for (const e of firstConfirmed) expect(final).toContain(e.text);
      for (const fact of c.facts) expect(final.toLowerCase()).toContain(fact.toLowerCase());
    });
  }

  it('splits the saree point so only "about 60" becomes a question', () => {
    const run = simulate(SEED_JOBS.ready.message, reply);
    const unclear = run.points.filter((p) => p.source === 'request' && p.status === 'unclear');
    expect(unclear.map((p) => p.quotes[0]?.text)).toContain('about 60 products');
    const confirmed = run.points.filter((p) => p.status === 'confirmed').map((p) => p.text);
    expect(confirmed.join(' ')).toMatch(/Shopify store/);
    expect(confirmed).toContain('In Hindi and English');
    expect(confirmed).toContain('Cash on delivery and Razorpay');
    expect(confirmed).toContain('Our photoshoot is on 15 March');
  });

  it('shows the answer in Compare as "about 60 → 60 products at launch"', () => {
    const run = simulate(SEED_JOBS.ready.message, reply);
    const diff = compareVersions(run.first, run.final);
    const settled = diff.changed.map(settledChange).filter(Boolean);
    // The whole point before and after, not the lone vague words.
    expect(settled).toContainEqual({ from: 'About 60 products', to: 'Product count: 60' });
    // Only open lines can go: the second launch date folds into the one answer that settles both.
    expect(diff.removed.every((d) => d.entry.source === 'tbc')).toBe(true);
  });

  it('keeps an unsplit point (as the AI path may send it) and adds the answer to it', () => {
    const quote =
      'a Shopify store with about 60 products, in Hindi and English, with cash on delivery and Razorpay';
    const point: Point = {
      id: 'i1',
      category: 'deliverables',
      status: 'unclear',
      text: 'A Shopify store with about 60 products, in Hindi and English, with cash on delivery and Razorpay',
      quotes: [{ text: quote, start: 0, end: quote.length }],
      reason: 'An approximate figure.',
      vagueTerm: 'about',
      source: 'request',
    };
    const question: QuestionWithId = {
      id: 'q1',
      text: 'Is 60 the final number of products?',
      why: '',
      priority: 'high',
      pointId: 'i1',
      alsoFor: [],
      order: 0,
      status: 'open',
      answers: [],
      acceptedAsTbc: false,
    };
    const first = buildFinalBrief('Store', [point], [question]);
    expect(briefLines(first).join('\n')).toContain('Razorpay');
    const answer = answerToPoint('q1', question, '60 products at launch', [point]);
    expect(answer).not.toBeNull();
    const final = buildFinalBrief(
      'Store',
      [point, answer as Point],
      [{ ...question, status: 'clear' }],
    );
    const entry = final.sections[0]?.entries[0];
    expect(entry?.text).toBe(`${point.text} (Client's answer: "60 products at launch")`);
    expect(entry?.requestQuote).toBe(quote);
    const diff = compareVersions(first, final);
    expect(diff.changed.map(settledChange)).toContainEqual({
      from: point.text,
      to: `${point.text} (Client's answer: "60 products at launch")`,
    });
  });
});

describe('the seeded saree brief reads well end to end', () => {
  const run = simulate(SEED_JOBS.ready.message, sampleAnswer);
  const final = briefLines(run.final);

  it('gives each question its own answer and topic', () => {
    expect(final).toContain('Content updates: My brother Rohan will update products');
    expect(final).toContain('Final approval: Priya Sharma');
    expect(final).toContain('Launch date: 25 March 2027');
    expect(final).toContain('Product count: 60');
  });

  it('shows one open line for the two conflicting launch dates', () => {
    expect(briefLines(run.first).filter((l) => l.startsWith('Launch date'))).toHaveLength(1);
  });
});
