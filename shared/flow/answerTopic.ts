// The topic of a question, as a short label for the final brief: "Languages: English and Marathi",
// "Hosting and domain: To be confirmed". The label is the only text the brief adds to a client's
// answer, so it never holds a number, date or amount.
import { questionKind } from './vagueAnswer';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Most specific first: a question about "who gives final approval" is about approval, not "who".
const TOPICS: [RegExp, string][] = [
  [/\blanguages?\b|\bhindi\b|\bmarathi\b|\btamil\b|\bbengali\b|\btranslat/i, 'Languages'],
  [/\bnotif|\bwhatsapp\b|\bsms\b|\breminders?\b|\balerts?\b/i, 'Notifications'],
  [/\bmaintenance\b|\bmaintain\b|\bafter launch\b.*\b(?:support|fix)|\bsupport\b/i, 'Maintenance'],
  [/\bfinal (?:approval|say)\b|\bapprov|\bsigns? off\b|\bdecision maker\b/i, 'Final approval'],
  [/\bhost(?:s|ed|ing)?\b|\bdomain\b/i, 'Hosting and domain'],
  [
    /\bexamples? of\b|\bfor reference\b|\breference (?:sites?|apps?)\b|\b(?:sites?|websites?|apps?) you like\b|\binspiration\b/i,
    'References',
  ],
  [/\bpay(?:ment|ments)?\b|\bupi\b|\brazorpay\b|\bstripe\b/i, 'Payments'],
  [/\blog ?in\b|\bsign[- ]?up\b|\baccounts?\b/i, 'Logins'],
  [/\b(?:add|update|edit|manage)\b.*\b(?:products?|prices?|content|menu)\b/i, 'Content updates'],
  [/\badmin\b/i, 'Admin panel'],
  [/\bphotos?\b|\btext\b|\bcopy\b|\bcontent\b/i, 'Content'],
  [/\bcolou?rs?\b|\blogo\b|\bfonts?\b|\bstyle\b|\blook\b|\bdesign\b|\bbranding\b/i, 'Design'],
  [/\bpages?\b|\bsections?\b|\bscreens?\b/i, 'Pages'],
  [/\bintegrat|\bconnect\b|\bsync\b/i, 'Integrations'],
  [/\brevisions?\b|\brounds? of changes\b/i, 'Revisions'],
  [/\bmigrat|\bmove (?:the |our )?(?:old|existing)\b/i, 'Migration'],
  [/\banalytics\b|\btracking\b/i, 'Analytics'],
  [/\bandroid\b|\biphone\b|\bios\b|\bmobile app\b/i, 'Platforms'],
  [/\bplatforms?\b|\bshopify\b|\bwordpress\b|\bwix\b/i, 'Platform'],
];

/** "How many pages" → "Number of pages"; products get the shorter "Product count". */
function countTopic(question: string): string | null {
  const m =
    /\bhow many\s+([a-z]+(?:\s+[a-z]+)?)/i.exec(question) ??
    /\bnumber of\s+([a-z]+)/i.exec(question);
  const noun = m?.[1]
    ?.replace(/\s+(?:do|does|did|will|would|should|are|is|can|at|in|for|on|or|and)\b.*$/i, '')
    .toLowerCase();
  if (!noun) return null;
  if (/^products?$/.test(noun)) return 'Product count';
  return `Number of ${noun}`;
}

function dateTopic(question: string): string {
  if (/\blaunch|\bgo live|\bgoes live|\blive\b|\brelease/i.test(question)) return 'Launch date';
  if (/\bdeadline\b|\bready\b|\bdeliver/i.test(question)) return 'Deadline';
  return 'Date';
}

/** The topic label for a question; `fallback` (a point's category label) when none fits. */
export function questionTopic(asked: string, fallback = 'Answer'): string {
  // Words quoted from the request ("What exactly do you need for “…”?") are not the topic.
  const question = asked.replace(/"[^"]*"|“[^”]*”/g, ' ');
  const kind = questionKind(question);
  if (kind === 'count') return countTopic(question) ?? 'Quantity';
  if (kind === 'money') return 'Budget';
  if (kind === 'date') return dateTopic(question);
  const hit = TOPICS.find(([re]) => re.test(question));
  if (hit) return hit[1];
  if (/\bproducts?\b/i.test(question) && /\bnumber|\bhow many|\bfinal\b/i.test(question))
    return 'Product count';
  return cap(fallback.replace(/\s+not stated$/i, ''));
}

/** "Languages: English and Marathi" — the label, then the client's words without a closing stop. */
export function topicLine(topic: string, value: string): string {
  return `${topic}: ${value.trim().replace(/[.!]+$/, '')}`;
}
