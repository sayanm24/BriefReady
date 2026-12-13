import { describe, expect, it } from 'vitest';
import { runJudge } from './judge/runJudge';

describe("judges' test messages (regression)", () => {
  for (const r of runJudge()) {
    it(`${r.caseId} ${r.bug}: ${r.says}`, () => {
      expect(r.ok).toBe(true);
    });
  }
});
