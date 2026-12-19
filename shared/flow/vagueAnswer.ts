// Checks a client's answer to one question: is it clear enough to confirm, or does it need a follow-up?

export type QuestionKind =
  'date' | 'money' | 'count' | 'who' | 'examples' | 'yesno' | 'choice' | 'other';

export interface AnswerCheck {
  clear: boolean;
  notDecided: boolean;
  vagueTerms: string[];
  followUp: string | null;
}

const DATE_Q = /\b(when|date|deadline|launch|go live|go-live|ready by|by when|timeline|start)\b/i;
// Only a question that asks for an amount is a money question. "Should members pay monthly fees
// through Paytm?" is about a feature, so bare "pay" or "fees" does not count.
const MONEY_Q =
  /\b(?:budget|how much|the most you can (?:spend|pay)|(?:can|could|would|will) you (?:spend|pay)|what (?:is|would be) the (?:cost|price|amount|rate|fee))\b|₹|\brs\.?\s*\d/i;
const COUNT_Q = /\bhow many\b|\bnumber of\b|\bhow long\b/i;
// "Sites or apps whose style you like" is an examples question, not a "who" question.
const WHO_Q =
  /^who\b|\bwho (?:will|is|should|would|can|handles?|writes?|approves?|provides?|owns?)\b/i;
const EXAMPLES_Q =
  /\b(?:examples?|references?|inspiration|(?:sites?|websites?|apps?|brands?|pages?) (?:that |whose (?:style|look|design) )?you like|similar to|look like)\b/i;
const YESNO_Q = /^(do|does|did|is|are|was|were|should|will|would|can|could|have|has|shall|need)\b/i;

/** What kind of answer the question needs, read from its wording. */
export function questionKind(question: string): QuestionKind {
  const q = question.trim();
  // "Who will update the menu after launch?" asks for a person, whatever words follow.
  if (/^who\b/i.test(q)) return 'who';
  if (COUNT_Q.test(q)) return 'count';
  if (MONEY_Q.test(q)) return 'money';
  if (DATE_Q.test(q)) return 'date';
  if (EXAMPLES_Q.test(q)) return 'examples';
  if (WHO_Q.test(q)) return 'who';
  if (/\bor\b/i.test(q)) return 'choice';
  if (YESNO_Q.test(q)) return 'yesno';
  return 'other';
}

const MONTH =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const HAS_DATE = new RegExp(
  [
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH})\\b`,
    `\\b(?:${MONTH})\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`,
    `\\b(?:end|start|beginning|middle|mid)[- ]?(?:of\\s+)?(?:${MONTH})\\b`,
    `\\b\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?\\b`,
    `\\b\\d{4}-\\d{2}-\\d{2}\\b`,
    `\\bin\\s+\\d+\\s+(?:days?|weeks?|months?)\\b`,
    `\\bwithin\\s+\\d+\\s+(?:days?|weeks?|months?)\\b`,
    `\\b(?:this|next|coming)\\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\\b`,
    `\\bby\\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\\b`,
  ].join('|'),
  'i',
);
const HAS_AMOUNT =
  /(?:₹|rs\.?|inr|rupees?)\s*\d|\d[\d,.]*\s*(?:k\b|lakh|lakhs|lac|crore|rupees?|inr|\/-)|\b\d{4,}\b|\b\d{1,3}(?:,\d{2,3})+\b/i;
const NUMBER_WORDS =
  'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty|hundred';
const HAS_COUNT = new RegExp(`\\b(?:\\d+|${NUMBER_WORDS})\\b`, 'i');

export function hasDate(text: string): boolean {
  return HAS_DATE.test(text);
}

const MONTH_DAYS: [RegExp, number][] = [
  [/^jan/i, 31],
  [/^feb/i, 29],
  [/^mar/i, 31],
  [/^apr/i, 30],
  [/^may/i, 31],
  [/^jun/i, 30],
  [/^jul/i, 31],
  [/^aug/i, 31],
  [/^sep/i, 30],
  [/^oct/i, 31],
  [/^nov/i, 30],
  [/^dec/i, 31],
];
const daysIn = (month: string) => MONTH_DAYS.find(([re]) => re.test(month))?.[1] ?? 0;
const DAY_MONTH = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH})\\b`, 'gi');
const MONTH_DAY = new RegExp(`\\b(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'gi');
const NUMERIC_DATE = /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b|\b\d{4}-(\d{2})-(\d{2})\b/g;

/**
 * A real calendar date: a day and a month that exist ("14 March", "March 14", "15/08/2027").
 * "End of March", "in 6 weeks" or "next Friday" are not one.
 */
export function hasCalendarDate(text: string): boolean {
  for (const m of text.matchAll(DAY_MONTH)) {
    const d = Number(m[1]);
    if (d >= 1 && d <= daysIn(m[2] ?? '')) return true;
  }
  for (const m of text.matchAll(MONTH_DAY)) {
    const d = Number(m[2]);
    if (d >= 1 && d <= daysIn(m[1] ?? '')) return true;
  }
  for (const m of text.matchAll(NUMERIC_DATE)) {
    const d = Number(m[1] ?? m[5]);
    const mo = Number(m[2] ?? m[4]);
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) return true;
  }
  return false;
}

const AMOUNT_RANGE =
  /\d[\d,.]*\s*(?:k|lakhs?|lac)?\s*(?:-|–|to|or)\s*(?:₹|rs\.?\s*)?\d[\d,.]*\s*(?:k|lakhs?|lac)?\b|\bbetween\b[^.]*\d[^.]*\band\b[^.]*\d/i;

/** "40-50k", "₹40,000 to ₹50,000", "between 1 and 2 lakh": a range, not one amount. */
export function hasAmountRange(text: string): boolean {
  return AMOUNT_RANGE.test(text);
}

const COUNT_RANGE = /\b(\d+)\s*(?:-|–|to|or)\s*(\d+)\b/;
const OPEN_COUNT =
  /\b(?:at least|atleast|minimum|min\.?|up ?to|upto|max(?:imum)?|more than|less than|over|under)\s+\d+|\b\d+\s*\+|\b\d+\s+or (?:more|less|so)\b/i;

/** A count given as a reversed range ("6 to 5") or an open one ("5+", "at least 5"). */
export function countRangeProblem(text: string): string | null {
  const range = COUNT_RANGE.exec(text);
  if (range && Number(range[1]) > Number(range[2])) return range[0];
  const open = OPEN_COUNT.exec(text);
  return open ? open[0] : null;
}
export function hasAmount(text: string): boolean {
  return HAS_AMOUNT.test(text);
}
export function hasCount(text: string): boolean {
  return HAS_COUNT.test(text);
}

const NOT_DECIDED =
  /^(?:(?:it'?s |we'?re |i'?m |we are |i am )?not (?:decided|sure)(?: yet)?|undecided|haven'?t decided(?: yet)?|have not decided(?: yet)?|don'?t know yet|tbd|to be decided|yet to decide)[.!]?$/i;

/** True when the whole answer just says the client has not decided. */
export function isNotDecided(text: string): boolean {
  return NOT_DECIDED.test(text.trim());
}

type VagueGroup = 'urgency' | 'approx' | 'hedge' | 'delegate' | 'filler' | 'pointer';

// Each entry is a phrase that leaves the answer open. Urgency words only count when no date is given.
const VAGUE: { group: VagueGroup; re: RegExp }[] = [
  {
    group: 'urgency',
    re: /\b(asap|as soon as possible|soon|quickly|fast|urgent(?:ly)?|right away|at the earliest)\b/i,
  },
  {
    group: 'urgency',
    re: /\b(sometime|someday|eventually|later|next month|next year|in a while|a few (?:days|weeks|months))\b/i,
  },
  {
    group: 'approx',
    re: /\b(around|roughly|approx(?:imately)?|about|more or less|give or take|or so|ballpark|-ish)\b/i,
  },
  {
    group: 'approx',
    re: /\b(flexible|negotiable|negotiate|negotiation|can be negotiated|depends|depending|it varies|reasonable|affordable|cheap|not too (?:expensive|costly|much))\b/i,
  },
  // "like 6", "like ₹40k": a guess, not a figure.
  { group: 'approx', re: /\blike\s+(?=₹|rs\b|\d)/i },
  {
    // Points somewhere else instead of answering here.
    group: 'pointer',
    re: /\b((?:check|see|look at|refer to|visit|find (?:it|them)?)\s+(?:it\s+)?(?:on|in|at)?\s*(?:my|our)\s+(?:profile|website|site|page|instagram|insta|facebook|whatsapp|email|mail|account|bio|old site|previous (?:site|work|message|messages))|(?:on|in) my (?:profile|bio)|like before|same as (?:before|last time|the old one|my old|our old)|same as\b|as (?:discussed|i (?:said|told you|mentioned)|told before|mentioned (?:before|earlier))|already (?:told|said|shared|sent)|you (?:already )?know|(?:that|this|the same|my|our)\s+(?:\w+\s+)?(?:type|kind|sort) ?(?:of)?(?: one| thing)?$|that type|that kind|like that|something like that|(?:the |our )?(?:usual|normal|regular|same|existing|current) (?:tools?|apps?|software|systems?|stuff|things|ones|setup)\b|the (?:tools?|apps?|software) (?:we|i) (?:use|have|already use))/i,
  },
  {
    group: 'hedge',
    re: /\b(maybe|perhaps|probably|possibly|might|not sure|unsure|let'?s see|we'?ll see|will see|will decide|will let you know|let you know|idk|don'?t know|no idea|if possible|hopefully|kind of|sort of|tbd)\b/i,
  },
  {
    group: 'delegate',
    re: /\b(whatever you think|whatever works|whatever|up to you|you decide|your call|your choice|you choose|anything (?:is )?(?:fine|ok|okay)|any(?:thing)? works|as you (?:like|wish|see fit)|you know best|dealer'?s choice)\b/i,
  },
  { group: 'filler', re: /\b(some|a few|several|etc|and so on|as needed|as required)\b/i },
  // "Someone from our team will handle it" names no one.
  { group: 'delegate', re: /\b(someone|somebody|anyone|anybody|one of us|whoever is free)\b/i },
];

function negated(text: string, index: number): boolean {
  return /\b(?:not|isn'?t|no|never)\s+$/i.test(text.slice(Math.max(0, index - 8), index));
}

/** Phrases in the answer that leave it open, in the order found. */
export function findVagueTerms(
  text: string,
  kind: QuestionKind,
): { term: string; group: VagueGroup }[] {
  const dated = hasDate(text);
  const found: { term: string; group: VagueGroup; at: number }[] = [];
  for (const { group, re } of VAGUE) {
    const global = new RegExp(re.source, 'gi');
    for (const m of text.matchAll(global)) {
      const at = m.index ?? 0;
      if (negated(text, at)) continue;
      // "ASAP, latest 10 March" gives a date: the urgency is fine.
      if (group === 'urgency' && dated) continue;
      // "about the menu" is not an approximation; only count "about" next to a number.
      if (m[0].toLowerCase() === 'about' && !/^about\s+(?:₹|rs|\d)/i.test(text.slice(at))) continue;
      // "some" in a yes/no or choice answer ("yes, some photos") does not leave the answer open.
      if (group === 'filler' && (kind === 'yesno' || kind === 'choice')) continue;
      if (!found.some((f) => f.term.toLowerCase() === m[0].toLowerCase()))
        found.push({ term: m[0], group, at });
    }
  }
  return found.sort((a, b) => a.at - b.at).map(({ term, group }) => ({ term, group }));
}

const YES_NO = /^(yes|yeah|yep|yup|no|nope|haan|nahi|sure|correct|right)\b/i;
// "I don't have hosting", "we already have a logo": a yes or no in other words.
const YES_NO_SIGNAL =
  /\b(?:don'?t|do not|doesn'?t|didn'?t|not|no|never|already|have|has|need|want|will|won'?t)\b/i;

// Words that carry no answer on their own (pronouns, helpers, fillers, chat shorthand).
const STOP = new Set(
  (
    'i u you we me us my our your it its this that these those he she they them a an the to of ' +
    'for and or but if so as at by on in with from is are am was were be been being do does did ' +
    "dont don't doesnt doesn't have has had get got give given set up also just like will would can " +
    'could should shall may might must want wish need please thanks thank ok okay fine sure good ' +
    'nice yes no yeah yep nope there here then than what which who whom whose how when where why ' +
    'all any some one thing things something anything nothing everything same type kind sort ' +
    "whenever really very much more most only too im i'm we're it's its"
  ).split(' '),
);

const wordsOf = (text: string) => text.toLowerCase().match(/[a-z']+/g) ?? [];
const meaningful = (text: string) => wordsOf(text).filter((w) => w.length > 1 && !STOP.has(w));

/** A name: a capitalised word that is not "I" and not a plain word at the start of the answer. */
function hasName(text: string): boolean {
  const tokens = text.match(/[A-Za-z][A-Za-z'&.-]*/g) ?? [];
  return tokens.some(
    (t, i) =>
      /^[A-Z]/.test(t) &&
      t !== 'I' &&
      !STOP.has(t.toLowerCase()) &&
      (i > 0 || t.length > 2) &&
      !/^(?:I'?m|I'?ll|I'?d|I'?ve)$/.test(t),
  );
}

const PERSON =
  /\b(?:i|me|myself|we|us|you|yourself|our (?:team|staff|manager|designer|developer|writer|partner|owner|founder|accountant|office)|my (?:sister|brother|wife|husband|son|daughter|father|mother|dad|mom|mum|friend|partner|team|staff|manager|assistant|cousin|colleague|accountant|designer|developer|writer|vendor|printer|photographer)|designer|developer|writer|copywriter|owner|manager|founder|co-?founder|partner|vendor|agency|staff|team|accountant|photographer|printer|freelancer|ceo|admin|assistant|marketing|chef)\b/i;

const LINK =
  /\bhttps?:\/\/\S+|\bwww\.\S+|\b[a-z0-9-]+\.(?:com|in|org|co|io|net|app|shop|store|cafe)\b/i;
const NAMED_SITE =
  /\b([a-z][a-z0-9&'-]{2,})(?:'s)?\s+(?:website|site|app|page|instagram|store|menu)\b/gi;

function hasNamedExample(text: string): boolean {
  if (LINK.test(text) || hasName(text)) return true;
  for (const m of text.matchAll(NAMED_SITE))
    if (
      !STOP.has((m[1] ?? '').toLowerCase()) &&
      !/^(?:cafe|shop|business|old|new|own)$/i.test(m[1] ?? '')
    )
      return true;
  return false;
}

/** For "A or B?" questions: the answer names one of the options. */
function picksOption(question: string, text: string): boolean {
  const options = meaningful(question.replace(/^.*?\b(?:use|be|choose|prefer|want|like)\b/i, ''));
  const said = new Set(meaningful(text));
  return options.some((o) => said.has(o));
}

const TWO_PART = /,?\s+and (?:which|what|who|whether|do|does|should|will|is|are|how)\b/i;

const quoteOf = (text: string) => (text.length > 80 ? `${text.slice(0, 77).trimEnd()}…` : text);

function followUpFor(
  kind: QuestionKind,
  said: string,
  group: VagueGroup | 'range' | 'pointer' | null,
): string {
  const you = `You said "${said}". `;
  if (group === 'delegate' && kind === 'who')
    return `${you}Who exactly will do this? A name or a role helps (for example "my sister Anjali" or "you").`;
  if (group === 'delegate')
    return `${you}Please name the option you want, so the brief records your own decision.`;
  if (group === 'pointer')
    return `${you}Please write the detail here, so it goes into the brief in your own words.`;
  switch (kind) {
    case 'date':
      return `${you}What exact date should this be ready by (for example 14 March)?`;
    case 'money':
      return group === 'approx' || group === 'range'
        ? `${you}What is the one exact budget, or the most you can pay, in ₹ (for example ₹40,000)?`
        : `${you}What is the budget as an amount in ₹ (for example ₹40,000)?`;
    case 'count':
      return `${you}How many exactly? One number helps (for example 5 pages).`;
    case 'who':
      return `${you}Who exactly will do this? A name or a role helps (for example "my sister Anjali" or "you").`;
    case 'examples':
      return `${you}Could you name one or two sites or brands you like, or paste a link?`;
    case 'yesno':
      return `${you}Could you answer yes or no, so we can confirm it?`;
    default:
      return `${you}Could you add the exact detail, so we can write it into the brief?`;
  }
}

const vague = (
  kind: QuestionKind,
  said: string,
  group: Parameters<typeof followUpFor>[2],
  terms: string[],
): AnswerCheck => ({
  clear: false,
  notDecided: false,
  vagueTerms: terms,
  followUp: followUpFor(kind, said, group),
});

/** Decides whether an answer is clear, and writes the follow-up question when it is not. */
export function checkAnswer(question: string, answer: string): AnswerCheck {
  const text = answer.trim();
  if (isNotDecided(text)) return { clear: false, notDecided: true, vagueTerms: [], followUp: null };

  const kind = questionKind(question);
  const offered = (term: string) =>
    new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(question);
  const found = findVagueTerms(text, kind).filter((v) => !offered(v.term));
  const terms = found.map((v) => v.term);
  const first = found[0];
  if (first) return vague(kind, first.term, first.group, terms);

  // The answer must give what the question asks for.
  if (kind === 'date' && !hasCalendarDate(text)) return vague(kind, quoteOf(text), null, terms);
  if (kind === 'money') {
    const range = AMOUNT_RANGE.exec(text);
    if (range) return vague(kind, range[0].trim(), 'range', [range[0].trim()]);
    if (!hasAmount(text)) return vague(kind, quoteOf(text), null, terms);
  }
  if (kind === 'count') {
    const problem = countRangeProblem(text);
    if (problem) return vague(kind, problem, 'range', [problem]);
    if (!hasCount(text)) return vague(kind, quoteOf(text), null, terms);
  }
  if (kind === 'who' && !PERSON.test(text) && !hasName(text))
    return vague(kind, quoteOf(text), null, terms);
  if (
    kind === 'examples' &&
    (!hasNamedExample(text) || ((hasAmount(text) || hasDate(text)) && !LINK.test(text)))
  )
    return vague(kind, quoteOf(text), null, terms);
  // Two-part question ("how many pages, and which features…"): a one-word reply answers only one part.
  if (TWO_PART.test(question) && meaningful(text).length < 2 && !/,|\band\b/i.test(text))
    return {
      clear: false,
      notDecided: false,
      vagueTerms: [],
      followUp: `You said "${quoteOf(text)}". This question has two parts. Could you answer both, for example "5 pages; login and payments in the first version"?`,
    };

  const words = meaningful(text);
  const factual = /\d/.test(text) || hasCount(text) || hasName(text);
  const yesNoStart = YES_NO.test(text);
  if (kind !== 'yesno' && yesNoStart && wordsOf(text).length <= 2)
    return vague(kind, quoteOf(text), null, terms);

  // What answers a short reply on its own, per kind.
  const settledShort =
    (kind === 'yesno' && (yesNoStart || (YES_NO_SIGNAL.test(text) && words.length >= 1))) ||
    (kind === 'choice' && picksOption(question, text)) ||
    (kind === 'who' && PERSON.test(text)) ||
    kind === 'date' ||
    kind === 'money' ||
    kind === 'count' ||
    kind === 'examples';
  if (words.length < 3 && !factual && !settledShort) return vague(kind, quoteOf(text), null, terms);

  // Only repeats the question back.
  const asked = new Set(meaningful(question));
  const repeats = words.length > 0 && words.every((w) => asked.has(w)) && !factual && !yesNoStart;
  if (repeats && !(kind === 'choice' && picksOption(question, text)) && kind !== 'yesno')
    return vague(kind, quoteOf(text), null, terms);
  if (kind === 'yesno' && !yesNoStart && words.length === 0)
    return vague(kind, quoteOf(text), null, terms);

  return { clear: true, notDecided: false, vagueTerms: [], followUp: null };
}
