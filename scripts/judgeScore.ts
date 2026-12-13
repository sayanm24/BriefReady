// Scoreboard for the judges' 25 test messages: `npm run judge` (add a case id to see its output).
import { analyse, runJudge } from '../tests/judge/runJudge';
import { MESSAGES } from '../tests/judge/judgeCases';

const only = process.argv[2];
if (only) {
  const o = analyse(MESSAGES[only] ?? '');
  console.log(`Title: ${o.brief.title.text}\nSummary: ${o.brief.summary.text}\n`);
  for (const i of o.result.items)
    console.log(
      `${i.status.padEnd(9)} ${i.category.padEnd(16)} ${i.text}${i.status === 'confirmed' ? '' : `  [${i.reason}]`}`,
    );
  console.log('\nQuestions:');
  for (const q of o.questions) console.log(`  ${q.priority.padEnd(6)} ${q.question}`);
  console.log('\nHints:');
  for (const s of o.brief.sections)
    for (const e of s.entries) if (e.hint) console.log(`  ${e.text} -> ${e.hint}`);
}
const results = runJudge().filter((r) => !only || r.caseId === only);
for (const r of results) if (!r.ok) console.log(`FAIL ${r.caseId} ${r.bug} ${r.says}`);
const passed = results.filter((r) => r.ok).length;
console.log(
  `\n${passed}/${results.length} judge checks pass (${Math.round((passed / results.length) * 100)}%)`,
);
