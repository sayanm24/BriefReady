// Checks a client's answer to one question: is it clear enough to confirm, or does it need a follow-up?

export type QuestionKind = 'date' | 'money' | 'count' | 'yesno' | 'choice' | 'other';

export interface AnswerCheck {
  clear: boolean;
  notDecided: boolean;
  vagueTerms: string[];
  followUp: string | null;
}

const DATE_Q = /\b(when|date|deadline|launch|go live|go-live|ready by|by when|timeline|start)\b/i;
const MONEY_Q =
  /\b(budget|cost|price|pay|payment amount|amount|rate|fee|fees|spend|₹|rs\.?|rupees?)\b/i;
const COUNT_Q = /\bhow many\b|\bnumber of\b/i;
const YESNO_Q = /^(do|does|did|is|are|was|were|should|will|would|can|could|have|has|shall|need)\b/i;

/** What kind of answer the question needs, read from its wording. */
export function questionKind(question: string): QuestionKind {
  const q = question.trim();
  if (COUNT_Q.test(q)) return 'count';
  if (MONEY_Q.test(q)) return 'money';
  if (DATE_Q.test(q)) return 'date';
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

type VagueGroup = 'urgency' | 'approx' | 'hedge' | 'delegate' | 'filler';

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
    re: /\b(flexible|negotiable|depends|depending|it varies|reasonable|affordable|cheap|not too (?:expensive|costly|much))\b/i,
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

function followUpFor(kind: QuestionKind, term: string | null, group: VagueGroup | null): string {
  const said = term ? `You said "${term}". ` : '';
  if (group === 'delegate')
    return `${said}Please name the option you want, so the brief records your own decision.`;
  switch (kind) {
    case 'date':
      return `${said}What exact date should this be ready by (for example 14 March)?`;
    case 'money':
      return group === 'approx' && term
        ? `${said}What is the exact budget, or the most you can pay, in ₹ (for example ₹40,000)?`
        : `${said}What is the budget as an amount in ₹ (for example ₹40,000)?`;
    case 'count':
      return `${said}How many exactly? A number helps (for example 5 pages).`;
    case 'yesno':
      return `${said}Could you answer yes or no, so we can confirm it?`;
    default:
      return `${said}Could you pick one clear option, so we can write it into the brief?`;
  }
}

/** Decides whether an answer is clear, and writes the follow-up question when it is not. */
export function checkAnswer(question: string, answer: string): AnswerCheck {
  const text = answer.trim();
  if (isNotDecided(text)) return { clear: false, notDecided: true, vagueTerms: [], followUp: null };

  const kind = questionKind(question);
  const vague = findVagueTerms(text, kind);
  const first = vague[0] ?? null;
  const vagueTerms = vague.map((v) => v.term);

  const missingFact =
    (kind === 'date' && !hasDate(text)) ||
    (kind === 'money' && !hasAmount(text)) ||
    (kind === 'count' && !hasCount(text));
  const words = text.split(/\s+/).filter(Boolean);
  const tooShort =
    kind !== 'yesno' && kind !== 'choice' && words.length < 2 && !hasDate(text) && !hasAmount(text);
  const bareYesNo = kind !== 'yesno' && YES_NO.test(text) && words.length <= 2;

  if (vague.length === 0 && !missingFact && !tooShort && !bareYesNo)
    return { clear: true, notDecided: false, vagueTerms: [], followUp: null };

  return {
    clear: false,
    notDecided: false,
    vagueTerms,
    followUp: followUpFor(kind, first?.term ?? null, first?.group ?? null),
  };
}
