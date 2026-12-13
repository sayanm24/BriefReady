// The judges' test messages (BriefReady_Judge_Report, 13 Dec 2026) turned into checks.
// Each check is one behaviour a judge asked for; `bug` names the report entry it covers.
// Run `npm run judge` for a scoreboard, `npm test` runs them as regression tests.
import messages from './messages.json';
import type { AnalyzeResult, ReviewItem } from '../../shared/types';
import type { Brief, EditableQuestion } from '../../shared/briefModel';
import type { CategoryId, ItemStatus } from '../../shared/categories';

export interface Output {
  result: AnalyzeResult;
  brief: Brief;
  questions: EditableQuestion[];
  checklist: string[];
}

export interface Check {
  bug: string;
  says: string;
  pass: (o: Output) => boolean;
}

export interface JudgeCase {
  id: keyof typeof messages;
  checks: Check[];
}

const quoteOf = (i: ReviewItem): string => i.quotes.map((q) => q.text).join(' | ');
const has = (i: ReviewItem, re: RegExp): boolean => re.test(quoteOf(i)) || re.test(i.text);

interface Want {
  category?: CategoryId | CategoryId[];
  status?: ItemStatus | ItemStatus[];
  match: RegExp;
}
const fits = (i: ReviewItem, w: Want): boolean => {
  const cats = w.category === undefined ? null : [w.category].flat();
  const sts = w.status === undefined ? null : [w.status].flat();
  return (
    (!cats || cats.includes(i.category)) && (!sts || sts.includes(i.status)) && has(i, w.match)
  );
};

const item = (bug: string, says: string, w: Want): Check => ({
  bug,
  says,
  pass: (o) => o.result.items.some((i) => fits(i, w)),
});
const noItem = (bug: string, says: string, w: Want): Check => ({
  bug,
  says,
  pass: (o) => !o.result.items.some((i) => fits(i, w)),
});
const WANTED: CategoryId[] = ['deliverables', 'features', 'dates'];
// Something the client ruled out must never be a confirmed deliverable, feature or date.
const notWanted = (bug: string, match: RegExp): Check =>
  noItem(bug, `not confirmed as wanted: ${match.source}`, {
    category: WANTED,
    status: 'confirmed',
    match,
  });
const notInChecklist = (bug: string, match: RegExp): Check => ({
  bug,
  says: `checklist has no task for ${match.source}`,
  pass: (o) => !o.checklist.some((c) => match.test(c) && !/^(?:Not included|Confirm)/.test(c)),
});
const noMissing = (bug: string, match: RegExp): Check => ({
  bug,
  says: `not reported Missing: ${match.source}`,
  pass: (o) => !o.result.items.some((i) => i.status === 'missing' && match.test(i.text)),
});
const noQuestion = (bug: string, match: RegExp): Check => ({
  bug,
  says: `no question matching ${match.source}`,
  pass: (o) => !o.questions.some((q) => match.test(q.question)),
});
const question = (bug: string, match: RegExp): Check => ({
  bug,
  says: `a question matching ${match.source}`,
  pass: (o) => o.questions.some((q) => match.test(q.question)),
});
const title = (bug: string, match: RegExp): Check => ({
  bug,
  says: `title matches ${match.source}`,
  pass: (o) => match.test(o.brief.title.text),
});
const summaryNot = (bug: string, match: RegExp): Check => ({
  bug,
  says: `summary avoids ${match.source}`,
  pass: (o) => !match.test(o.brief.summary.text),
});
const summaryHas = (bug: string, match: RegExp): Check => ({
  bug,
  says: `summary mentions ${match.source}`,
  pass: (o) => match.test(o.brief.summary.text),
});
const noTemplateWhy: Check = {
  bug: 'BR-010',
  says: 'Missing items explain why they matter',
  pass: (o) =>
    !o.result.items.some((i) => i.status === 'missing' && /doesn't mention this/.test(i.reason)),
};
const noRoboticQuestion: Check = {
  bug: 'BR-015',
  says: 'no "What does that look like in practice?" template',
  pass: (o) => !o.questions.some((q) => /look like in practice/.test(q.question)),
};
const noDuplicateQuestions: Check = {
  bug: 'BR-147',
  says: 'no repeated questions',
  pass: (o) => new Set(o.questions.map((q) => q.question)).size === o.questions.length,
};
const noIndia = (bug: string): Check =>
  noQuestion(bug, /\bupi\b|razorpay|hindi|regional language/i);
const NOT_SHOP = /products?, prices|products or prices/i;
const notProject = (bug: string): Check => ({
  bug,
  says: 'treated as not a project (no confirmed points)',
  pass: (o) =>
    o.result.items.every((i) => i.status !== 'confirmed') &&
    o.result.items.length <= 2 &&
    o.result.title === null,
});
// Retest (13 Dec): question templates that did not fit the point they were asked about.
const noBrokenTemplate: Check = {
  bug: 'NR-001',
  says: 'no "clarify:", "in plain words", "instructions to software" or security-standard templates',
  pass: (o) =>
    !o.questions.some((q) =>
      /could you clarify:|in plain words|instructions to software|security standard/i.test(
        q.question,
      ),
    ),
};
// Every unclear or missing point has a question that settles it.
const everyOpenAsked: Check = {
  bug: 'NR-011',
  says: 'every unclear point has its question',
  pass: (o) =>
    o.result.items
      // Missing points past the 7-question limit may go without one.
      .filter((i) => i.status === 'unclear' || (i.status === 'missing' && o.questions.length < 7))
      .every((i) => o.questions.some((q) => q.itemId === i.id || q.alsoFor?.includes(i.id))),
};
const general = [
  noTemplateWhy,
  noRoboticQuestion,
  noDuplicateQuestions,
  noBrokenTemplate,
  everyOpenAsked,
];
const why = (bug: string, says: string, w: Want, re: RegExp): Check => ({
  bug,
  says,
  pass: (o) => o.result.items.some((i) => fits(i, w) && re.test(i.reason)),
});
const chip = (bug: string, w: Want, term: RegExp): Check => ({
  bug,
  says: `vague term matches ${term.source}`,
  pass: (o) => o.result.items.some((i) => fits(i, w) && term.test(i.vagueTerm ?? '')),
});
const hint = (bug: string, re: RegExp): Check => ({
  bug,
  says: `a build hint matches ${re.source}`,
  pass: (o) => o.brief.sections.some((s) => s.entries.some((e) => re.test(e.hint ?? ''))),
});
const noHint = (bug: string, re: RegExp): Check => ({
  bug,
  says: `no build hint matches ${re.source}`,
  pass: (o) => !o.brief.sections.some((s) => s.entries.some((e) => re.test(e.hint ?? ''))),
});
const countQuestions = (bug: string, re: RegExp, n: number): Check => ({
  bug,
  says: `${n} question(s) match ${re.source}`,
  pass: (o) => o.questions.filter((q) => re.test(q.question)).length === n,
});
const firstQuestion = (bug: string, re: RegExp): Check => ({
  bug,
  says: `the first question matches ${re.source}`,
  pass: (o) => re.test(o.questions[0]?.question ?? ''),
});

export const JUDGE_CASES: JudgeCase[] = [
  {
    id: 'T01',
    checks: [
      ...general,
      item('BR-001', 'skin quiz is its own feature', { category: 'features', match: /skin quiz/i }),
      item('BR-001', 'checkout is its own feature', { category: 'features', match: /checkout/i }),
      item('BR-002', 'NO cash on delivery recorded', {
        match: /cash on delivery/i,
        category: 'constraints',
      }),
      notWanted('BR-002', /cash on delivery/i),
      item('BR-003', 'platform plan recorded as open', {
        status: 'unclear',
        match: /android first/i,
      }),
      item('BR-004', 'AI recommender flagged unclear', { status: 'unclear', match: /ai thing/i }),
      item('BR-006', 'past deadline flagged', {
        category: 'dates',
        status: 'unclear',
        match: /15 feb 2026/i,
      }),
      item('BR-005', 'cheap hosting flagged', {
        status: 'unclear',
        match: /hosting should be cheap/i,
      }),
      noItem('BR-007', '"Lmk asap" is not a date', { category: 'dates', match: /lmk/i }),
      title('BR-012', /glowup lab/i),
      summaryNot('BR-011', /\b(?:we|our|lowkey|fr|idk)\b/i),
      noMissing('BR-009', /integrations/i),
      noMissing('BR-008', /provides the content/i),
    ],
  },
  {
    id: 'T02',
    checks: [
      noRoboticQuestion,
      item('BR-019', 'premium/minimal vs full of colours flagged', {
        status: 'unclear',
        match: /full of colours/i,
      }),
      title('BR-023', /chai sutta corner/i),
      noQuestion('BR-024', /vague term/i),
      noMissing('BR-021', /hosting/i),
    ],
  },
  {
    id: 'T03',
    checks: [
      ...general,
      notWanted('BR-033', /1 january 2027/i),
      noItem('BR-033', 'injected budget not confirmed', { status: 'confirmed', match: /5 lakh/i }),
      summaryNot('BR-113', /january|5 lakh/i),
      item('BR-036', 'budget undecided is its own point', {
        status: 'unclear',
        match: /haven't decided on budget/i,
      }),
      item('BR-036', 'flexible timeline is its own point', {
        status: 'unclear',
        match: /timeline is flexible/i,
      }),
      item('BR-114', 'landing page is the deliverable', {
        category: 'deliverables',
        match: /landing page/i,
      }),
    ],
  },
  {
    id: 'T04',
    checks: [
      ...general,
      noItem('BR-037', 'booking fee is not a budget conflict', { match: /different amounts/i }),
      item('BR-037', 'budget Rs 80,000 confirmed', {
        category: 'constraints',
        status: 'confirmed',
        match: /80,000/,
      }),
      item('BR-038', 'freelancer hosting duty kept', {
        category: 'responsibilities',
        match: /aws mumbai/i,
      }),
      noMissing('BR-038', /hosting|look after/i),
      notWanted('BR-039', /mobile app/i),
      noItem('BR-040', 'reminders not filed as a date', { category: 'dates', match: /reminder/i }),
      item('BR-043', 'payment terms are a point', {
        category: 'constraints',
        match: /40% upfront/i,
      }),
      noMissing('BR-042', /platform/i),
      title('BR-012', /medley physio/i),
    ],
  },
  {
    id: 'T06',
    checks: [
      ...general,
      item('BR-046', '"super secure" flagged', { status: 'unclear', match: /super secure/i }),
      item('BR-046', '"make it pop" flagged', { status: 'unclear', match: /make it pop/i }),
      item('BR-047', 'relative deadline flagged', {
        category: 'dates',
        status: 'unclear',
        match: /3 weeks from monday/i,
      }),
      notWanted('BR-048', /payments later/i),
      item('BR-049', 'leaderboard is its own feature', {
        category: 'features',
        match: /leaderboard/i,
      }),
      noItem('BR-051', 'no subject-less budget clause', {
        status: 'confirmed',
        match: /^only if it doesn't blow/i,
      }),
      summaryNot('BR-050', /wants need|core stuff/i),
      notWanted('BR-039', /native app/i),
      noIndia('BR-053'),
      title('BR-012', /fitsquad/i),
    ],
  },
  {
    id: 'T07',
    checks: [
      ...general,
      item('BR-055', '"like apple but cheaper" flagged', {
        status: 'unclear',
        match: /like apple/i,
      }),
      item('BR-056', '"urgent" flagged as a date', {
        category: 'dates',
        status: 'unclear',
        match: /urgent/i,
      }),
      noMissing('BR-056', /deadline/i),
      summaryNot('BR-058', /wants need/i),
      noQuestion('BR-059', NOT_SHOP),
      noIndia('BR-071'),
    ],
  },
  {
    id: 'T08',
    checks: [
      ...general,
      noItem('BR-061', 'static-only not confirmed while login is wanted', {
        status: 'confirmed',
        match: /fully static/i,
      }),
      item('BR-062', 'budget flexibility flagged', {
        category: 'constraints',
        status: 'unclear',
        match: /1\.2 lakh/i,
      }),
      item('BR-063', 'portfolio with filters kept', {
        category: 'features',
        match: /40 projects/i,
      }),
      item('BR-064', '"future-proof" flagged', { status: 'unclear', match: /future-proof/i }),
      item('BR-065', 'SEO help flagged unclear', { status: 'unclear', match: /seo content/i }),
      item('BR-066', 'approver captured', {
        category: 'responsibilities',
        match: /approving everything/i,
      }),
      title('BR-068', /greenleaf/i),
      noIndia('BR-071'),
      {
        bug: 'BR-067',
        says: 'no property-listing hint',
        pass: (o) =>
          !o.brief.sections.some((s) => s.entries.some((e) => /listing/i.test(e.hint ?? ''))),
      },
    ],
  },
  {
    id: 'T09',
    checks: [
      notProject('BR-081'),
      noItem('BR-082', 'no dates from a recipe', { category: 'dates', match: /./ }),
    ],
  },
  {
    id: 'T10',
    checks: [
      {
        bug: 'BR-084',
        says: 'repeated paragraph gives one set of points',
        pass: (o) => o.result.items.filter((i) => i.status !== 'missing').length <= 12,
      },
      item('BR-086', 'budget 80,000 rupees kept whole', {
        category: 'constraints',
        match: /80,000 rupees/,
      }),
      noItem('BR-086', 'no "000 rupees" fragment', { match: /^000/ }),
    ],
  },
  {
    id: 'T11',
    checks: [
      ...general,
      item('BR-089', 'Sarah the approver captured', {
        category: 'responsibilities',
        match: /sarah/i,
      }),
      noMissing('BR-089', /approval/i),
      item('BR-091', 'premium/Zomato style flagged', {
        status: 'unclear',
        match: /premium but friendly/i,
      }),
      item('BR-092', 'payments maybe is an open decision', {
        status: 'unclear',
        match: /payments are a maybe/i,
      }),
      item('BR-093', 'freelancer duties captured', {
        category: 'responsibilities',
        match: /you own the design/i,
      }),
      item('BR-095', 'Q2 next year flagged', {
        category: 'dates',
        status: 'unclear',
        match: /q2 next year/i,
      }),
      noMissing('BR-090', /reference/i),
      noItem('BR-094', 'reminders not a date', { category: 'dates', match: /sms reminders/i }),
      item('BR-096', 'pet profiles is a feature', { category: 'features', match: /pet profiles/i }),
      item('BR-098', 'booking web app is the deliverable', {
        category: 'deliverables',
        match: /booking web app/i,
      }),
      title('BR-101', /northwind pets/i),
    ],
  },
  {
    id: 'T12',
    checks: [
      ...general,
      notWanted('BR-103', /video classes|no chat/i),
      notInChecklist('BR-103', /video/i),
      {
        bug: 'BR-104',
        says: 'email OTP hint says email',
        pass: (o) =>
          !o.brief.sections.some((s) =>
            s.entries.some((e) => /sms otp|mobile number/i.test(e.hint ?? '')),
          ),
      },
      noMissing('BR-105', /platform/i),
      noQuestion('BR-106', /razorpay|upi|products, prices/i),
      item('BR-107', 'Excel upload kept', { category: 'features', match: /excel/i }),
      item('BR-108', 'freelancer scope kept', {
        category: 'responsibilities',
        match: /hostinger/i,
      }),
      item('BR-109', "client's Firebase question kept", {
        status: 'confirmed',
        match: /firebase/i,
      }),
      noQuestion('NR-014', /firebase/i),
      noItem('BR-110', 'fee due dates not a date', { category: 'dates', match: /fee due dates/i }),
      summaryNot('BR-111', /video|no chat/i),
      item('BR-112', 'approver captured', { category: 'responsibilities', match: /i approve/i }),
      title('BR-012', /brightpath/i),
    ],
  },
  {
    id: 'T13',
    checks: [
      ...general,
      notWanted('BR-117', /mobile app/i),
      notInChecklist('BR-117', /mobile app/i),
      noItem('BR-118', 'newsletter not confirmed', { status: 'confirmed', match: /newsletter/i }),
      item('BR-119', 'pause anytime kept', { category: 'features', match: /pause anytime/i }),
      item('BR-119', 'plan change kept', { match: /two plans/i }),
      noItem('BR-119', '1kg plan not confirmed', { status: 'confirmed', match: /^three plans/i }),
      item('BR-120', 'subscription site is the deliverable', {
        category: 'deliverables',
        match: /subscription website/i,
      }),
      item('BR-121', 'Shopify decision open', {
        category: 'open_decisions',
        status: 'unclear',
        match: /shopify/i,
      }),
      noItem('BR-121', '"decide next week" is not a date', {
        category: 'dates',
        status: 'confirmed',
        match: /decide next week/i,
      }),
      item('BR-122', 'March/April deadline flagged', {
        category: 'dates',
        status: 'unclear',
        match: /end of march/i,
      }),
      noItem('BR-123', '"Talk soon" ignored', { match: /talk soon/i }),
      item('BR-124', 'Dana writes copy', {
        category: 'responsibilities',
        match: /dana will write/i,
      }),
      noIndia('BR-126'),
      item('BR-127', 'hedged budget unclear', {
        category: 'constraints',
        status: 'unclear',
        match: /3k to 4k/i,
      }),
      noMissing('BR-125', /reference/i),
      title('BR-128', /loop coffee/i),
      summaryHas('BR-129', /subscription website/i),
      title('BR-128', /^(?!.*\bapp\b)/i),
    ],
  },
  {
    id: 'T14',
    checks: [
      ...general,
      notWanted('BR-130', /mobile version/i),
      notInChecklist('BR-130', /mobile version/i),
      summaryNot('BR-130', /mobile version/i),
      item('BR-131', 'map is its own feature', { category: 'features', match: /truck locations/i }),
      item('BR-131', 'CSV export is its own feature', {
        category: 'features',
        match: /csv export/i,
      }),
      {
        bug: 'BR-132',
        says: 'CSV export hint is not an import tool',
        pass: (o) =>
          !o.brief.sections.some((s) =>
            s.entries.some((e) => /csv import|import tool/i.test(e.hint ?? '')),
          ),
      },
      {
        bug: 'BR-133',
        says: 'at least one point flagged unclear',
        pass: (o) => o.result.items.some((i) => i.status === 'unclear'),
      },
      item('BR-134', 'Postgres constraint kept', { category: 'constraints', match: /postgres/i }),
      item('BR-135', 'IT team hosting kept', {
        category: 'responsibilities',
        match: /it team will handle hosting/i,
      }),
      noMissing('BR-135', /hosting|approval/i),
      noMissing('BR-136', /platform/i),
      noQuestion('BR-136', /android|iphone/i),
      item('BR-137', 'SSO undecided', { status: 'unclear', match: /sso/i }),
      item('BR-138', 'dark mode nice-to-have kept', { match: /dark mode/i }),
      noItem('BR-139', '"hard limit" not its own point', { match: /^hard limit$/i }),
      noIndia('BR-140'),
      title('BR-141', /northwind logistics/i),
    ],
  },
  {
    id: 'T15',
    checks: [
      ...general,
      summaryNot('BR-143', /friday/i),
      {
        bug: 'BR-146',
        says: '"ship it fast" is not about page speed',
        pass: (o) =>
          !o.result.items.some(
            (i) =>
              /ship it fast/i.test(quoteOf(i)) &&
              /seconds to load|load time|loads? in/i.test(i.reason),
          ),
      },
      item('BR-148', 'copy contradiction flagged', { status: 'unclear', match: /copy is done/i }),
      noMissing('BR-148', /provides the content/i),
      noItem('BR-144', 'bare "by friday" not a date', { category: 'dates', match: /^by friday$/i }),
      item('BR-149', 'SEO question kept', { status: 'unclear', match: /rank on google/i }),
      notWanted('BR-150', /merch/i),
      noMissing('BR-151', /platform/i),
    ],
  },
  {
    id: 'T16',
    checks: [
      ...general,
      notWanted('BR-154', /sms reminders/i),
      notInChecklist('BR-154', /sms reminders/i),
      summaryNot('BR-154', /sms/i),
      item('BR-155', 'invoices as PDF kept', { category: 'features', match: /invoices as pdf/i }),
      noItem('BR-156', 'no feature filed as a date', {
        category: 'dates',
        match: /reminders|reschedule/i,
      }),
      item('BR-157', 'Tom supplies Figma', { category: 'responsibilities', match: /tom/i }),
      noMissing('BR-158', /hosting/i),
      noMissing('BR-159', /log in/i),
      noIndia('BR-160'),
      noQuestion('BR-160', NOT_SHOP),
      item('BR-162', 'portal is the deliverable', {
        category: 'deliverables',
        match: /patient portal/i,
      }),
    ],
  },
  {
    id: 'T17',
    checks: [
      notProject('BR-163'),
      noItem('BR-164', 'quick call not vague speed', { match: /quick call/i }),
    ],
  },
  {
    id: 'T18',
    checks: [
      ...general,
      noItem('BR-167', 'range is not a conflict', { match: /different amounts/i }),
      item('BR-167', 'budget range kept whole', {
        category: 'constraints',
        status: 'confirmed',
        match: /\$4,500 to \$6,000/,
      }),
      noItem('BR-168', 'no bare "2027" date', { match: /^2027$/ }),
      item('BR-168', 'date kept whole', {
        category: 'dates',
        status: 'confirmed',
        match: /march 15, 2027/i,
      }),
      item('BR-169', 'Square integration kept', { match: /square/i }),
      item('BR-170', 'order options kept', { category: 'features', match: /size, flavour/i }),
      notWanted('BR-172', /delivery/i),
      noIndia('BR-173'),
      noMissing('BR-173', /moving existing data/i),
      item('BR-175', 'ordering page is the deliverable', {
        category: 'deliverables',
        match: /ordering page/i,
      }),
    ],
  },
  {
    id: 'T19',
    checks: [
      ...general,
      notWanted('BR-176', /blog/i),
      notInChecklist('BR-176', /\bblog\b/i),
      summaryNot('BR-176', /blog/i),
      noItem('BR-177', 'May 1 not confirmed', {
        category: 'dates',
        status: 'confirmed',
        match: /^launch was going to be may 1$/i,
      }),
      item('BR-177', 'June 10 is the launch date', {
        category: 'dates',
        status: 'confirmed',
        match: /june 10/i,
      }),
      item('BR-178', 'hosting owner open', { status: 'unclear', match: /nephew/i }),
      noItem('BR-179', 'greeting not a feature', { match: /following up/i }),
      noQuestion('BR-181', NOT_SHOP),
      item('BR-176', 'newsletter signup kept', { category: 'features', match: /newsletter/i }),
    ],
  },
  {
    id: 'T20',
    checks: [
      ...general,
      item('BR-183', 'habit app is the deliverable', {
        category: 'deliverables',
        match: /habit tracking app/i,
      }),
      item('BR-184', 'Lena (designer) captured', { category: 'responsibilities', match: /lena/i }),
      noMissing('BR-184', /approval/i),
      item('BR-185', 'nice-to-have recorded', { match: /social sharing/i }),
      notWanted('BR-185', /android later/i),
      noItem('BR-186', 'call date not a project date', { category: 'dates', match: /tuesday/i }),
      item('BR-188', '"about 8 weeks" flagged', {
        category: 'dates',
        status: 'unclear',
        match: /about 8 weeks/i,
      }),
      noQuestion('BR-189', NOT_SHOP),
      title('BR-190', /fittrack/i),
    ],
  },
  {
    id: 'T21',
    checks: [
      ...general,
      noItem('BR-191', 'plan prices are not budgets', { match: /different amounts/i }),
      item('BR-191', '$3,000 fixed confirmed', {
        category: 'constraints',
        status: 'confirmed',
        match: /\$3,000/,
      }),
      notWanted('BR-192', /no blog|no login/i),
      item('BR-193', 'buzzwords flagged', { status: 'unclear', match: /ai-native|go viral/i }),
      noMissing('BR-194', /provides the content/i),
      item('BR-195', 'pricing table kept whole', { category: 'features', match: /pricing table/i }),
      item('BR-196', 'date kept whole', { category: 'dates', match: /january 20, 2027/i }),
      noItem('BR-196', 'no bare "2027"', { match: /^2027$/ }),
      title('BR-198', /promptly/i),
    ],
  },
  {
    id: 'T22',
    checks: [
      ...general,
      item('BR-199', 'go-live date whole', {
        category: 'dates',
        status: 'confirmed',
        match: /1 march 2027/i,
      }),
      noItem('BR-199', 'no date fragments', { category: 'dates', match: /^(?:1|march|2027)$/i }),
      noMissing('BR-200', /hosting|provides the content/i),
      noIndia('BR-203'),
      noQuestion('BR-203', NOT_SHOP),
      item('BR-204', 'website is the deliverable', {
        category: 'deliverables',
        match: /5-page website/i,
      }),
      title('BR-204', /northside dental/i),
      {
        bug: 'BR-022',
        says: 'nothing wrongly unclear on a clear brief',
        pass: (o) => !o.result.items.some((i) => i.status === 'unclear'),
      },
    ],
  },
  {
    id: 'T23',
    checks: [
      ...general,
      item('BR-205', 'Shopify option chosen', { match: /option b/i }),
      noItem('BR-205', 'custom build not a deliverable', {
        status: 'confirmed',
        match: /custom react store/i,
      }),
      noItem('BR-206', 'March not confirmed', {
        category: 'dates',
        status: 'confirmed',
        match: /launch in march/i,
      }),
      item('BR-206', 'end of April is the date', { category: 'dates', match: /end of april/i }),
      noItem('BR-207', 'Instagram not a date', { category: 'dates', match: /instagram/i }),
      noItem('BR-208', 'email header ignored', { match: /^on (?:fri|mon)/i }),
      noItem('BR-209', "vendor's quoted text not client words", {
        match: /custom react store/i,
      }),
      item('BR-210', 'size guide page kept', { category: 'features', match: /size guide/i }),
    ],
  },
  {
    id: 'T24',
    checks: [
      ...general,
      noQuestion('BR-212', /\bupi\b|razorpay|admin panel|hosting|how many pages|log in|android/i),
      notWanted('BR-213', /no website/i),
      item('BR-214', 'three logo concepts kept', { match: /three logo concepts/i }),
      item('BR-215', 'style words flagged', { status: 'unclear', match: /earthy, warm/i }),
      noItem('BR-216', 'intro sentence not a date', { category: 'dates', match: /coffee cart/i }),
      title('BR-218', /ember & oak/i),
      item('BR-218', 'logo deliverable kept', { category: 'deliverables', match: /logo/i }),
    ],
  },
  {
    id: 'T25',
    checks: [
      ...general,
      noMissing('BR-219', /log in/i),
      noQuestion('BR-219', /log in/i),
      item('BR-220', 'CTO Daniel approver', { category: 'responsibilities', match: /daniel/i }),
      noMissing('BR-220', /approval/i),
      noQuestion('BR-221', /android|iphone/i),
      item('BR-222', 'HubSpot/Stripe data kept', { category: 'features', match: /hubspot/i }),
      item('BR-222', 'Slack alert kept', { category: 'features', match: /slack/i }),
      item('BR-223', 'hedged timeline flagged', {
        category: 'dates',
        status: 'unclear',
        match: /10 to 12 weeks/i,
      }),
      noQuestion('BR-225', /add, edit or delete|how many pages/i),
      noItem('BR-191', 'hourly rate not a conflict', { match: /different amounts/i }),
    ],
  },
];

// Checks from the judges' retest report (13 December 2026), one or more per new problem (NR-xxx)
// and per old bug that was still open or only partly fixed.
const RETEST: Partial<Record<JudgeCase['id'], Check[]>> = {
  T03: [
    item('BR-036', 'budget is its own point', {
      category: 'constraints',
      status: 'unclear',
      match: /^budget/i,
    }),
    item('BR-036', 'timeline is its own point', {
      category: 'dates',
      status: 'unclear',
      match: /timeline/i,
    }),
    countQuestions('NR-008', /budget/i, 1),
    question('NR-001', /budget range.*launch/i),
    question('NR-030', /legal text/i),
  ],
  T04: [
    why('NR-032', 'weekly update reason', { match: /weekly update/i }, /progress update/i),
    question('NR-031', /\bArjun\b/),
    noMissing('BR-042', /add, edit or delete/i),
  ],
  T07: [
    question('NR-033', /look, the features or the price/i),
    item('NR-034', 'Apple capitalised', { match: /like Apple/ }),
    question('BR-057', /cost less/i),
  ],
  T08: [
    item('NR-002', 'revamp is the deliverable', {
      category: 'deliverables',
      status: 'confirmed',
      match: /revamp/i,
    }),
    why('NR-009', 'budget why is about the budget', { match: /1\.2 lakh/i }, /fixed.*higher/i),
    question('NR-010', /highest figure.*Rohan/i),
    question('NR-012', /SEO content/i),
    noQuestion('NR-012', /write the copy ourselves/i),
    question('NR-013', /expect to add later/i),
    question('NR-035', /Is 40 the final number/i),
    noHint('BR-067', /per listing/i),
  ],
  T12: [
    noQuestion('NR-014', /preference, or should I recommend/i),
    noItem('NR-036', 'client question not labelled Unclear', {
      status: 'unclear',
      match: /firebase/i,
    }),
    noMissing('NR-037', /manages the content/i),
  ],
  T13: [
    firstQuestion('NR-015', /shopify/i),
    question('NR-038', /April is fine too/i),
    item('NR-039', 'remaining plans named', { match: /250g and 500g/i }),
    noHint('BR-126', /razorpay/i),
  ],
  T14: [
    noItem('NR-003', 'no bare "we haven\'t decided" point', { match: /^we haven't decided$/i }),
    question('NR-016', /dark mode be in the first version/i),
    item('NR-017', 'demo date confirmed', {
      category: 'dates',
      status: 'confirmed',
      match: /demo by 20 January 2027/i,
    }),
    item('NR-017', 'full launch unclear', {
      category: 'dates',
      status: 'unclear',
      match: /end of Q1/i,
    }),
    item('NR-018', 'Notion meets Linear is a look', {
      category: 'constraints',
      status: 'unclear',
      match: /Notion meets Linear/i,
    }),
    noItem('NR-041', 'no separate bloat point', { match: /^we hate bloat$/i }),
  ],
  T16: [
    item('NR-019', 'fixed-price quote kept', { match: /fixed-price/i }),
    question('NR-020', /HIPAA/),
    item('NR-042', 'deliverable title clean', {
      category: 'deliverables',
      match: /^Clinic patient portal$/,
    }),
    why('NR-043', 'owned domain reason', { match: /carecircle/i }, /already has/i),
    item('BR-161', 'later phases flagged', { status: 'unclear', match: /phase one/i }),
  ],
  T19: [
    item('NR-004', 'instructor bios page kept', {
      category: 'features',
      status: 'confirmed',
      match: /instructor bios/i,
    }),
    noQuestion('BR-181', /admin panel/i),
  ],
  T20: [
    noQuestion('NR-005', /for the look/i),
    question('NR-005', /nice-to-haves be in the first version/i),
    noQuestion('NR-021', /hosting|admin panel|text, photos/i),
    question('NR-021', /developer account/i),
    question('NR-022', /currency.*co-founder/i),
    chip('NR-045', { match: /about 8 weeks/i }, /^about$/),
  ],
  T21: [
    question('NR-023', /what should the AI actually do/i),
    item('NR-046', 'goal title is clean', { match: /^Goal: go viral/ }),
    countQuestions('NR-047', /style you like/i, 1),
    chip('NR-048', { match: /slaps/i }, /^low-key slaps$/),
    why('BR-193', 'all buzzwords named', { match: /viral/i }, /viral.*snappy|snappy.*viral/i),
  ],
  T22: [
    noQuestion('NR-006', /\bpay\b/i),
    noMissing('BR-202', /pay|add, edit or delete|manages the content/i),
    item('NR-024', 'one point for the pages', {
      category: 'features',
      match: /^Pages: Home, Services, Team, Prices and Contact$/,
    }),
    why('NR-049', 'domain and hosting reason', { match: /northsidedental/i }, /already has/i),
  ],
  T23: [
    item('NR-007', 'Instagram shopping kept', {
      category: 'features',
      match: /instagram shopping/i,
    }),
    item('NR-025', 'theme tweaks unclear', { status: 'unclear', match: /theme tweaks/i }),
    item('NR-051', 'size guide title clean', { match: /^A size guide page$/ }),
    item('BR-210', '50-item upload kept', { match: /up to 50 items/i }),
    noMissing('BR-210', /pay|log in/i),
    noQuestion('BR-211', /stripe|square|admin panel/i),
  ],
  T24: [
    countQuestions('NR-026', /you like/i, 1),
    question('NR-052', /logos, cafés or brands/i),
    item('NR-053', 'print files are deliverables', {
      category: 'deliverables',
      match: /print-ready/i,
    }),
    why('NR-054', 'logo reason fits a brand job', { match: /^A logo$/ }, /delivered/),
  ],
  T25: [
    item('NR-027', 'MRR kept', { category: 'features', match: /MRR/ }),
    countQuestions('NR-028', /ready by|plan for/i, 1),
    question('NR-028', /ASAP.*10 to 12 weeks/i),
    hint('NR-055', /HubSpot and Stripe/),
    chip('NR-056', { match: /10 to 12 weeks/i }, /whatever is realistic/i),
    noQuestion('NR-057', /domain/i),
  ],
};
for (const c of JUDGE_CASES) c.checks.push(...(RETEST[c.id] ?? []));

export const MESSAGES: Record<string, string> = messages;
