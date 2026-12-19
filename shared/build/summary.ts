import type { AnalyzeResult } from '../types';

const EMPTY_SUMMARY =
  'There is not enough confirmed detail yet to summarise this request. The questions below will help fill the gaps.';

// Third person, no chat slang: the summary is read by the freelancer and may be sent on.
function neutral(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\b(?:lowkey|low-key|fr|idk|tbh|ngl|pls|plz|af|lol|basically|kinda|sorta)\b/gi, '')
    .replace(/\blike (?=\d)/gi, 'about ')
    .replace(/\bour\b/gi, 'their')
    .replace(/\bmy\b/gi, 'their')
    .replace(/\bwe(?:'re| are)\b/gi, 'they are')
    .replace(/\bwe(?:'ll| will)\b/gi, 'they will')
    .replace(/\bwe\b/gi, 'they')
    .replace(/\bus\b/g, 'them')
    .replace(/\bI(?:'ll| will)\b/g, 'they will')
    .replace(/\bI\b/g, 'they')
    .replace(/\s*\((?:changed|client asks)[^)]*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function tidy(text: string): string {
  const t = neutral(text).replace(/[.;,:]+$/, '');
  // Keep acronyms and proper nouns (a capital after the first letter) as written.
  const first = t.split(/\s/)[0] ?? '';
  const brand =
    /^(?:Shopify|Apple|Google|Instagram|Stripe|Notion|Figma|Airtable|HubSpot|Slack|Dentally|Aesop|WordPress|Firebase|Wix|Squarespace)$/;
  return /^[A-Z][^A-Z]*$/.test(first) && !brand.test(first)
    ? t.charAt(0).toLowerCase() + t.slice(1)
    : t;
}

// "need an MVP web app" -> "an MVP web app"; "subscription website" -> "a subscription website".
function asThing(text: string): string {
  let t = tidy(text)
    .replace(/^can (?:u|you) (?:please )?(?:make|build|create|do)(?: me| us| them)?\s+/i, '')
    .replace(
      /^(?:so\s+)?(?:they(?: are| will)?\s+)?(?:also\s+)?(?:really\s+)?(?:need|needs|want|wants|wanna|would like|are looking for|looking for|launching)\s+(?:to\s+)?/i,
      '',
    )
    .replace(/^(?:basically\s+)?(?:revamp|build|make|create)\s+/i, (m) => m.toLowerCase());
  if (/^revamp of\b/i.test(t)) t = `a ${t}`;
  else if (/^(?:a|an|the|their)\s/i.test(t)) t = t.replace(/^(?:the|their)\s/i, 'a ');
  else if (!/^(?:revamp|build|make|create)\b/i.test(t))
    t = `${/^[aeiou]|^(?:mvp|seo|faq)\b/i.test(t) ? 'an' : 'a'} ${t}`;
  return t.replace(/^a ([aeiou])/i, 'an $1');
}

// "a" or "an" by the sound of the next word ("an app", "an MVP", "a user portal", "a one-page site").
export function withArticle(thing: string): string {
  const an =
    /^(?:[aeio]|u(?!s[aeiou]|ni|ser|ti)|hour|honest|mvp\b|seo\b|faq\b|sms\b|fmcg\b|[fhlmnrsx]\b)/i.test(
      thing,
    ) && !/^one\b/i.test(thing);
  return `${an ? 'an' : 'a'} ${thing}`;
}

function joinList(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1] ?? ''}`;
}

const DATE_IN_TEXT =
  /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+\d{4})?|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?/i;

export function buildSummary(result: AnalyzeResult): string {
  const confirmed = (category: string) =>
    result.items.filter(
      (i) => i.status === 'confirmed' && i.category === category && !/^Not included/i.test(i.text),
    );
  const deliverables = confirmed('deliverables')
    .slice(0, 2)
    .map((i) => asThing(i.text));
  const features = confirmed('features')
    .slice(0, 4)
    .map((i) => tidy(i.text));
  const date = confirmed('dates')[0];
  if (deliverables.length + features.length + (date ? 1 : 0) === 0) return EMPTY_SUMMARY;

  const sentences: string[] = [];
  if (deliverables.length > 0) sentences.push(`The client wants ${joinList(deliverables)}.`);
  else if (result.title) {
    const raw = result.title.text.replace(/ project$/i, '');
    // Keep a brand name ("FitZone gym app") as written; lower-case a generic title ("App").
    const thing = /^[A-Z][a-z]*[A-Z]/.test(raw) ? raw : raw.toLowerCase();
    sentences.push(`The client wants ${withArticle(thing)}.`);
  }
  if (features.length > 0) sentences.push(`Key features: ${features.join('; ')}.`);
  if (date) {
    const when = date.text.match(DATE_IN_TEXT)?.[0];
    sentences.push(when ? `Target date: ${when}.` : `Timing: ${tidy(date.text)}.`);
  }
  return sentences.join(' ');
}
