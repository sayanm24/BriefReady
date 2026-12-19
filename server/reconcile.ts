// Rules run on the AI's answer before the trust check. The AI is not trained yet, so these keep
// its known slips out of the brief: a later change of mind, clashing or vague dates, planted
// instructions, and client sentences that no point covers.
import type { AiItem, AiResponse } from '../shared/types';
import { hasCalendarDate } from '../shared/flow/vagueAnswer';
import { findQuote } from '../shared/trust/findQuote';
import { INJECTION_RE, PLANTED_RE, isSelfIntro } from './basic/segment';

interface Sentence {
  text: string;
  start: number;
  end: number;
}

function sentencesOf(text: string): Sentence[] {
  const out: Sentence[] = [];
  for (const m of text.matchAll(/[^.!?\n]+[.!?]?/g)) {
    const raw = m[0];
    const lead = raw.length - raw.trimStart().length;
    const body = raw.trim().replace(/[.!?]+$/, '');
    if (body.length < 4) continue;
    const start = (m.index ?? 0) + lead;
    out.push({ text: body, start, end: start + body.length });
  }
  return out;
}

const MONTH =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DAY_MONTH = new RegExp(
  `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH})\\b|\\b(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`,
  'i',
);
const FESTIVAL =
  /\b(?:before|by|after|for|around|till|until)\s+(?:diwali|durga puj[oa]|pujo|holi|eid|christmas|new year|navratri|onam|pongal|ganesh chaturthi|valentine'?s day|the festive season|the wedding season)\b/i;
const DATE_CONTEXT = new RegExp(
  `\\b(?:launch|live|ready|deadline|go live|deliver|start|latest)\\b[^.!?]*\\b(?:${MONTH})\\b|\\b(?:${MONTH})\\b[^.!?]*\\b(?:latest|deadline)\\b`,
  'i',
);
const REQUIREMENT =
  /\b(?:need|want|looking for|build|make|must|should|feature|pages?|app|website|site|store|portal|dashboard|ordering|loyalty|points|login|payment|design|look|chahiye|banana|banwana|karna)\b/i;
// "But keep Zomato", "actually we still want delivery": a later change of mind.
const REVERSAL =
  /\b(?:but|actually|still|on second thought|instead|ok(?:ay)?)\b[^.!?]*\b(?:keep|want|need|include|add|do)\b/i;
const RULED_OUT = /\bnot (?:included|needed|required)\b|\bruled (?:this |it )?out\b|^no\b/i;

/** "15 january" from "Launch can be 15 January": the day and month, lower case. */
function dayMonth(text: string): string | null {
  const m = DAY_MONTH.exec(text);
  if (!m) return null;
  const day = m[1] ?? m[4];
  const month = (m[2] ?? m[3] ?? '').slice(0, 3).toLowerCase();
  return `${Number(day)} ${month}`;
}

export function reconcile(original: string, res: AiResponse): AiResponse {
  const sentences = sentencesOf(original);
  const spanOf = (q: string) => findQuote(original, q);

  // 1. Planted instructions: the sentence that matches, and an "Also …" right after it.
  const injected = sentences.filter(
    (s, i) =>
      INJECTION_RE.test(s.text) ||
      PLANTED_RE.test(s.text) ||
      (i > 0 &&
        /^(?:also|and|plus|then)\b/i.test(s.text) &&
        INJECTION_RE.test(sentences[i - 1]?.text ?? '')),
  );
  const planted = (q: string) => {
    const m = spanOf(q);
    return m !== null && injected.some((s) => m.start >= s.start - 1 && m.end <= s.end + 1);
  };
  // The client's opening self-introduction ("I'm Meera Iyer, a yoga teacher") is never a point.
  const intros = sentences.slice(0, 2).filter((s) => isSelfIntro(s.text));
  const inIntro = (q: string) => {
    const m = spanOf(q);
    return m !== null && intros.some((s) => m.start >= s.start - 1 && m.end <= s.end + 1);
  };
  const items: AiItem[] = res.items
    .filter((it) => !it.quotes.some(planted))
    .filter((it) => it.quotes.length === 0 || !it.quotes.every(inIntro))
    .map((it) => ({ ...it, quotes: [...it.quotes] }));

  // 2. Ruled out, then kept later ("Swiggy/Zomato not needed" … "But keep Zomato").
  for (const it of items) {
    if (it.status !== 'confirmed' || !RULED_OUT.test(`${it.text} ${it.reason}`)) continue;
    const names = (it.text.match(/\b[A-Z][A-Za-z]{2,}\b/g) ?? []).filter(
      (w) => !/^(?:Not|The|And|Included|Needed)$/.test(w),
    );
    const after = Math.max(0, ...it.quotes.map((q) => spanOf(q)?.end ?? 0));
    const later = sentences.find(
      (s) =>
        s.start >= after &&
        REVERSAL.test(s.text) &&
        names.some((n) => new RegExp(`\\b${n}\\b`, 'i').test(s.text)),
    );
    if (later)
      Object.assign(it, {
        status: 'unclear',
        quotes: [...it.quotes, later.text],
        vagueTerm: 'changed later',
        reason: 'The client ruled this out, then asked to keep part of it later in the message.',
      });
  }

  // 3. Two different dates for one thing are never both Confirmed.
  const dated = items.filter(
    (i) =>
      i.category === 'dates' && i.status === 'confirmed' && dayMonth(i.quotes.join(' ') || i.text),
  );
  if (new Set(dated.map((i) => dayMonth(i.quotes.join(' ') || i.text))).size > 1)
    for (const it of dated)
      Object.assign(it, {
        status: 'unclear',
        vagueTerm: 'two dates',
        reason: 'The message gives more than one date; the client needs to pick one.',
      });

  // 4. A date without a real day ("before Durga Puja", "Feb, March latest") is not Confirmed.
  for (const it of items)
    if (
      it.category === 'dates' &&
      it.status === 'confirmed' &&
      !hasCalendarDate(`${it.text} ${it.quotes.join(' ')}`)
    )
      Object.assign(it, {
        status: 'unclear',
        vagueTerm: it.vagueTerm ?? FESTIVAL.exec(it.quotes.join(' '))?.[0] ?? 'no exact day',
        reason: 'No exact day is given.',
      });

  // 5. Client sentences that ask for something or give a date, but no point covers.
  const covered = (s: Sentence) =>
    items.some((it) =>
      it.quotes.some((q) => {
        const m = spanOf(q);
        return m !== null && m.start < s.end && s.start < m.end;
      }),
    );
  let n = 0;
  for (const s of sentences) {
    if (injected.includes(s) || intros.includes(s) || covered(s)) continue;
    const isDate = FESTIVAL.test(s.text) || DATE_CONTEXT.test(s.text);
    if (!isDate && !REQUIREMENT.test(s.text)) continue;
    const hasDeliverable = items.some(
      (i) => i.category === 'deliverables' && i.status !== 'missing',
    );
    n += 1;
    items.push({
      id: `rc${n}`,
      category: isDate ? 'dates' : hasDeliverable ? 'open_decisions' : 'deliverables',
      status: 'unclear',
      text: s.text,
      quotes: [s.text],
      reason: isDate
        ? 'The client gave a timing, but not an exact day.'
        : 'The client asked for this; it needs to be confirmed.',
      vagueTerm: isDate ? (FESTIVAL.exec(s.text)?.[0] ?? 'no exact day') : 'to confirm',
    });
  }

  const ids = new Set(items.map((i) => i.id));
  return {
    ...res,
    items,
    questions: res.questions.filter((q) => !q.itemId || ids.has(q.itemId)),
  };
}
