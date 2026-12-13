// Turns an unclear point into a plain question for the client, based on what kind of vagueness it has.
import type { CategoryId } from '../categories';

export interface Unclear {
  text: string;
  category: CategoryId;
  vagueTerm?: string;
  quote?: string;
}

const TIME =
  /^(asap|as soon as possible|urgent|soon|rn|right away|sometime|ship it fast|tops|next year|q[1-4])/i;
const MONEY =
  /^(around|roughly|approximately|ballpark|cheap|cheaper|affordable|budget-friendly|low[- ]cost|reasonable|give or take|or so|tight|depends|flexible)/i;
const LOOK =
  /^(modern|premium|clean|minimal|minimalist|sleek|pop|pops|vibes?|aesthetics?|elegant|beautiful|attractive|stylish|trendy|eye-catching|professional|polished|slick|unique|nice|fire|lit|dope|drip|slay|slaps|lowkey slaps|low-key slaps|earthy|retro|warm|glow[- ]?up|insta-worthy|instagrammable|wow factor|something like|like|next level|world-class|top-notch|state of the art|cutting-edge|next-gen|high[- ]quality)/i;
const QUALITY =
  /^(fast|quick|snappy|secure|super secure|scalable|robust|seamless|intuitive|user-friendly|easy to use|future-proof|lightweight|smart|ai-native|ai-powered|engaging|seo friendly)/i;
const HEDGE =
  /^(maybe|might|perhaps|possibly|probably|not sure|if possible|if we can|hopefully|preferably|ideally|tentative|tentatively|kinda|sorta|idk|nice to have|only if|if cheap|subject to|is a maybe|are a maybe)/i;
const COUNT = /^(some|a few|several|etc|ish)/i;

const short = (s: string, n = 60): string => {
  const t = s
    .replace(/^(?:Look and feel|Nice to have|Client question|Rate): /i, '')
    .replace(/[.?!]+$/, '');
  return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t;
};

export function clarifyQuestion(item: Unclear): string {
  const term = (item.vagueTerm ?? '').trim();
  const what = short(item.text);
  if (item.category === 'dates' || TIME.test(term)) {
    return `What exact date does this need to be ready by? You wrote "${short(item.quote ?? item.text, 50)}".`;
  }
  if (
    item.category === 'constraints' &&
    (MONEY.test(term) || /budget|\d/.test(item.text)) &&
    !LOOK.test(term)
  ) {
    return 'What is the most you can spend on this project, as one figure?';
  }
  if (LOOK.test(term) || /^Look and feel/i.test(item.text)) {
    return `For the look ("${what}"), can you share 2 or 3 sites or apps whose style you like, and what you like about them?`;
  }
  if (QUALITY.test(term)) {
    return `When you say "${term}", how should I measure it: for example load time on a phone, number of users at once, or a security standard?`;
  }
  if (HEDGE.test(term)) {
    return `Is "${what}" a must-have for the first version, or a later extra?`;
  }
  if (COUNT.test(term)) {
    return `For "${what}", how many exactly, or which ones?`;
  }
  return `Could you describe "${what}" in plain words: what should it do or look like?`;
}
