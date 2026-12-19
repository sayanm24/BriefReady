import 'dotenv/config';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
// Runs every labelled request through Basic mode and, when OPENROUTER_API_KEY is set, through the
// same AI path as the live site (Basic draft, AI recheck, merge, trust check), side by side.
import { basicAnalyze } from '../server/basicAnalyze';
import { mergeWithDraft } from '../server/mergeDraft';
import { analyzeWithAi, hasApiKey } from '../server/openrouter';
import { EvalCaseSchema } from './evalTypes';
import { findQuote } from '../shared/trust/findQuote';
import { trustCheck } from '../shared/trust/trustCheck';
import type { AiResponse, AnalyzeResult } from '../shared/types';

const DIR = 'eval/requests';

interface CaseResult {
  name: string;
  mode: 'ai' | 'basic';
  /** AI mode only: the AI call failed, so this case has no AI result. */
  failed?: string;
  quotesChecked: number;
  claimsBlocked: number;
  confirmed: number;
  confirmedWithQuotes: number;
  expected: number;
  agreed: number;
  extras: number;
}

/** The live AI path: the Basic draft goes to the AI, which rechecks it; code merges and checks. */
async function reviewWithAi(text: string): Promise<AiResponse> {
  const draft = basicAnalyze(text);
  return mergeWithDraft(text, draft, await analyzeWithAi(text, draft));
}

function overlaps(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end;
}

async function run(file: string, mode: 'ai' | 'basic'): Promise<CaseResult> {
  const c = EvalCaseSchema.parse(JSON.parse(readFileSync(`${DIR}/${file}`, 'utf8')));
  let ai: AiResponse;
  try {
    ai = mode === 'ai' ? await reviewWithAi(c.text) : basicAnalyze(c.text);
  } catch (err) {
    const failed = err instanceof Error ? err.message : String(err);
    const none = { quotesChecked: 0, claimsBlocked: 0, confirmed: 0, confirmedWithQuotes: 0 };
    return { name: c.name, mode, failed, ...none, expected: 0, agreed: 0, extras: 0 };
  }
  const result: AnalyzeResult = { ...trustCheck(c.text, ai), mode, cached: false };

  const confirmed = result.items.filter((i) => i.status === 'confirmed');
  let agreed = 0;
  const matchedItems = new Set<string>();
  for (const exp of c.expected) {
    const span = findQuote(c.text, exp.quote);
    if (!span) {
      console.warn(`  expected quote not found in ${c.name}: "${exp.quote}"`);
      continue;
    }
    const hits = result.items.filter((i) => i.quotes.some((q) => overlaps(q, span)));
    hits.forEach((h) => matchedItems.add(h.id));
    if (hits.some((h) => h.status === exp.status)) agreed += 1;
  }
  const extras = result.items.filter((i) => i.quotes.length > 0 && !matchedItems.has(i.id)).length;
  return {
    name: c.name,
    mode,
    quotesChecked: result.trust.quotesChecked,
    claimsBlocked: result.trust.claimsBlocked,
    confirmed: confirmed.length,
    confirmedWithQuotes: confirmed.filter((i) => i.quotes.length > 0).length,
    expected: c.expected.length,
    agreed,
    extras,
  };
}

const pct = (n: number, d: number): string => (d === 0 ? 'n/a' : `${Math.round((n / d) * 100)}%`);

function totalsOf(rows: CaseResult[]) {
  const ok = rows.filter((r) => !r.failed);
  const sum = (pick: (r: CaseResult) => number): number => ok.reduce((a, r) => a + pick(r), 0);
  return {
    cases: rows.length,
    failed: rows.length - ok.length,
    quotesChecked: sum((r) => r.quotesChecked),
    claimsBlocked: sum((r) => r.claimsBlocked),
    confirmedWithQuotesPct: pct(
      sum((r) => r.confirmedWithQuotes),
      sum((r) => r.confirmed),
    ),
    agreementPct: pct(
      sum((r) => r.agreed),
      sum((r) => r.expected),
    ),
    agreed: sum((r) => r.agreed),
    expected: sum((r) => r.expected),
    extraPoints: sum((r) => r.extras),
  };
}

const cell = (r: CaseResult | undefined): string => {
  if (!r) return 'not run | | |';
  if (r.failed) return 'AI call failed | | |';
  return `${pct(r.agreed, r.expected)} (${r.agreed}/${r.expected}) | ${pct(r.confirmedWithQuotes, r.confirmed)} | ${r.claimsBlocked} | ${r.extras}`;
};

async function main(): Promise<void> {
  const files = readdirSync(DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();
  const basic: CaseResult[] = [];
  for (const f of files) basic.push(await run(f, 'basic'));
  const ai: CaseResult[] = [];
  if (hasApiKey()) for (const f of files) ai.push(await run(f, 'ai'));

  const totals = { basic: totalsOf(basic), ai: ai.length ? totalsOf(ai) : null };
  const header =
    '| Case | Basic: agreement | Basic: confirmed with real quote | Basic: blocked | Basic: extra points | AI + trust check: agreement | AI + trust check: confirmed with real quote | AI + trust check: blocked | AI + trust check: extra points |\n|---|---|---|---|---|---|---|---|---|';
  const lines = basic.map(
    (b, k) => `| ${b.name} | ${cell(b)} | ${ai.length ? cell(ai[k]) : 'not run | | |'} |`,
  );
  const t = (x: ReturnType<typeof totalsOf> | null): string =>
    x
      ? `${x.agreementPct} (${x.agreed}/${x.expected}) | ${x.confirmedWithQuotesPct} | ${x.claimsBlocked} | ${x.extraPoints}`
      : 'not run | | |';
  const total = `| **All ${basic.length} cases** | ${t(totals.basic)} | ${t(totals.ai)} |`;
  const aiNote = totals.ai
    ? `AI + trust check ran with the key in OPENROUTER_API_KEY: the Basic draft goes to the AI, the AI rechecks it, code merges the two and the trust check decides what is Confirmed (the live path).${totals.ai.failed ? ` ${totals.ai.failed} of ${totals.ai.cases} AI calls failed and are left out of the AI totals.` : ''}`
    : 'AI + trust check was not run: OPENROUTER_API_KEY was not set when this file was made. Set it and run "npm run evaluate" again to fill that column.';
  const md = `# Evaluation results\n\n${header}\n${[...lines, total].join('\n')}\n\nAgreement counts an expected label as matched when a reviewed point quoting the same words has the same status. Blocked counts claims the trust check refused. Extra points are quoted points that match no expected label.\n\n${aiNote}\n`;
  mkdirSync('eval', { recursive: true });
  writeFileSync(
    'eval/results.json',
    `${JSON.stringify({ totals, cases: { basic, ai } }, null, 2)}\n`,
  );
  writeFileSync('eval/results.md', md);
  console.log(md);
}
void main();
