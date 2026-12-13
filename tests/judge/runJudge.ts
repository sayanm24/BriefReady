import { basicAnalyze } from '../../server/basicAnalyze';
import { trustCheck } from '../../shared/trust/trustCheck';
import { buildBrief } from '../../shared/build/buildBrief';
import { buildChecklist } from '../../shared/build/buildChecklist';
import { buildQuestions } from '../../shared/build/buildQuestions';
import type { AnalyzeResult } from '../../shared/types';
import { JUDGE_CASES, MESSAGES, type Output } from './judgeCases';

// The judges ran the tests on 13 December 2026; past-date checks depend on it.
export const JUDGE_DAY = new Date('2026-12-13T12:00:00+05:30');

export function analyse(text: string): Output {
  const result: AnalyzeResult = {
    ...trustCheck(text, basicAnalyze(text, { now: JUDGE_DAY })),
    mode: 'basic',
    cached: false,
  };
  return {
    result,
    brief: buildBrief(result, text),
    questions: buildQuestions(result, text),
    checklist: buildChecklist(result).map((c) => c.text),
  };
}

export interface CheckOutcome {
  caseId: string;
  bug: string;
  says: string;
  ok: boolean;
}

export function runJudge(): CheckOutcome[] {
  const out: CheckOutcome[] = [];
  for (const c of JUDGE_CASES) {
    const o = analyse(MESSAGES[c.id] ?? '');
    for (const check of c.checks) {
      let ok = false;
      try {
        ok = check.pass(o);
      } catch {
        ok = false;
      }
      out.push({ caseId: c.id, bug: check.bug, says: check.says, ok });
    }
  }
  return out;
}
