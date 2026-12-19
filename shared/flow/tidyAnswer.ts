// Client-facing wording: a short tidy line for a clear answer, and "why we ask" in plain words.
// The tidy line uses only the words and numbers in the client's answer; the trust check
// (unsupportedFacts) refuses any line that adds a number, date or amount the answer does not hold.
import { unsupportedFacts } from '../trust/factTokens';
import { hasCalendarDate, questionKind } from './vagueAnswer';

const MONTH =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DATE_IN_TEXT = new RegExp(
  [
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH})\\b(?:,?\\s+\\d{4})?`,
    `\\b(?:${MONTH})\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?`,
    `\\b\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}\\b`,
    `\\b\\d{4}-\\d{2}-\\d{2}\\b`,
  ].join('|'),
  'i',
);
const AMOUNT_IN_TEXT =
  /(?:₹|rs\.?|inr)\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|lacs?|crores?)?|(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|lacs?|crores?)\b|(\d[\d,]*(?:\.\d+)?)\s*(?:rupees?|inr|\/-)|\b(\d{1,3}(?:,\d{2,3})+|\d{4,})\b/i;
const COUNT_IN_TEXT =
  /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\b/i;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function rupees(answer: string): string | null {
  const m = AMOUNT_IN_TEXT.exec(answer);
  if (!m) return null;
  const raw = m[1] ?? m[3] ?? m[5] ?? m[6] ?? '';
  const unit = (m[2] ?? m[4] ?? '').toLowerCase();
  const n = Number(raw.replace(/,/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  const scale = unit === 'k' ? 1e3 : /^la/.test(unit) ? 1e5 : unit.startsWith('crore') ? 1e7 : 1;
  return `₹${Math.round(n * scale).toLocaleString('en-IN')}`;
}

/** The thing a "How many …" question counts, for the label ("pages" → "Pages"). */
function countNoun(question: string): string | null {
  const m = /\bhow many\s+([a-z]+(?:\s+[a-z]+)?)/i.exec(question);
  const noun = m?.[1]?.replace(/\s+(?:do|does|did|will|would|should|are|is|can)\b.*$/i, '');
  return noun ? cap(noun) : null;
}

/**
 * A short line for a clear answer, for example "Budget: ₹50,000" for "i can give 50k".
 * Returns null when there is no fact to tidy, or when the line would say anything the answer
 * does not (then the brief shows the answer itself).
 */
export function tidyAnswer(question: string, answer: string): string | null {
  const kind = questionKind(question);
  let line: string | null = null;
  if (kind === 'money') {
    const amount = rupees(answer);
    if (amount) line = `Budget: ${amount}`;
  } else if (kind === 'date' && hasCalendarDate(answer)) {
    const date = DATE_IN_TEXT.exec(answer)?.[0];
    if (date)
      line = `Date: ${date.replace(new RegExp(`\\b(${MONTH})\\b`, 'i'), (w) => cap(w.toLowerCase()))}`;
  } else if (kind === 'count') {
    const n = COUNT_IN_TEXT.exec(answer)?.[1];
    const noun = countNoun(question);
    if (n && noun) line = `${noun}: ${n.toLowerCase()}`;
  }
  if (!line) return null;
  // The trust rule: every number, date and amount in the line must be in the client's words.
  return unsupportedFacts(line, answer).length === 0 ? line : null;
}

/** "Why we ask", for the client, in plain words (the freelancer's own note stays on their side). */
export function clientWhy(question: string): string {
  const q = question.toLowerCase();
  if (/\b(?:look|style|colou?rs?|design|theme|logo|font|feel)\b/.test(q))
    return 'This helps the designer match the look you want.';
  switch (questionKind(question)) {
    case 'date':
      return 'This tells the freelancer when the work must be ready, so they can plan it.';
    case 'money':
      return 'This helps the freelancer plan work that fits your budget.';
    case 'count':
      return 'This tells the freelancer how much work there is, so the price and time are right.';
    case 'who':
      return 'This makes clear who does each part, so nothing is left out.';
    case 'examples':
      return 'This helps the designer match the look you want.';
    default:
      return 'Your answer goes into the brief in your own words, so nothing is guessed.';
  }
}
