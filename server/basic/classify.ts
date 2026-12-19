// Decides what one piece of the client's message is: a deliverable, feature, date, budget,
// responsibility, an exclusion ("no mobile app"), a change of mind, or a question for the freelancer.
import type { CategoryId } from '../../shared/categories';
import { findVagueTerm } from '../../shared/trust/vagueTerms';
import { extractFacts } from '../../shared/trust/factTokens';
import { MONEY_RE } from '../../shared/build/patterns';
import { FEATURE_NOUN, type Piece, type Span } from './segment';

export type DraftKind =
  | 'exclusion'
  | 'drop'
  | 'budget'
  | 'rate'
  | 'terms'
  | 'date'
  | 'deliverable'
  | 'feature'
  | 'constraint'
  | 'responsibility'
  | 'approval'
  | 'question'
  | 'request'
  | 'defer'
  | 'style'
  | 'call';

export interface Draft {
  kind: DraftKind;
  category: CategoryId;
  status: 'confirmed' | 'unclear';
  text: string;
  reason: string;
  span: Span;
  piece: Piece;
  vagueTerm?: string;
  // For a change of mind: what the client dropped ("the blog", "point 3", "that").
  target?: string;
  extraQuotes?: string[];
  question?: string;
  // Points split from one sentence share a group, so they can share one question.
  group?: string;
}

const MONTH =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const NUMWORD =
  'one|two|three|four|five|six|seven|eight|nine|ten|twelve|a couple of|a few|\\d+(?:\\s*(?:-|to)\\s*\\d+)?';
export const TIME_EXPR_RE = new RegExp(
  [
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH})\\b(?:\\s+\\d{4})?`,
    `\\b(?:${MONTH})\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?`,
    `\\b(?:end|start|beginning|middle|mid)[- ]of\\s+(?:${MONTH}|q[1-4]|the (?:month|year|quarter))\\b`,
    `\\b(?:in|by|before|until|from)\\s+(?:${MONTH})\\b`,
    `\\b(?:${MONTH})\\s+20\\d\\d\\b`,
    `\\bq[1-4]\\b(?:\\s+(?:next year|20\\d\\d))?`,
    `\\b(?:(?:in|within|under|by)\\s+(?:the\\s+next\\s+)?)?(?:${NUMWORD})\\s+(?:business |working )?(?:days?|weeks?|months?|hours?|din)\\b`,
    `\\b(?:by|before|on)\\s+(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)\\b`,
    `\\b(?:before|by|for|until|after)\\s+(?:diwali|holi|eid|christmas|navratri|dussehra|pongal|onam|new year)\\b`,
    `\\b(?:asap|as soon as possible|urgent(?:ly)?|soon|sometime|right away|rn)\\b`,
    `\\b(?:next|this)\\s+(?:weekend|week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\\b`,
    `\\b(?:by|before|on|until)\\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|tonight)\\b`,
    `\\b\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}\\b`,
  ].join('|'),
  'i',
);
const DEADLINE_CUE_RE =
  /\b(deadline|launch\w*|go[- ]?live|goes? live|live (?:by|on|in|before)|ready (?:by|before|for)|due (?:by|on)?|demo|deliver(?:ed)? by|milestone|final files|done by|finish(?:ed)? by|ship(?:ped)? (?:it )?(?:by|in)|ship it|need (?:it|this|them)|timeline|turnaround|asap|as soon as possible|urgent|opening|weeks?|months?|days?|din)\b/i;

export const MONEY = new RegExp(
  `${MONEY_RE.source}|\\b(?:usd|gbp|eur|aud|cad|sgd|inr|rs\\.?)\\s?\\d|\\b\\d+(?:\\.\\d+)?\\s?l\\b|\\b\\d+\\s?(?:bucks|quid)\\b`,
  'i',
);
const BUDGET_WORD_RE =
  /\b(budget|fixed|total|quote|spend|capped|cap|max(?:imum)?|we pay|pay you|can do up to|hard limit|ballpark|range|cost us|all in)\b/i;
const PRICE_CTX_RE =
  /\/\s?(?:mo|month|yr|year|user|seat)\b|\bper (?:month|year|user|seat|item|product)\b|\ba month\b|\bfee\b|\bdeposit\b|\bprices?\b|\bpriced\b|\btiers?\b|\bplans?\b|\bcharges?\b|\bat [$£€₹]\s?\d/i;
const RATE_RE = /\/\s?(?:hour|hr|h)\b|\bper hour\b|\ban hour\b|\bhourly\b/i;
const TERMS_RE =
  /(?:paid |payable )?\d{1,3}\s?% (?:upfront|up front|advance|in advance|now|on (?:delivery|handover|launch|completion|signing|approval))[^.;]*|payable in [\w-]+ milestones|in [\w-]+ milestones|\d{1,3}\s?% advance[^.;]*/i;
const BUDGET_FLEX_RE =
  /\b(?:can|could|might|may) (?:stretch|go|extend|increase)(?: up)? to\b|\ba bit (?:higher|more)\b|\bthough\b|\bdepends?\b|\bdepending\b|\bor so\b|\bthink\b|\btight\b|\b(?:he|she|they|we|i)(?:'ll| will) confirm\b|\bconfirm with\b|\bif (?:it|you|the)\b[^.]*\b(?:higher|more|slaps|cracked)\b/i;

const HEDGE_RE =
  /\b(maybe|might|perhaps|possibly|not sure|probably|if (?:it'?s )?cheap|only if|if (?:the )?budget allows|if possible|we'?ll see|is a maybe|are a maybe|idk|no idea|kinda want|later maybe|open to (?:replacing|changing|switching))\b/i;
const DEFER_RE =
  /\b(?:we(?:'ll| will) decide|haven'?t decided|not decided|undecided|let'?s discuss(?: it)? later|discuss later|to be decided|i'?ll check|get back to you|not sure (?:yet )?(?:if|whether)|is a maybe|are a maybe|we'?ll see|still deciding)\b/i;

const EXCL_RE =
  /^(?:no|not|nothing|without)\b(?!\s+(?:rush|worries|problem|pressure|stress|hurry|idea|wait|doubt))|\b(?:don'?t|do not|doesn'?t|does not|won'?t|will not)\s+(?:really\s+)?(?:need|want|require|include|have)\b|\b(?:is|are) not (?:needed|required|necessary|wanted)\b|\bnot (?:needed|required)\b|\bnot doing\b|\bnot in (?:v1|this quote|scope|this phase|phase one|the first version|the mvp)\b|\bout of scope\b/i;
const DROP_RE =
  /(?:^|\b(?:actually|please|but|so|ok)\b,?\s*)(?:scratch|drop|cancel|remove|forget(?: about)?|skip|ditch)\s+(that|the [\w\s-]{1,30}?|point \d+|[\w-]+)(?=\s*(?:for now|,|$|\.|instead|from))/i;

const DELIV_NOUN_RE =
  /\b(web app|mobile app|app|application|website|web site|site|landing page|online store|store|shop|portal|platform|dashboard|tool|crm|lms|marketplace|ordering page|logo|brand guide|brand identity|branding|print-ready files|mvp|bot|chatbot|extension|plugin|game)\b/i;
const NEED_RE =
  /\b(need|needs|want|wants|wanna|looking for|would like|'d like|build|building|create|make|require|revamp|redesign|launching)\b/i;

const NAME_STOP = new Set([
  'Teachers',
  'Patients',
  'Customers',
  'Users',
  'Parents',
  'Doctors',
  'Staff',
  'Admins',
  'Students',
  'Members',
  'Visitors',
  'People',
  'Clients',
  'Must',
  'Budget',
  'Deadline',
  'Launch',
  'Scope',
  'Hero',
  'Auth',
  'Mobile',
  'Payments',
  'Please',
  'Customers',
  'Also',
  'Oh',
  'Ship',
  'Keep',
  'Add',
  'Think',
]);
const VERBS =
  '(?:send|sends|provide|provides|supply|supplies|share|shares|write|writes|writing|handle|handles|take care of|give|gives|arrange|upload|manage|manages|own|owns|look after|looks after|shoot|shoots|take|takes|do|does|approve|approves|approving|sign off|signs off|sign the contract|signs the contract|build|design|deploy|set up|sets up|host)';
const ROLE =
  '(?:brother|sister|son|daughter|wife|husband|father|dad|mother|mom|mum|cousin|uncle|aunt|nephew|niece|friend|partner|manager|accountant|designer|developer|dev|staff|team|it team|it guy|it person|agency|cto|ceo|cofounder|co-founder|founder|assistant|photographer|writer|copywriter|ops)';
const RESP_RES: RegExp[] = [
  new RegExp(
    `\\b(?:i|we|you|they)(?:'ll|'d| will| would| can| shall| just| also| are going to| do)?\\s+(?:\\w+\\s+)?${VERBS}\\b`,
    'i',
  ),
  new RegExp(
    `\\b(?:my|our|their|his|her)\\s+(?:[\\w-]+,?\\s+){0,2}${ROLE}\\b[^.;]{0,40}?\\b${VERBS}\\b`,
    'i',
  ),
  new RegExp(
    `\\b(?:co-?founder|cto|ceo|founder|manager|owner|director|partner)\\s+(?:signs|approves|has final say)`,
    'i',
  ),
  /\b(?:they|we|i) (?:have|has) (?:a|an|our own|in-house) (?:designer|developer|writer|photographer|it team)/i,
  /\bis the (?:product|project) owner\b|\bhas (?:the )?final say\b|\bbe the one approving\b/i,
  /^please (?:send|share|give|provide)\b/i,
];
const NAME_RESP_RE = new RegExp(
  `\\b([A-Z][a-z]+)(?: from \\w+)?(?:,)?\\s+(?:will |'ll |is |are |can )?(?:also )?${VERBS}\\b`,
);
const APPROVAL_RE = /approv|signs? off|final say|product owner|project owner|signs the contract/i;

/** "Printing will be handled by my vendor", "The logo will come from our designer". */
export const HANDOFF_RE =
  /\b(?:handled|managed|done|taken care of|looked after|arranged|provided|supplied|printed|written|designed|shot|delivered|hosted|maintained)\s+by\s+(?:my|our|the|their|his|her|a|an)\s+[\w-]+|\bcomes?\s+from\s+(?:my|our|the|their|his|her)\s+[\w-]+/i;

/** The freelancer's half: "but you should coordinate with them", "you need to resize them". */
export const YOUR_PART_RE =
  /^(?:(?:but|and|so|then|however)\s*,?\s+)?you(?:'ll|\s+will|\s+should|\s+must|\s+need to|\s+have to|\s+can|\s+would need to)\s+[a-z]/i;

const FEATURE_ACTION_RE =
  /\b(?:users?|customers?|patients?|parents?|teachers?|doctors?|staff|admins?|members?|visitors?|clients?|people|students?|front-desk staff)\s+(?:can |should |must |will |could )?(?:be able to )?(?:\w+)|\b(?:should|must|needs? to|has to|will|can)\s+(?:be able to\s+)?(?:pull|show|send|let|allow|support|ping|connect|integrate|sync|track|display|list|notify|email|text|export|import|generate|calculate|accept|take|have)\b/i;
const CONSTRAINT_RE =
  /\b(?:comply|compliant|compliance|hipaa|gdpr|wcag|accessib\w*|existing|already (?:own|use|have|bought|run)|static|backend|dark mode only|english only|only english|must work on|work on mobile|mobile browsers?|responsive|tech stack|built (?:on|with)|postgres|mysql|firebase|aws|azure|gcp|vercel|hostinger|siteground|godaddy|domain|hosting|host on|lightweight|bloat|internal|customer-facing|keep it|work with our|budget|only|shipping|must follow|regulations?|act|law|legal|dpdp)\b/i;
const CONTENT_READY_RE =
  /\b(?:copy|content|text|photos?|logos?|designs?|figma(?: file)?|brand kit)\b[^.]{0,20}\b(?:is|are) (?:done|ready|finished)\b/i;

const lead = (s: string): string =>
  s
    .replace(
      /^(?:(?:and|also|oh and|plus|so|but|then|oh|ok|okay|yeah|well|um|basically|alright)[,!]?\s+)+/i,
      '',
    )
    .replace(
      /^(?:can (?:u|you) (?:please )?(?:make|build|create|do)(?: me| us)?|(?:we|i)(?:'d| would)?\s+(?:also\s+)?(?:really\s+)?(?:kinda\s+)?(?:need|want|like|wanna|would like)(?:\s+to have)?|we(?:'re| are) looking for|it\s+(?:should|must|needs to)\s+(?:have|include)|(?:please\s+)?(?:also\s+)?(?:add|include)|need)\s+/i,
      '',
    );
export const cap = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const clean = (s: string): string =>
  cap(
    lead(s.trim())
      .replace(/\s*(?:pls|please|fr|tbh|lol)\s*$/i, '')
      .replace(/\s+instead$/i, '')
      .replace(/^it to\s+/i, 'goal: ')
      .replace(/^(.+?)\s+(?:connected|integrated|synced|linked)$/i, 'connect $1')
      .trim(),
  );

function sub(piece: Piece, from: number, to: number): Span {
  let s = piece.start + from;
  let e = piece.start + to;
  const t = piece.text;
  while (s < e && /[\s,;:]/.test(t.charAt(s - piece.start))) s += 1;
  while (e > s && /[\s,;:.]/.test(t.charAt(e - 1 - piece.start))) e -= 1;
  return { start: s, end: e };
}

function exclusionText(t: string): string {
  const later = /\b(?:for now|yet|this year|in v1|not in v1|later)\b/i.test(t) ? ' (for now)' : '';
  const patterns: RegExp[] = [
    /\b(?:do not|don'?t)\s+(?:really\s+)?(?:need|want|require)\s+(.+)$/i,
    /\bnot doing\s+(.+?)(?:\s+(?:this year|anymore|for now))?$/i,
    /^(.+?)\s+(?:is|are) not (?:needed|required|necessary|wanted)$/i,
    /^(?:no|nothing|without)\s+(.+?)(?:\s+(?:needed|required|for now|yet|at all|pls|please))*$/i,
  ];
  for (const re of patterns) {
    const m = re.exec(t.trim());
    if (m?.[1])
      return `Not included${later}: ${m[1].replace(/\s+(?:for now|yet|this year|anymore)$/i, '')}`;
  }
  return `Not included${later}: ${t.replace(/^(?:out of scope(?: for now)?|not in v1)[:,]?\s*/i, '')}`;
}

function hedged(t: string): { term: string; reason: string } | null {
  const h = HEDGE_RE.exec(t);
  if (h) {
    const term = h[1] ?? h[0];
    if (/only if|if cheap|if it'?s cheap|budget allows/i.test(term))
      return {
        term,
        reason: 'This depends on cost; ask whether it is in the first version or a later extra.',
      };
    return {
      term,
      reason: `"${term}" means this is not decided; ask whether it is in the first version.`,
    };
  }
  const v = findVagueTerm(t);
  return v ? { term: v.term, reason: v.reason } : null;
}

const dateTerms = (t: string): string[] =>
  [...t.matchAll(new RegExp(TIME_EXPR_RE.source, 'gi'))].map((m) => m[0]);

const RELATIVE_DATE_RE =
  /\bnext year\b|\bq[1-4]\b(?!\s*20\d\d)|\bfrom (?:today|monday|now|tuesday|wednesday|thursday|friday)\b|\babout \d|\blike \d|\btops\b|\bwhatever\b|\bthinking\b|\bflexible\b|\bsometime\b|\bish\b|\bor so\b|\broughly\b|\baround\b/i;
const TWO_OPTIONS_RE = /\b(?:is|are) (?:also )?(?:fine|ok|okay) too\b|\bor\b/i;
export const SUPERSEDE_RE =
  /\b(?:was going to be|were going to|instead of|is now|now (?:is|be)|moved (?:to|from)|pushed|let'?s say|changed to|new date|make it)\b/i;

function parseDate(s: string, now: Date): Date | null {
  const m = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH})\\s+(\\d{4})\\b|\\b(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`,
    'i',
  ).exec(s);
  if (!m) return null;
  const day = Number(m[1] ?? m[5]);
  const mon = (m[2] ?? m[4] ?? '').slice(0, 3).toLowerCase();
  const year = Number(m[3] ?? m[6]);
  const idx = [
    'jan',
    'feb',
    'mar',
    'apr',
    'may',
    'jun',
    'jul',
    'aug',
    'sep',
    'oct',
    'nov',
    'dec',
  ].indexOf(mon);
  if (idx < 0 || !year) return null;
  void now;
  return new Date(Date.UTC(year, idx, day));
}

function dateDraft(piece: Piece, span: Span, text: string, now: Date): Draft {
  const t = text;
  const base: Draft = {
    kind: 'date',
    category: 'dates',
    status: 'confirmed',
    text: cap(t.replace(/^(?:(?:and|also|so|but|oh and)\s+)+/i, '')),
    reason: 'The client gave this date directly.',
    span,
    piece,
  };
  const terms = dateTerms(t);
  if (SUPERSEDE_RE.test(t) && terms.length >= 2) {
    const instead = /instead of\s+(.+?)$/i.exec(t);
    const oldT = instead ? (terms[terms.length - 1] ?? '') : (terms[0] ?? '');
    const newT = instead ? (terms[0] ?? '') : (terms[terms.length - 1] ?? '');
    const what = /\blaunch\w*|go[- ]?live|deadline|demo/i.exec(t)?.[0] ?? 'Date';
    return {
      ...base,
      text: `${cap(what.toLowerCase())}: ${newT.replace(/^(?:in|by|before|from)\s+/i, '')} (changed from ${oldT.replace(/^(?:in|by|before|from|of)\s+/i, '')})`,
      reason: 'The client changed this date; the newer one is kept.',
    };
  }
  const v = findVagueTerm(t);
  if (/\b(?:asap|as soon as possible|urgent|soon|rn|right away)\b/i.test(t) || v?.term === 'asap') {
    const term = (
      /\b(asap|as soon as possible|urgent|soon|rn|right away)\b/i.exec(t)?.[1] ?? 'asap'
    ).toLowerCase();
    return {
      ...base,
      status: 'unclear',
      vagueTerm: term,
      reason: `"${term}" is not a date; ask for the day it must be live.`,
    };
  }
  const months = new Set(
    (t.match(new RegExp(`\\b(?:${MONTH})\\b`, 'gi')) ?? []).map((m) => m.slice(0, 3).toLowerCase()),
  );
  if (
    (terms.length >= 2 || months.size >= 2) &&
    TWO_OPTIONS_RE.test(t) &&
    !/\bbecause\b|\bfor the board\b/i.test(t)
  ) {
    return {
      ...base,
      status: 'unclear',
      reason: 'Two possible dates are given; ask which one is the real deadline.',
    };
  }
  const rel = RELATIVE_DATE_RE.exec(t);
  if (rel) {
    return {
      ...base,
      status: 'unclear',
      vagueTerm: rel[0],
      reason: `"${rel[0].trim()}" makes this a rough or relative date; ask for the exact day.`,
    };
  }
  if (v) return { ...base, status: 'unclear', vagueTerm: v.term, reason: v.reason };
  const when = parseDate(t, now);
  if (when && when.getTime() < now.getTime()) {
    return {
      ...base,
      status: 'unclear',
      reason: 'This date has already passed; ask for the real deadline.',
    };
  }
  return base;
}

function moneyDrafts(piece: Piece): Draft[] | null {
  const t = piece.text;
  if (!MONEY.test(t)) return null;
  const rate = RATE_RE.test(t);
  if (!rate && PRICE_CTX_RE.test(t) && !BUDGET_WORD_RE.test(t)) return null;
  const out: Draft[] = [];
  let budgetEnd = t.length;
  const terms = TERMS_RE.exec(t);
  if (terms && terms.index > 0) {
    budgetEnd = terms.index;
    out.push({
      kind: 'terms',
      category: 'constraints',
      status: 'confirmed',
      text: `Payment terms: ${terms[0].replace(/^(?:paid|payable)\s+/i, '').trim()}`,
      reason: 'The client stated how payment is split.',
      span: sub(piece, terms.index, terms.index + terms[0].length),
      piece,
    });
  }
  const span = sub(piece, 0, budgetEnd);
  const bt = t.slice(0, budgetEnd).replace(/[\s,;]+$/, '');
  const amounts = [...extractFacts(bt)].filter((f) => /^\d/.test(f) && Number(f) >= 100);
  const range = /\d\s*(?:k|l|lakhs?|usd|dollars|rupees)?\s*(?:to|-|–|and)\s*[$£€₹]?\s?\d/i.test(bt);
  const flex = BUDGET_FLEX_RE.exec(bt);
  const vague = findVagueTerm(bt);
  const base: Draft = {
    kind: rate ? 'rate' : 'budget',
    category: 'constraints',
    status: 'confirmed',
    text: rate ? `Rate: ${clean(bt)}` : clean(bt),
    reason: 'The client stated the budget directly.',
    span,
    piece,
  };
  if (flex)
    out.unshift({
      ...base,
      status: 'unclear',
      reason:
        'The budget is not firm (it can move or depends on something); ask for the real ceiling.',
    });
  else if (vague)
    out.unshift({ ...base, status: 'unclear', vagueTerm: vague.term, reason: vague.reason });
  else if (amounts.length >= 2 && !range && !rate)
    out.unshift({
      ...base,
      status: 'unclear',
      reason: 'Two different amounts are given; ask which one is the budget.',
    });
  else out.unshift(base);
  return out;
}

function responsibility(t: string): boolean {
  if (RESP_RES.some((re) => re.test(t))) return true;
  const m = NAME_RESP_RE.exec(t);
  return !!m && !NAME_STOP.has(m[1] ?? '');
}

export function classify(piece: Piece, now: Date): Draft[] {
  const t = piece.text;
  if (!/[a-z]/i.test(t) || t.length < 3) return [];
  const span: Span = { start: piece.start, end: piece.end };
  const make = (
    kind: DraftKind,
    category: CategoryId,
    status: Draft['status'],
    text: string,
    reason: string,
    extra: Partial<Draft> = {},
  ): Draft => ({
    kind,
    category,
    status,
    text,
    reason,
    span,
    piece,
    ...extra,
  });
  // A shared responsibility splits into two Responsibility points, each quoting its own half.
  if (piece.shared || (HANDOFF_RE.test(t) && !hedged(t)))
    return [
      make(
        'responsibility',
        'responsibilities',
        'confirmed',
        clean(t),
        piece.shared
          ? 'The client said this part is yours, next to what someone else does.'
          : 'The client said who does this.',
      ),
    ];
  if (/\byour (?:portfolio|work|site)\b/i.test(t) && !NEED_RE.test(t)) return [];
  if (/\bfixed[- ]price\b/i.test(t) && /\bquote\b/i.test(t))
    return [
      make(
        'terms',
        'constraints',
        'confirmed',
        'Pricing: the client wants a fixed-price quote',
        'The client asked for one fixed price rather than hourly billing.',
      ),
    ];
  // "We want to revamp greenleafinteriors.in": the existing site is the job.
  const revamp =
    /^(?:(?:but|and|so)\s+)?(?:(?:we|i)\s+(?:also\s+)?(?:want|need|would like|'d like)\s+to\s+)?(revamp|redesign|rebuild|refresh|redo|overhaul)\s+(.+?)[.!]?$/i.exec(
      t,
    );
  if (
    revamp &&
    /\.(?:com|in|co\.uk|org|io|net|health)\b|\b(?:site|website|app|store|shop|portal)\b/i.test(
      revamp[2] ?? '',
    )
  )
    return [
      make(
        'deliverable',
        'deliverables',
        'confirmed',
        `${cap((revamp[1] ?? '').toLowerCase())} of ${/\./.test(revamp[2] ?? '') ? 'the existing site ' : ''}${(revamp[2] ?? '').replace(/^(?:the|our|my)\s+/i, 'the existing ')}`,
        'The client named the site they want reworked.',
      ),
    ];
  // "we might need your help with SEO content too": an extra the client may add to the job.
  const help =
    /\b(?:might|may|could|probably)\s+(?:also\s+)?need\s+(?:your|some)\s+help\s+with\s+(.+?)(?:\s+too|\s+as well)?[.!]?$/i.exec(
      t,
    );
  if (help)
    return [
      make(
        'request',
        'features',
        'unclear',
        `${cap(help[1] ?? '')} (the client might need your help)`,
        'The client might want you to do this too; confirm whether it is part of the job and the price.',
        {
          vagueTerm: /\bmight\b/i.exec(t)?.[0] ?? 'might',
          question: `Do you want me to take on ${help[1] ?? 'this'} too? I can add it to the quote as a separate line.`,
        },
      ),
    ];
  // "I'm opening a coffee cart called ...": who the client is, not what to build.
  if (
    /^(?:hi!?\s+)?(?:i'?m|i am|we'?re|we are)\s+(?:opening|launching|starting|running|a|an|the)\b/i.test(
      t,
    ) &&
    !/\b(?:need|want|looking for)\b/i.test(t)
  )
    return [];

  const drop = DROP_RE.exec(t);
  if (drop) {
    return [
      make('drop', 'constraints', 'confirmed', '', 'The client dropped this.', {
        target: (drop[1] ?? '').trim(),
      }),
    ];
  }
  if (piece.list === 'out' || (EXCL_RE.test(t) && !/\bfor\s+\w+ing\b/i.test(t))) {
    return [
      make('exclusion', 'constraints', 'confirmed', exclusionText(t), 'The client ruled this out.'),
    ];
  }

  if (piece.asks) {
    if (
      /\b(?:call|meet(?:ing)?|catch up|chat)\b/i.test(t) &&
      /\b(?:free|available|time|when)\b/i.test(t)
    )
      return [make('call', 'open_decisions', 'unclear', '', '')];
    const req =
      /^(?:and\s+)?(?:can|could|would) you (?:also )?(?:please )?(handle|do|build|add|make|take care of|set up|help with|manage|include|design|write|run|host|maintain|deploy)\s+(.+?)\??$/i.exec(
        t,
      );
    if (req && !/\bsuggest|recommend|whether\b/i.test(t)) {
      const verb = req[1] ?? 'handle';
      const rawObj = (req[2] ?? '').replace(/^the\s+/i, '');
      const obj = /^(?:it|that|this)$/i.test(rawObj)
        ? /^host/i.test(verb)
          ? 'hosting'
          : /^maintain/i.test(verb)
            ? 'maintenance'
            : 'this'
        : rawObj;
      const isResp =
        /hosting|domain|content|copy|photos|maintenance|updates|seo content/i.test(obj) ||
        /^(?:host|maintain|deploy)$/i.test(req[1] ?? '');
      return [
        make(
          'request',
          isResp ? 'responsibilities' : 'features',
          'unclear',
          `${cap(obj)} (client asks if you can ${verb} it)`,
          'The client asked whether you can take this on; confirm it is in scope and in the price.',
          {
            question: `Would you like me to take on ${obj.toLowerCase()} as part of this job? I can include it in the quote as a separate line.`,
          },
        ),
      ];
    }
    if (
      /\b(?:suggest|recommend|whether|should (?:we|i)|which|or|can it|will it|is it|does it|how)\b/i.test(
        t,
      )
    ) {
      return [
        make(
          'question',
          'open_decisions',
          'unclear',
          `Client question: ${clean(t)}`,
          'The client asked this directly; answer it with your recommendation.',
          {
            question: `You asked: "${t.replace(/^(?:and|also)\s+/i, '').replace(/\?*$/, '?')}" Do you already have a preference, or should I recommend an option in my quote?`,
          },
        ),
      ];
    }
    if (HEDGE_RE.test(t)) {
      return [
        make(
          'defer',
          'open_decisions',
          'unclear',
          `Open decision: ${clean(t)}`,
          'The client floated this but has not decided; ask what they want to do.',
          {
            question: `You mentioned "${t.replace(/\?*$/, '')}". Have you decided yet, or would you like my recommendation?`,
          },
        ),
      ];
    }
    if (!NEED_RE.test(t)) return [];
  }

  if (CONTENT_READY_RE.test(t)) {
    return [
      make(
        'responsibility',
        'responsibilities',
        'confirmed',
        `Client side: ${clean(t)}`,
        'The client said this is already done.',
      ),
    ];
  }

  const money = moneyDrafts(piece);
  if (money) {
    if (DEFER_RE.test(t))
      for (const d of money)
        if (d.kind === 'budget') {
          d.status = 'unclear';
          d.reason = 'The client has not settled the budget yet; ask for a figure.';
        }
    return money;
  }

  if (DEFER_RE.test(t)) {
    const term = DEFER_RE.exec(t)?.[0] ?? '';
    return [
      make(
        'defer',
        'open_decisions',
        'unclear',
        clean(t),
        `The client has not decided this yet ("${term}"); ask when and who decides.`,
      ),
    ];
  }

  if (responsibility(t)) {
    const h = hedged(t);
    const approval = APPROVAL_RE.test(t);
    return [
      make(
        approval ? 'approval' : 'responsibility',
        'responsibilities',
        h ? 'unclear' : 'confirmed',
        clean(t),
        h
          ? h.reason
          : approval
            ? 'The client named who approves.'
            : 'The client said who does this.',
        h ? { vagueTerm: h.term } : {},
      ),
    ];
  }

  // A deliverable that carries its own deadline ("need an MVP web app ASAP") becomes two points.
  const timeAt = TIME_EXPR_RE.exec(t);
  const isDeliverable = (s: string): boolean =>
    (NEED_RE.test(s) &&
      DELIV_NOUN_RE.test(s) &&
      !/\bpages?\b(?! (?:website|site))/i.test(
        s.replace(/landing page|ordering page|\d+-page/gi, ''),
      )) ||
    /\brequirements for\b|\bgo with option\b/i.test(s) ||
    (piece.needList === true &&
      DELIV_NOUN_RE.test(s) &&
      !FEATURE_NOUN.test(s.replace(DELIV_NOUN_RE, '')));
  if (
    timeAt &&
    timeAt.index > 0 &&
    isDeliverable(t.slice(0, timeAt.index)) &&
    !DEADLINE_CUE_RE.test(t.slice(0, timeAt.index).replace(/\bweb app\b/i, ''))
  ) {
    const head = sub(piece, 0, timeAt.index);
    const tail = sub(piece, timeAt.index, t.length);
    const headText = t.slice(head.start - piece.start, head.end - piece.start);
    return [
      ...deliverableDrafts(piece, head, headText),
      dateDraft(piece, tail, t.slice(tail.start - piece.start, tail.end - piece.start), now),
    ];
  }
  const explicitDay = new RegExp(
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH})\\b|\\b(?:${MONTH})\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`,
    'i',
  ).test(t);
  if (
    (explicitDay || DEADLINE_CUE_RE.test(t)) &&
    TIME_EXPR_RE.test(t) &&
    !/\bevery (?:day|week|month)\b|\bthe day before\b|\bhours? before\b|\bdue dates\b/i.test(t)
  ) {
    return [dateDraft(piece, span, t, now)];
  }
  if (isDeliverable(t)) return deliverableDrafts(piece, span, t);

  // "Notion meets Linear": a comparison is a look to agree on, not a feature.
  const meets = /\b[A-Z][\w.]*\s+(?:meets|x)\s+[A-Z][\w.]*/.exec(t);
  if (meets && !/\bvibes?\b/i.test(t)) {
    return [
      make(
        'style',
        'constraints',
        'unclear',
        `Look and feel: ${clean(t).replace(/^Think\s+/i, '')}`,
        'A comparison to other products is a mood, not a spec; ask what they like about each.',
        { vagueTerm: meets[0] },
      ),
    ];
  }
  if (
    FEATURE_NOUN.test(t) ||
    FEATURE_ACTION_RE.test(t) ||
    piece.list === 'must' ||
    piece.list === 'scope' ||
    piece.list === 'nice'
  ) {
    if (CONSTRAINT_RE.test(t) && !FEATURE_NOUN.test(t) && !FEATURE_ACTION_RE.test(t))
      return [constraintDraft(piece, span, t)];
    if (piece.list === 'nice') {
      return [
        make(
          'feature',
          'features',
          'unclear',
          `Nice to have: ${clean(t)}`,
          'Marked nice-to-have; ask whether it goes in the first version and its extra cost.',
          { vagueTerm: 'nice to have' },
        ),
      ];
    }
    const h = hedged(t);
    return [
      make(
        'feature',
        'features',
        h ? 'unclear' : 'confirmed',
        clean(t),
        h ? h.reason : 'The client asked for this directly.',
        h ? { vagueTerm: h.term } : {},
      ),
    ];
  }
  if (CONSTRAINT_RE.test(t)) return [constraintDraft(piece, span, t)];

  if (/\b(?:android|ios|iphone|web|mobile)\b/i.test(t) && HEDGE_RE.test(t)) {
    const h = hedged(t);
    return [
      make(
        'defer',
        'open_decisions',
        'unclear',
        clean(t),
        h?.reason ?? 'Platform plan not settled.',
        h ? { vagueTerm: h.term } : {},
      ),
    ];
  }
  const v = hedged(t);
  if (v) {
    const timeish = /\b(?:asap|urgent|soon|rn|ship it fast|sometime)\b/i.test(t);
    return [
      make(
        timeish ? 'date' : 'style',
        timeish ? 'dates' : 'constraints',
        'unclear',
        clean(t),
        v.reason,
        { vagueTerm: v.term },
      ),
    ];
  }
  return [];
}

function constraintDraft(piece: Piece, span: Span, t: string): Draft {
  const h = hedged(t);
  const open = h !== null && HEDGE_RE.test(t);
  return {
    kind: open ? 'defer' : 'constraint',
    category: open ? 'open_decisions' : 'constraints',
    status: h ? 'unclear' : 'confirmed',
    text: clean(t),
    reason: h ? h.reason : 'The client stated this requirement directly.',
    span,
    piece,
    ...(h ? { vagueTerm: h.term } : {}),
  };
}

const STYLE_TAIL_RE =
  /^(.*?\b(?:app|website|site|landing page|page|portal|dashboard|store))\s+(?:that(?:'s| is)?|which(?: is)?)\s+(.+)$/i;

function deliverableDrafts(piece: Piece, span: Span, t: string): Draft[] {
  const choice = /\bgo with (option \w+)\s*\(([^)]*)\)/i.exec(t);
  if (choice) {
    const parts = (choice[2] ?? '').split(/,\s*not\s+/i);
    const out: Draft[] = [
      {
        kind: 'deliverable',
        category: 'deliverables',
        status: 'confirmed',
        text: `${cap((parts[0] ?? '').replace(/^the\s+/i, ''))} (${choice[1]})`,
        reason: 'The client chose this option.',
        span,
        piece,
      },
    ];
    if (parts[1])
      out.push({
        kind: 'exclusion',
        category: 'constraints',
        status: 'confirmed',
        text: `Not included: ${parts[1]}`,
        reason: 'The client turned this option down.',
        span,
        piece,
      });
    return out;
  }
  // "For the yoga studio site we want a class schedule": the site is the deliverable, the rest a feature.
  const forThe =
    /^(for (?:the|our|my) [\w\s-]{1,30}?\b(?:site|website|app|portal|store|shop|page))\s+(?:we|i)\s+(?:want|need|would like)\s+(.+)$/i.exec(
      t,
    );
  if (forThe) {
    const d = sub(
      piece,
      span.start - piece.start + 4,
      span.start - piece.start + (forThe[1] ?? '').length,
    );
    const fStart = t.length - (forThe[2] ?? '').length;
    const f = sub(piece, span.start - piece.start + fStart, span.end - piece.start);
    const dText = piece.text.slice(d.start - piece.start, d.end - piece.start);
    const fText = piece.text.slice(f.start - piece.start, f.end - piece.start);
    return [
      {
        kind: 'deliverable',
        category: 'deliverables',
        status: 'confirmed',
        text: cap(dText.replace(/^(?:the|our|my)\s+/i, '')),
        reason: 'The client named what they want built.',
        span: d,
        piece,
      },
      {
        kind: 'feature',
        category: 'features',
        status: 'confirmed',
        text: clean(fText),
        reason: 'The client asked for this directly.',
        span: f,
        piece,
      },
    ];
  }
  const style = STYLE_TAIL_RE.exec(t);
  if (style && findVagueTerm(style[2] ?? '')) {
    const headEnd = (style[1] ?? '').length;
    const head = sub(piece, span.start - piece.start, span.start - piece.start + headEnd);
    const tail = sub(piece, span.start - piece.start + headEnd, span.end - piece.start);
    const tailText = piece.text.slice(tail.start - piece.start, tail.end - piece.start);
    const v = findVagueTerm(tailText);
    return [
      {
        kind: 'deliverable',
        category: 'deliverables',
        status: 'confirmed',
        text: clean(style[1] ?? ''),
        reason: 'The client named what they want built.',
        span: head,
        piece,
      },
      {
        kind: 'style',
        category: 'constraints',
        status: 'unclear',
        text: `Look and feel: ${tailText.replace(/^(?:that(?:'s| is)?|which(?: is)?)\s+/i, '')}`,
        reason: v?.reason ?? 'The style is described in vague words; ask for examples.',
        span: tail,
        piece,
        ...(v ? { vagueTerm: v.term } : {}),
      },
    ];
  }
  const h = hedged(t);
  return [
    {
      kind: 'deliverable',
      category: 'deliverables',
      status: h ? 'unclear' : 'confirmed',
      text: clean(t.replace(/\brequirements for\s+/i, '')).replace(
        /^(?:Please find|Find) (?:our|the) /i,
        '',
      ),
      reason: h ? h.reason : 'The client named what they want built.',
      span,
      piece,
      ...(h ? { vagueTerm: h.term } : {}),
    },
  ];
}
