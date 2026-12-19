// Measures the vague-answer check on the hand-labelled answers in eval/answers/cases.json and
// writes eval/answers.md. Real results only: a number below 100% is reported as it is.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { checkAnswer } from '../shared/flow/vagueAnswer';

const CasesSchema = z.object({
  about: z.string(),
  cases: z.array(
    z.object({
      question: z.string(),
      answer: z.string(),
      label: z.enum(['vague', 'clear']),
    }),
  ),
});

const { cases } = CasesSchema.parse(JSON.parse(readFileSync('eval/answers/cases.json', 'utf8')));
const results = cases.map((c) => {
  const check = checkAnswer(c.question, c.answer);
  const got = check.clear ? 'clear' : 'vague';
  return { ...c, got, ok: got === c.label, vagueTerms: check.vagueTerms };
});

const vague = results.filter((r) => r.label === 'vague');
const clear = results.filter((r) => r.label === 'clear');
const pct = (n: number, d: number) => (d === 0 ? 'n/a' : `${((n / d) * 100).toFixed(1)}%`);
const caught = vague.filter((r) => r.ok).length;
const accepted = clear.filter((r) => r.ok).length;
const misses = results.filter((r) => !r.ok);
const cellText = (s: string) => s.replace(/\|/g, '\\|');

const md = `# Vague-answer check

Made by \`npm run evaluate:answers\` from \`eval/answers/cases.json\` (${results.length} client answers, labelled by hand as vague or clear; the check was not tuned on them).

| Measure | Result |
|---|---|
| Total cases | ${results.length} (${vague.length} vague, ${clear.length} clear) |
| Vague answers caught | ${pct(caught, vague.length)} (${caught}/${vague.length}) |
| Clear answers accepted | ${pct(accepted, clear.length)} (${accepted}/${clear.length}) |

## Misses

${
  misses.length === 0
    ? 'None.'
    : `| Question | Answer | Label | Check said |\n|---|---|---|---|\n${misses
        .map(
          (m) =>
            `| ${cellText(m.question)} | ${cellText(m.answer)} | ${m.label} | ${m.got}${m.vagueTerms.length ? ` (${m.vagueTerms.join(', ')})` : ''} |`,
        )
        .join('\n')}`
}
`;

mkdirSync('eval', { recursive: true });
writeFileSync('eval/answers.md', md);
console.log(md);
