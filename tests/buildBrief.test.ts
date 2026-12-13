import { describe, expect, it } from 'vitest';
import { buildBrief } from '../shared/build/buildBrief';
import { buildChecklist } from '../shared/build/buildChecklist';
import { computeReadiness } from '../shared/build/readiness';
import { readFileSync } from 'node:fs';
import { buildQuestions } from '../shared/build/buildQuestions';
import type { AnalyzeResult, ReviewItem } from '../shared/types';
import { RESULT } from './fixtures';
import { EXAMPLE_SOURCES } from '../scripts/exampleData';

function everyTbcExists(result: AnalyzeResult): void {
  const ids = new Set(buildQuestions(result).map((q) => q.id));
  const tbc = buildBrief(result)
    .sections.flatMap((s) => s.entries)
    .filter((e) => e.text === 'To be confirmed');
  for (const e of tbc) if (e.tbc) expect(ids.has(e.tbc)).toBe(true);
}

describe('tbc links', () => {
  it('point at returned questions for every example', () => {
    for (const id of EXAMPLE_SOURCES.map((s) => s.id)) {
      const ex = JSON.parse(readFileSync(`src/examples/${id}.json`, 'utf8')) as {
        result: AnalyzeResult;
      };
      everyTbcExists(ex.result);
    }
  });

  it('survive more than 7 unresolved items; linked questions are kept first', () => {
    const items: ReviewItem[] = Array.from({ length: 10 }, (_, i) => ({
      id: `u${i}`,
      category: 'features',
      status: 'unclear',
      text: `Thing ${i}`,
      quotes: [],
      reason: 'r',
    }));
    const big: AnalyzeResult = {
      ...RESULT,
      items,
      questions: [{ id: 'free', priority: 'high', question: 'Free?', why: '' }],
    };
    everyTbcExists(big);
    const qs = buildQuestions(big);
    expect(qs).toHaveLength(7);
    expect(qs.some((q) => q.id === 'free')).toBe(false);
    const linked = buildBrief(big)
      .sections.flatMap((s) => s.entries)
      .filter((e) => e.tbc);
    expect(linked).toHaveLength(7);
  });
});

describe('buildBrief', () => {
  const brief = buildBrief(RESULT);

  it('writes a readable summary sentence from confirmed points', () => {
    expect(brief.summary.text).toBe(
      'The client wants a website for their bakery. Key features: an online order form. Timing: ready before the spring opening.',
    );
  });

  it('uses confirmed items only and marks the rest to be confirmed', () => {
    const constraints = brief.sections.find((s) => s.id === 'constraints');
    const decisions = brief.sections.find((s) => s.id === 'decisions');
    const open = [...(constraints?.entries ?? []), ...(decisions?.entries ?? [])];
    expect(open.map((e) => e.text)).toEqual(['To be confirmed', 'To be confirmed']);
    expect(open.some((e) => e.tbc === 'q2')).toBe(true);
    expect(brief.sections.find((s) => s.id === 'features')?.entries[0]?.text).toBe(
      'An online order form',
    );
    expect(brief.title.text).toBe('Bakery website');
  });

  it('says so when nothing is confirmed', () => {
    const empty = buildBrief({ ...RESULT, title: null, items: [] });
    expect(empty.summary.text).toContain('not enough confirmed detail');
    expect(empty.title.text).toBe('Untitled project');
  });

  it('builds a checklist and readiness', () => {
    expect(buildChecklist(RESULT).map((c) => c.text)).toContain('Confirm: hosting');
    expect(computeReadiness(RESULT)).toEqual({ confirmed: 3, total: 5 });
  });
});
