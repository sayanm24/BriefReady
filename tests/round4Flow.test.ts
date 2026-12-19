import { describe, expect, it } from 'vitest';
import { addActivity, type Activity } from '../shared/flow/activity';
import { answerToPoint } from '../shared/flow/answerPoint';
import { compareVersions, settledChange } from '../shared/flow/compareVersions';
import { buildFinalBrief, type QuestionWithId } from '../shared/flow/finalBrief';
import { tidyAnswer } from '../shared/flow/tidyAnswer';
import type { FinalBrief, Point } from '../shared/flow/types';

const q = (id: string, text: string, extra: Partial<QuestionWithId> = {}): QuestionWithId => ({
  id,
  text,
  why: '',
  priority: 'high',
  pointId: null,
  alsoFor: [],
  order: 0,
  status: 'clear',
  answers: [],
  acceptedAsTbc: false,
  ...extra,
});

const lines = (b: FinalBrief) =>
  b.sections.flatMap((s) => s.entries.map((e) => `${s.id}|${e.text}`));

describe('#32 answer notices count settled questions once', () => {
  const answered = (id: string, at: number): Activity => ({
    kind: 'answered',
    for: 'freelancer',
    text: `The client answered: "${id}"`,
    at,
    questionIds: [id],
  });

  it('counts distinct questions, not attempts', () => {
    let log = addActivity([], answered('q1', 1));
    log = addActivity(log, answered('q1', 2));
    expect(log).toHaveLength(1);
    expect(log[0]?.count).toBe(1);
    expect(log[0]?.text).toBe('The client answered: "q1"');
    log = addActivity(log, answered('q2', 3));
    expect(log[0]?.count).toBe(2);
    expect(log[0]?.text).toBe('The client answered 2 questions.');
  });
});

describe('#45 answered open decisions leave Open decisions, in tidy words', () => {
  it('turns "You" into "The freelancer" and first person into the name', () => {
    expect(tidyAnswer('Who will handle maintenance after launch?', 'You')).toBe(
      'Maintenance: The freelancer',
    );
    expect(
      tidyAnswer('Who gives final approval on the design?', 'I give final approval, Priya Sharma'),
    ).toBe('Final approval: Priya Sharma');
    expect(tidyAnswer('Who gives final approval?', 'me')).toBe('Final approval: The client');
    expect(tidyAnswer('Who will update the menu?', 'My brother Rohan')).toBeNull();
  });

  it('files answers by topic', () => {
    const qs = [
      q('q1', 'Who will handle maintenance after launch?'),
      q('q2', 'Which languages should the site be in?'),
      q('q3', 'Who gives final approval?'),
    ];
    const points = [
      answerToPoint('q1', qs[0]!, 'You', []),
      answerToPoint('q2', qs[1]!, 'English and Marathi', []),
      answerToPoint('q3', qs[2]!, 'I give final approval, Priya Sharma', []),
    ] as Point[];
    const got = lines(buildFinalBrief('T', points, qs));
    expect(got).toContain('responsibilities|Maintenance: The freelancer');
    expect(got).toContain('features|Languages: English and Marathi');
    expect(got).toContain('responsibilities|Final approval: Priya Sharma');
    expect(got.some((l) => l.startsWith('open_decisions|'))).toBe(false);
  });
});

describe('#56 the answer line never doubles a section label', () => {
  it('uses the question as topic, not the category label', () => {
    const linked: Point = {
      id: 'f1',
      category: 'features',
      status: 'unclear',
      text: 'Managers can edit menus',
      quotes: [],
      reason: '',
      source: 'request',
    };
    const p = answerToPoint(
      'q1',
      { text: 'Should staff also be allowed to change things?', pointId: 'f1' },
      'Features: Only the three restaurant managers',
      [linked],
    );
    expect(p?.text).not.toMatch(/^Features:/);
    expect(p?.text).toBe(
      'Should staff also be allowed to change things: Only the three restaurant managers',
    );
  });
});

describe('#35 #57 compare lists a point once, as whole lines', () => {
  const budget: Point = {
    id: 'b1',
    category: 'constraints',
    status: 'unclear',
    text: 'Budget around 1.5 lakh',
    quotes: [{ text: 'budget around 1.5 lakh', start: 0, end: 22 }],
    reason: '',
    vagueTerm: 'around',
    source: 'request',
  };
  const shop: Point = {
    id: 's1',
    category: 'deliverables',
    status: 'unclear',
    text: 'A Shopify store with about 60 products, in Hindi and English, with Razorpay',
    quotes: [
      {
        text: 'a Shopify store with about 60 products, in Hindi and English, with Razorpay',
        start: 0,
        end: 75,
      },
    ],
    reason: '',
    vagueTerm: 'about',
    source: 'request',
  };
  const qb = q('q1', 'What is your exact budget?', { pointId: 'b1', status: 'open' });
  const qs = q('q2', 'Is 60 the final number of products?', { pointId: 's1', status: 'open' });

  it('shows the whole point before and after, never also as Removed', () => {
    const first = buildFinalBrief('T', [budget, shop], [qb, qs]);
    const a1 = answerToPoint('q1', qb, 'Rs 1,40,000', [budget]) as Point;
    const a2 = answerToPoint('q2', qs, '60 products at launch', [shop]) as Point;
    const final = buildFinalBrief(
      'T',
      [budget, shop, a1, a2],
      [
        { ...qb, status: 'clear' },
        { ...qs, status: 'clear' },
      ],
    );
    const diff = compareVersions(first, final);
    expect(diff.removed).toEqual([]);
    const keys = diff.changed.map((c) => c.after.entry.key);
    expect(new Set(keys).size).toBe(keys.length);
    const settled = diff.changed.map(settledChange);
    expect(settled).toContainEqual({ from: 'Budget around 1.5 lakh', to: 'Budget: ₹1,40,000' });
    expect(settled).toContainEqual({
      from: shop.text,
      to: `${shop.text} (Client's answer: "60 products at launch")`,
    });
  });
});
