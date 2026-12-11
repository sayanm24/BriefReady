const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];
const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

// Numbers, months and weekdays: the facts a paraphrase is most likely to get wrong.
export function extractFacts(text: string): Set<string> {
  const facts = new Set<string>();
  const lower = text.toLowerCase();
  // Covers 40k, 1.5 lakh and Indian grouping such as 1,50,000, so all spellings of one amount compare equal.
  for (const m of lower.matchAll(/(\d[\d,]*(?:\.\d+)?)(\s?(?:k|lakhs?|lacs?|crores?)\b)?/g)) {
    const n = Number((m[1] ?? '').replace(/,/g, ''));
    if (Number.isNaN(n)) continue;
    const unit = (m[2] ?? '').trim();
    const scale = unit === 'k' ? 1e3 : /^la/.test(unit) ? 1e5 : unit.startsWith('crore') ? 1e7 : 1;
    facts.add(String(Math.round(n * scale * 100) / 100));
  }
  // "may" is also a common verb, so it only counts next to a day number.
  if (/\bmay\s+\d|\d(?:st|nd|rd|th)?\s+(?:of\s+)?may\b/.test(lower)) facts.add('may');
  for (const word of lower.match(/[a-z]+/g) ?? []) {
    if (word === 'may') continue;
    const month = MONTHS.find((n) => n === word || (word.length === 3 && n.startsWith(word)));
    if (month) facts.add(month);
    if (WEEKDAYS.includes(word)) facts.add(word);
  }
  return facts;
}

export function unsupportedFacts(claim: string, evidence: string): string[] {
  const have = extractFacts(evidence);
  return [...extractFacts(claim)].filter((f) => !have.has(f));
}
