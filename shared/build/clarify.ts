// Turns an unclear point into a plain question for the client, based on what kind of vagueness it has.
import type { CategoryId } from '../categories';

export interface Unclear {
  text: string;
  category: CategoryId;
  vagueTerm?: string;
  quote?: string;
  // The client's whole sentence around the quote, for details the quote leaves out.
  context?: string;
  // A logo or brand job: references are logos and brands, not sites or apps.
  branding?: boolean;
  // Who signs off on the budget, when the client named someone.
  approver?: string;
}

export type ClarifyKind = 'date' | 'money' | 'look' | 'quality' | 'hedge' | 'count' | 'other';

const TIME =
  /^(asap|as soon as possible|urgent|soon|rn|right away|sometime|ship it fast|tops|next year|q[1-4]|about|around|roughly|thinking|whatever is realistic|flexible)\b/i;
const MONEY =
  /^(around|roughly|approximately|ballpark|cheap|cheaper|affordable|budget-friendly|low[- ]cost|reasonable|give or take|or so|tight|depends|flexible|haven'?t decided|not decided|undecided|tbd)\b/i;
const HEDGE =
  /^(maybe|might|perhaps|possibly|probably|not sure|if possible|if we can|hopefully|preferably|ideally|tentative|tentatively|kinda|sorta|idk|nice to have|only if|if cheap|subject to|is a maybe|are a maybe)\b/i;
const LOOK =
  /^(modern|premium|clean|minimal|minimalist|sleek|pop|pops|vibes?|aesthetics?|elegant|beautiful|attractive|stylish|trendy|eye-catching|professional|polished|slick|unique|fire|lit|dope|drip|slay|slaps|lowkey slaps|low-key slaps|earthy|retro|warm|glow[- ]?up|insta-worthy|instagrammable|wow factor|something like|like|next level|world-class|top-notch|state of the art|cutting-edge|next-gen|high[- ]quality|meets)\b/i;
const QUALITY =
  /^(fast|quick|snappy|super snappy|secure|super secure|scalable|robust|seamless|intuitive|user-friendly|easy to use|future-proof|lightweight|smart|ai-native|ai-powered|engaging|seo friendly|go viral)\b/i;
const COUNT = /^(some|a few|several|etc|ish)\b/i;

// A question per quality word, matching what the word is really about.
const QUALITY_QUESTIONS: [RegExp, string][] = [
  [
    /future-proof|scalable/i,
    'What do you expect to add later (for example more pages, a shop or more languages), so I can plan the build for it now?',
  ],
  [
    /ai-native|ai-powered|smart/i,
    'What should the AI actually do for a visitor (for example answer questions or write a summary)?',
  ],
  [
    /lightweight/i,
    'What does lightweight mean for you: a page-load target, or features that must stay out?',
  ],
  [
    /fast|quick|snappy/i,
    'Is there a speed target, for example the page loading in under 2 seconds on a phone?',
  ],
  [
    /secure/i,
    'Which security needs apply: a standard you must meet, or specific data that must be protected?',
  ],
  [/seo/i, 'Which searches should people be able to find you with?'],
  [/viral/i, 'How will you measure a good launch (for example sign-ups on the first day)?'],
  [
    /intuitive|user-friendly|easy to use|seamless|engaging/i,
    'Who are the main users, and what should they be able to do without help?',
  ],
];

const short = (s: string, n = 90): string => {
  const t = s
    .replace(/^(?:Look and feel|Nice to have|Client question|Rate|Open decision|Goal): /i, '')
    .replace(/[.?!]+$/, '');
  return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t;
};
const lowerFirst = (s: string): string =>
  /^[A-Z][a-z]/.test(s) && !/^(?:I|SSO|API)\b/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s;

export function clarifyKind(item: Unclear): ClarifyKind {
  const term = (item.vagueTerm ?? '').trim();
  if (item.category === 'dates') return 'date';
  if (HEDGE.test(term)) return 'hedge';
  if (
    item.category === 'constraints' &&
    (MONEY.test(term) || /budget|\d/i.test(item.text)) &&
    !LOOK.test(term) &&
    !QUALITY.test(term)
  )
    return 'money';
  if (TIME.test(term) && /\b(?:date|launch|live|deadline|week|month|urgent|asap)/i.test(item.text))
    return 'date';
  if (LOOK.test(term) || /\b(?:meets|vibes?)\b/i.test(term) || /^Look and feel/i.test(item.text))
    return 'look';
  if (QUALITY.test(term)) return 'quality';
  if (COUNT.test(term) || /\baround \d|\babout \d/i.test(item.text)) return 'count';
  return 'other';
}

// The budget question names what is missing: the currency, one ceiling figure, who confirms it.
export function moneyQuestion(context: string, approver?: string): string {
  const amount = /\d[\d.,]*(?:\s*(?:-|to)\s*\d[\d.,]*)?\s*(?:k|l|lakhs?)?\b/i.exec(context);
  const currency =
    /[$₹£€]|\b(?:usd|inr|gbp|eur|rs\.?|dollars?|rupees?|pounds?|euros?|lakhs?|bucks)\b/i.test(
      context,
    );
  const sign = approver ? `, and does ${approver} need to approve it` : '';
  let q: string;
  if (/\bbit higher|\bmore is (?:fine|ok)|can stretch|\bflexible\b/i.test(context))
    q = `You wrote "${short(/[^.!?]*(?:bit higher|more is (?:fine|ok)|can stretch|flexible)[^.!?]*/i.exec(context)?.[0]?.trim() ?? 'can stretch', 50)}". What is the highest figure that works${sign}?`;
  else if (amount && !currency)
    q = `Which currency is the ${amount[0].trim()} in, and what is the most you can spend, as one figure${sign}?`;
  else q = `What is the most you can spend on this project, as one figure${sign}?`;
  const confirmer =
    /\bconfirm (?:it |this )?with (?:his|her|their|my|our) ([\w-]+(?: [\w-]+)?)/i.exec(context);
  if (confirmer?.[1]) q += ` When will your ${confirmer[1]} confirm it?`;
  return q;
}

export function clarifyQuestion(item: Unclear): string {
  return clarify(item).question;
}

export function clarify(item: Unclear): { kind: ClarifyKind; question: string } {
  const term = (item.vagueTerm ?? '').trim();
  const what = short(item.text);
  const kind = clarifyKind(item);
  const refs = item.branding ? 'logos, cafés or brands' : 'sites or apps';
  switch (kind) {
    case 'date':
      if (/^asap$|^urgent|^soon/i.test(term) || /^(?:asap|urgent)/i.test(item.text))
        return {
          kind,
          question: `What exact date does this need to be ready by? You wrote "${short(item.quote ?? item.text, 40)}".`,
        };
      if (/flexible|haven'?t decided/i.test(`${term} ${item.text}`))
        return { kind, question: 'Roughly when would you like to launch?' };
      return {
        kind,
        question: `Which exact date should I plan for? You wrote "${short(item.quote ?? item.text)}".`,
      };
    case 'money':
      if (/haven'?t decided|not decided|undecided|tbd/i.test(`${term} ${item.text}`))
        return { kind, question: 'What budget range are you considering?' };
      return {
        kind,
        question: moneyQuestion(item.context ?? item.quote ?? item.text, item.approver),
      };
    case 'hedge':
      // "probably Android and iPhone" is about platforms, not about leaving the app for later.
      if (/\b(?:android|iphone|ios|web|desktop)\b/i.test(item.text))
        return {
          kind,
          question: 'Which platforms do you need at launch: Android, iPhone, or both?',
        };
      // "maybe through Paytm or something": the client is unsure which provider, not whether.
      if (
        /\b(?:through|via|using|with)\s+\w+(?:\s+or something)?/i.test(item.text) &&
        /\b(?:pay|payments?|fees|paytm|razorpay|phonepe|upi|stripe)\b/i.test(item.text)
      )
        return {
          kind,
          question:
            'Which payment provider should members pay through: Paytm, Razorpay, UPI, or another?',
        };
      if (/nice to have|if cheap/i.test(`${term} ${item.text}`))
        return {
          kind,
          question: /,|\band\b/.test(what)
            ? `Should these nice-to-haves be in the first version, or priced separately as extras: ${lowerFirst(what)}?`
            : `Should ${lowerFirst(what)} be in the first version, or priced separately as an extra?`,
        };
      {
        const core = what
          .replace(/^(?:maybe|perhaps|possibly|probably)\s+(?:also\s+)?(?:add\s+)?/i, '')
          .replace(/\s+later$/i, '');
        const quoted = core === what ? `"${what}"` : core;
        return {
          kind,
          question: `Should ${quoted} be in the first version, or added later as an extra?`,
        };
      }
    case 'look':
      if (/^(?:something like|like)$/i.test(term) && /\blike\s+[a-z]+/i.test(item.text))
        return {
          kind,
          question: `When you say "${what}", which part do you mean: the look, the features or the price? If it is the look, 2 or 3 ${refs} you like would help.`,
        };
      return {
        kind,
        question: `For the look ("${what}"), can you share 2 or 3 ${refs} whose style you like, and what you like about them?`,
      };
    case 'quality': {
      const hit = QUALITY_QUESTIONS.find(([re]) => re.test(term));
      return {
        kind,
        question:
          hit?.[1] ??
          `When you say "${term}", what would make it right for you? A concrete example helps.`,
      };
    }
    case 'count':
      {
        const n = /\b(?:around|about|roughly) (\d+)\s+([a-z]+)/i.exec(item.text);
        if (n) {
          const filter = /\bfilters? by ([a-z]+(?: [a-z]+)?)/i.exec(item.text);
          const extra = filter?.[1] ? `, and which ${filter[1]}s should the filter have` : '';
          return { kind, question: `Is ${n[1]} the final number of ${n[2]}${extra}?` };
        }
      }
      if (
        /\b(?:some kind of|some sort of)\b/i.test(item.text) ||
        /\b(?:section|page|feature|area|module)\b/i.test(item.text)
      )
        return {
          kind,
          question: `What should "${what}" include? A short example would help (for example "weekly meal plans per member").`,
        };
      return { kind, question: `For "${what}", how many exactly, or which ones?` };
    default:
      return {
        kind,
        question: `What exactly do you need for "${what}"? A short example would help.`,
      };
  }
}
