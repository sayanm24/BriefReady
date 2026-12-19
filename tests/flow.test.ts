import { describe, expect, it } from 'vitest';
import { answerQuote, answerToPoint } from '../shared/flow/answerPoint';
import {
  applyApproval,
  approvalsAfterChange,
  FlowError,
  hasAnyApproval,
  NO_APPROVALS,
  statusAfterAnswers,
  waitingFor,
} from '../shared/flow/approvals';
import { compareVersions, hasDifferences } from '../shared/flow/compareVersions';
import {
  allQuestionsSettled,
  questionsLeft,
  buildFinalBrief,
  TO_BE_CONFIRMED,
  type QuestionWithId,
} from '../shared/flow/finalBrief';
import type { Approvals, BriefStatus, Point } from '../shared/flow/types';

const requestPoint = (id: string, extra: Partial<Point> = {}): Point => ({
  id,
  category: 'features',
  status: 'confirmed',
  text: `Point ${id}`,
  quotes: [{ text: `quote ${id}`, start: 0, end: 8 }],
  reason: 'Stated.',
  source: 'request',
  ...extra,
});

const question = (id: string, extra: Partial<QuestionWithId> = {}): QuestionWithId => ({
  id,
  text: 'What exact date should it go live?',
  why: 'Date is unclear.',
  priority: 'high',
  pointId: null,
  alsoFor: [],
  order: 0,
  status: 'open',
  answers: [],
  acceptedAsTbc: false,
  ...extra,
});

describe('answerToPoint', () => {
  it('makes a Confirmed point tagged as the client answer, quoting their exact words', () => {
    const points = [
      requestPoint('i1', { category: 'dates', status: 'unclear', text: 'Launch soon' }),
    ];
    const p = answerToPoint('q1', { text: 'When?', pointId: 'i1' }, ' 14 March 2027 ', points);
    expect(p).toMatchObject({
      id: 'a-q1',
      status: 'confirmed',
      source: 'answer',
      category: 'dates',
      text: 'Date: 14 March 2027',
      resolves: 'i1',
      topic: 'When?',
    });
    expect(p?.quotes[0]).toEqual({ text: '14 March 2027', start: 1, end: 14 });
  });

  it('puts an unlinked budget answer under Constraints', () => {
    const p = answerToPoint('q2', { text: 'What is your budget?', pointId: null }, '₹40,000', []);
    expect(p?.category).toBe('constraints');
    expect(p?.resolves).toBeUndefined();
  });

  it('quotes the one sentence of a long answer that holds every number', () => {
    const long = `${'We are a family bakery in Pune and want something warm and simple. '.repeat(4)}The budget is ₹60,000 in total.`;
    expect(answerQuote(long)).toBe('The budget is ₹60,000 in total.');
  });

  it('quotes the whole long answer when its numbers are spread over sentences', () => {
    const long = `${'Some context about the shop. '.repeat(8)}Budget ₹60,000. Launch 4 May.`;
    expect(answerQuote(long)).toBe(long);
  });
});

describe('buildFinalBrief', () => {
  it('keeps Confirmed request points and marks open ones To be confirmed', () => {
    const brief = buildFinalBrief(
      'Bakery website',
      [requestPoint('i1'), requestPoint('i2', { status: 'unclear', category: 'dates' })],
      [question('q1', { pointId: 'i2' })],
    );
    expect(brief.sections.map((s) => s.label)).toEqual(['Features', 'Dates']);
    expect(brief.sections[1]?.entries[0]).toEqual({
      key: 'i2',
      text: `Launch date: ${TO_BE_CONFIRMED}`,
      source: 'tbc',
      topic: 'Launch date',
    });
  });

  it('replaces an open point with the clear client answer', () => {
    const points = [requestPoint('i2', { status: 'unclear', category: 'dates' })];
    const answer = answerToPoint(
      'q1',
      { text: 'When?', pointId: 'i2' },
      '14 March',
      points,
    ) as Point;
    const brief = buildFinalBrief(
      'T',
      [...points, answer],
      [question('q1', { pointId: 'i2', status: 'clear' })],
    );
    expect(brief.sections[0]?.entries[0]).toMatchObject({
      key: 'i2',
      text: 'Date: 14 March',
      source: 'answer',
    });
  });

  it('ignores an answer whose question is not clear (vague)', () => {
    const points = [requestPoint('i2', { status: 'unclear' })];
    const answer = answerToPoint('q1', { text: 'X?', pointId: 'i2' }, 'soon', points) as Point;
    const brief = buildFinalBrief(
      'T',
      [...points, answer],
      [question('q1', { pointId: 'i2', status: 'vague' })],
    );
    expect(brief.sections[0]?.entries[0]?.source).toBe('tbc');
  });

  it('shows one answer once when it settles two conflicting points', () => {
    const points = [
      requestPoint('i1', { status: 'unclear', category: 'dates' }),
      requestPoint('i2', { status: 'unclear', category: 'dates' }),
    ];
    const answer = answerToPoint(
      'q1',
      { text: 'Which?', pointId: 'i1' },
      '15 Feb',
      points,
    ) as Point;
    const brief = buildFinalBrief(
      'T',
      [...points, answer],
      [question('q1', { pointId: 'i1', alsoFor: ['i2'], status: 'clear' })],
    );
    expect(brief.sections[0]?.entries).toHaveLength(1);
  });

  it('adds answers to free-standing questions in their own section', () => {
    const answer = answerToPoint(
      'q9',
      { text: 'Who hosts it?', pointId: null },
      'We use Hostinger already.',
      [],
    ) as Point;
    const brief = buildFinalBrief(
      'T',
      [answer],
      [question('q9', { text: 'Who hosts it?', status: 'clear' })],
    );
    // An answered open decision is filed where it belongs: hosting is a responsibility.
    expect(brief.sections[0]).toMatchObject({ id: 'responsibilities' });
    expect(brief.sections[0]?.entries[0]).toMatchObject({ key: 'q:q9', source: 'answer' });
  });

  it('never includes Missing request points as facts', () => {
    const brief = buildFinalBrief('T', [requestPoint('m1', { status: 'missing', quotes: [] })], []);
    expect(brief.sections[0]?.entries[0]?.text).toBe(`Point m1: ${TO_BE_CONFIRMED}`);
  });

  it('never writes a bare "To be confirmed": it names the undecided point', () => {
    const brief = buildFinalBrief(
      'T',
      [requestPoint('f1', { status: 'unclear', category: 'features', text: 'Features' })],
      [question('q1', { pointId: 'f1', status: 'not_decided', text: 'Which pages do you need?' })],
    );
    expect(brief.sections[0]?.entries[0]).toMatchObject({
      source: 'tbc',
      text: `Pages: ${TO_BE_CONFIRMED}`,
    });
  });

  it('keeps a "Not decided yet" gap question as To be confirmed', () => {
    const brief = buildFinalBrief(
      'T',
      [],
      [question('q9', { text: 'Who hosts the site?', status: 'not_decided' })],
    );
    expect(brief.sections[0]).toMatchObject({ id: 'open_decisions' });
    expect(brief.sections[0]?.entries[0]).toMatchObject({
      key: 'q:q9',
      source: 'tbc',
      text: `Hosting and domain: ${TO_BE_CONFIRMED}`,
    });
  });
});

describe('readiness', () => {
  it('is ready when every question is clear or "Not decided yet"', () => {
    expect(allQuestionsSettled([question('a', { status: 'clear' })])).toBe(true);
    expect(allQuestionsSettled([question('a', { status: 'vague' })])).toBe(false);
    expect(allQuestionsSettled([question('a', { status: 'open' })])).toBe(false);
    // "Not decided yet" no longer blocks approval: the point stays To be confirmed.
    expect(allQuestionsSettled([question('a', { status: 'not_decided' })])).toBe(true);
    expect(
      statusAfterAnswers([
        question('a', { status: 'clear' }),
        question('b', { status: 'not_decided' }),
      ]),
    ).toBe('ready');
    expect(
      questionsLeft([question('a', { status: 'clear' }), question('b', { status: 'vague' })]).map(
        (q) => q.id,
      ),
    ).toEqual(['b']);
    expect(statusAfterAnswers([question('a', { status: 'open' })])).toBe('answering');
    expect(statusAfterAnswers([question('a', { status: 'clear' })])).toBe('ready');
  });
});

describe('approvals', () => {
  const brief = (status: BriefStatus, approvals: Approvals = NO_APPROVALS, currentVersion = 2) => ({
    status,
    approvals,
    currentVersion,
  });

  it('records one side and waits for the other', () => {
    const out = applyApproval(brief('ready'), 'client', 1000);
    expect(out.locked).toBe(false);
    expect(out.approvals.client).toEqual({ version: 2, at: 1000 });
    expect(waitingFor({ currentVersion: 2, approvals: out.approvals })).toEqual(['freelancer']);
  });

  it('locks when both approved the same version', () => {
    const first = applyApproval(brief('ready'), 'client', 1);
    const second = applyApproval(brief('ready', first.approvals), 'freelancer', 2);
    expect(second.locked).toBe(true);
  });

  it('does not lock when the other approval is for an older version', () => {
    const old = { freelancer: { version: 1, at: 1 }, client: null };
    expect(applyApproval(brief('ready', old), 'client', 2).locked).toBe(false);
  });

  it('refuses approval before the brief is ready, and on a closed brief', () => {
    expect(() => applyApproval(brief('answering'), 'client', 1)).toThrow(FlowError);
    expect(() => applyApproval(brief('declined'), 'client', 1)).toThrow(FlowError);
  });

  it('rejects approving a stale version', () => {
    expect(() => applyApproval(brief('ready'), 'client', 1, 1)).toThrow(/now version 2/);
    expect(applyApproval(brief('ready'), 'client', 1, 2).approvals.client?.version).toBe(2);
  });

  it('treats a double approve as no change', () => {
    const first = applyApproval(brief('ready'), 'client', 1, 2);
    const again = applyApproval(brief('ready', first.approvals), 'client', 5, 2);
    expect(again.unchanged).toBe(true);
    expect(again.approvals.client).toEqual({ version: 2, at: 1 });
    const locked = applyApproval(brief('approved', first.approvals), 'client', 9, 2);
    expect(locked).toMatchObject({ locked: true, unchanged: true });
  });

  it('clears every approval after a change', () => {
    const before = { freelancer: { version: 2, at: 1 }, client: null };
    expect(hasAnyApproval(before)).toBe(true);
    const after = approvalsAfterChange();
    expect(after).toEqual({ freelancer: null, client: null });
    expect(hasAnyApproval(after)).toBe(false);
  });
});

describe('compareVersions', () => {
  const v1 = buildFinalBrief(
    'Bakery site',
    [
      requestPoint('i1'),
      requestPoint('i2', { status: 'unclear', category: 'dates' }),
      requestPoint('i3'),
    ],
    [question('q1', { pointId: 'i2' })],
  );
  const points2 = [
    requestPoint('i1'),
    requestPoint('i2', { status: 'unclear', category: 'dates' }),
    requestPoint('i4', { text: 'Hindi and English' }),
  ];
  const answer = answerToPoint(
    'q1',
    { text: 'When?', pointId: 'i2' },
    '14 March',
    points2,
  ) as Point;
  const v2 = buildFinalBrief(
    'Bakery website',
    [...points2, answer],
    [question('q1', { pointId: 'i2', status: 'clear' })],
  );

  it('lists added, removed and changed entries', () => {
    const diff = compareVersions(v1, v2);
    expect(diff.added.map((d) => d.entry.key)).toEqual(['i4']);
    expect(diff.removed.map((d) => d.entry.key)).toEqual(['i3']);
    expect(diff.changed).toHaveLength(1);
    expect(diff.changed[0]?.before.entry.text).toBe(`Launch date: ${TO_BE_CONFIRMED}`);
    expect(diff.changed[0]?.after.entry.text).toBe('Date: 14 March');
    expect(diff.unchanged).toBe(1);
    expect(diff.titleChanged).toEqual({ before: 'Bakery site', after: 'Bakery website' });
    expect(hasDifferences(diff)).toBe(true);
  });

  it('finds no differences between a version and itself', () => {
    const diff = compareVersions(v2, v2);
    expect(hasDifferences(diff)).toBe(false);
    expect(diff.unchanged).toBe(3);
  });

  it('is symmetric: swapping versions swaps added and removed', () => {
    const diff = compareVersions(v2, v1);
    expect(diff.added.map((d) => d.entry.key)).toEqual(['i3']);
    expect(diff.removed.map((d) => d.entry.key)).toEqual(['i4']);
  });
});
