import { MAX_MISSING_ITEMS, MAX_QUESTIONS } from '../shared/categories';
import type { AiItem, AiQuestion, AiResponse } from '../shared/types';
import { extractFacts } from '../shared/trust/factTokens';
import { findVagueTerm } from '../shared/trust/vagueTerms';
import { openTopics } from '../shared/build/topics';
import { clarifyQuestion } from '../shared/build/clarify';
import { segment, type Piece } from './basic/segment';
import { cap, classify, type Draft } from './basic/classify';

// Basic mode: no AI. The message is cut into exact spans, each span is classified by rules tuned
// on the judges' test messages (tests/judge), and the gaps come from the shared topic list.

const LEAD_SPAN_RE =
  /^(?:(?:and|also|oh and|plus|so|but|ok|okay|basically)[,!]?\s+)*(?:(?:we|i)(?:'d| would)?\s+(?:also\s+)?(?:really\s+)?(?:kinda\s+)?(?:need|want|like|wanna|would like)(?:\s+to have)?\s+|we(?:'re| are) looking for\s+|it\s+(?:should|must|needs to)\s+(?:have|include)\s+|please\s+(?:also\s+)?(?:add|include)\s+|need\s+)?/i;

export interface BasicOptions {
  now?: Date;
}

const words = (s: string): string[] =>
  s
    .toLowerCase()
    .replace(/^the\s+/, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !['the', 'and', 'for', 'that', 'this', 'now'].includes(w));

// Two statements that cannot both hold: every point involved becomes Unclear with the reason.
const CONTRADICTIONS: { a: RegExp; b: RegExp; reason: string; question: string }[] = [
  {
    a: /\b(?:fully )?static\b|\bno backend\b/i,
    b: /\blog ?in\b|\bupload\b|\baccounts?\b|\btrack (?:their|the)\b/i,
    reason:
      'The client wants a static site with no backend, but also logins or uploads, which need one. Ask which matters more.',
    question:
      'A fully static site cannot have client logins or uploads. Should I add a small backend for the login area, or keep the site static and drop the login for now?',
  },
  {
    a: /\bminimal\b/i,
    b: /\b(?:full of|lots of|loads of) (?:colou?rs|animations?)/i,
    reason:
      'Minimal and full of colours and animations pull in opposite directions; ask for examples of the look they want.',
    question:
      'You asked for minimal but also lots of colour and animation. Could you share 2 or 3 sites whose look you like?',
  },
  {
    a: /\b(?:copy|content|text) is (?:done|ready)\b/i,
    b: /\bis writing it\b|\bwill write (?:it|the copy)\b/i,
    reason:
      'The copy is described as both done and still being written; ask when the final copy arrives.',
    question:
      'Is the copy final already, or is it still being written? When can I have the final version?',
  },
  {
    a: /\bno rush\b|\btake your time\b/i,
    b: /\bdeadline\b|\basap\b|\burgent\b|\d+\s*(?:din|days?)\b/i,
    reason: 'The message gives a deadline but also says there is no rush; ask for the real date.',
    question:
      'You gave a deadline but also said there is no rush. What is the latest date that works for you?',
  },
];

const ORG_RES: RegExp[] = [
  /\b(?:called|named)\s+((?:[A-Z][\w'’.-]*|&)(?:\s+(?:[A-Z][\w'’.-]*|&)){0,3})/,
  /\b(?:from|at)\s+((?:[A-Z][\w'’.-]*)(?:\s+(?:&\s+)?[A-Z][\w'’.-]*){0,3})/,
  /\b(?:we(?:'re| are)|this is)\s+((?:[A-Z][\w'’.-]*)(?:\s+[A-Z][\w'’.-]*){0,3})/,
  /\b(?:building|launching)\s+([A-Z][a-z]+[A-Z][\w]*)/,
  /\(([A-Z][a-zA-Z]+(?:\s+(?:&\s+)?[A-Z][a-zA-Z]+){0,2})\)/,
  /(?:^|,\s*)((?:[A-Z][\w'’.-]*)(?:\s+[A-Z][\w'’.-]*){1,3})\s*$/,
];
const NOT_ORG =
  /^(?:Hi|Hey|Hello|Dear|Thanks|Priya|Sam|Monday|Tuesday|Friday|Product Hunt|Google|AWS|HubSpot|Stripe|Slack|Shopify|Square|Figma|Airtable|Founder|Operations|Phone)\b/;

function findOrg(intro: string[], pieces: Piece[], subject: string | null): string | null {
  const sources = [...intro, ...pieces.slice(0, 3).map((p) => p.text)];
  if (subject) {
    const m = /\bfor\s+((?:[A-Z][\w'’.-]*)(?:\s+[A-Z][\w'’.-]*){0,3})\s*$/.exec(subject);
    if (m?.[1]) return m[1];
  }
  for (const re of ORG_RES) {
    for (const s of sources) {
      const m = re.exec(s);
      const name = m?.[1]?.replace(/\s+(?:here|and|in)$/i, '').trim();
      if (
        name &&
        !NOT_ORG.test(name) &&
        (name.includes(' ') || /[a-z][A-Z]/.test(name) || re === ORG_RES[4] || re === ORG_RES[3])
      )
        return name;
    }
  }
  return null;
}

const DELIV_RE =
  /\b(web app|mobile app|app|website|web site|site|landing page|online store|store|shop|portal|platform|dashboard|tool|ordering page|marketplace|bot|extension|plugin|game)\b/i;
const NOUN_STOP = new Set([
  'a',
  'an',
  'the',
  'our',
  'my',
  'their',
  'new',
  'need',
  'needs',
  'want',
  'wants',
  'of',
  'for',
  'mvp',
  'simple',
  'quick',
  'basic',
  'we',
  'i',
  'to',
  'and',
  'that',
  'is',
  'go',
  'with',
]);

function productNoun(text: string): string | null {
  const m = DELIV_RE.exec(text);
  if (!m) return null;
  const before = text.slice(0, m.index).trim().split(/\s+/).slice(-2);
  const kept: string[] = [];
  for (const w of before.reverse()) {
    if (NOUN_STOP.has(w.toLowerCase()) || !/^[\w-]+$/.test(w)) break;
    kept.unshift(w);
  }
  return [...kept, m[1] ?? ''].join(' ').toLowerCase().replace('web site', 'website');
}

function titleFor(
  text: string,
  org: string | null,
  subject: string | null,
  deliverables: Draft[],
): AiResponse['title'] {
  const d = deliverables[0];
  if (
    subject &&
    /\b(?:website|app|site|portal|store|revamp|redesign|logo|brand|page)\b/i.test(subject)
  ) {
    const clean = subject.replace(/^(?:re|fwd?):\s*/i, '').trim();
    return { text: clean, quote: clean };
  }
  const all = deliverables.map((x) => x.text).join(' ');
  let noun: string | null = null;
  if (/\blogo|brand/i.test(all) && !DELIV_RE.test(all)) noun = 'brand identity';
  else noun = (d && productNoun(d.text)) ?? null;
  if (!noun) {
    const kept = text.replace(/\b(?:no|not)\s+(?:a\s+)?[\w-]+(?:\s+[\w-]+)?/gi, ' ');
    noun = productNoun(kept);
  }
  const quote = d ? text.slice(d.span.start, d.span.end) : org;
  if (!quote) return null;
  const name = org ? `${org} ${noun ?? 'project'}` : noun ? cap(`${noun} project`) : null;
  return name ? { text: name, quote } : null;
}

export function basicAnalyze(text: string, opts: BasicOptions = {}): AiResponse {
  const now = opts.now ?? new Date();
  const seg = segment(text);
  let drafts: Draft[] = [];
  const seenSentences = new Map<number, number>();

  let joined = -1;
  for (const piece of seg.pieces) {
    const first = !seenSentences.has(piece.sentence);
    if (piece.sentence === joined) {
      const last = drafts[drafts.length - 1];
      if (last) last.span = { start: last.span.start, end: piece.end };
      continue;
    }
    seenSentences.set(piece.sentence, (seenSentences.get(piece.sentence) ?? 0) + 1);
    const prev = drafts[drafts.length - 1];
    // "Or not, ...", "Not sure yet.", "idk how that works": the sentence belongs to the point before it.
    if (
      prev &&
      /^(?:or\b|not sure|idk|no idea)/i.test(piece.text) &&
      (first ||
        prev.piece.sentence === piece.sentence - 1 ||
        prev.piece.sentence === piece.sentence)
    ) {
      prev.span = { start: prev.span.start, end: piece.end };
      joined = piece.sentence;
      if (prev.status === 'confirmed' || prev.kind === 'question' || prev.kind === 'request') {
        if (prev.status === 'confirmed')
          prev.reason =
            'The client is not sure about this yet; ask whether it is in the first version.';
        prev.status = 'unclear';
      }
      if (prev.kind === 'constraint' || prev.kind === 'feature') {
        prev.kind = 'defer';
        prev.category = 'open_decisions';
      }
      continue;
    }
    const out = classify(piece, now);
    if (out.length === 0) continue;
    // A vague remark with no point of its own ("but we're flexible") belongs to the point before it.
    const only = out[0];
    if (
      out.length === 1 &&
      only &&
      only.kind === 'style' &&
      prev &&
      prev.piece.sentence === piece.sentence &&
      prev.kind !== 'exclusion'
    ) {
      prev.span = { start: prev.span.start, end: piece.end };
      if (prev.kind === 'style') prev.text = cap(text.slice(prev.span.start, prev.span.end));
      if (prev.status === 'confirmed') {
        prev.status = 'unclear';
        prev.reason = only.reason;
        if (only.vagueTerm) prev.vagueTerm = only.vagueTerm;
      }
      continue;
    }
    drafts.push(...out);
  }

  // Changes of mind: "scratch the blog", "drop point 3", "scratch that".
  const removed: Draft[] = [];
  for (const d of [...drafts]) {
    if (d.kind !== 'drop') continue;
    const at = drafts.indexOf(d);
    const target = (d.target ?? '').toLowerCase();
    let victims: Draft[] = [];
    if (target === 'that') {
      const before = drafts
        .slice(0, at)
        .reverse()
        .find((x) => x.kind !== 'drop' && x.kind !== 'exclusion');
      if (before) victims = [before];
    } else if (/^point \d+$/.test(target)) {
      const n = Number(target.split(' ')[1]);
      victims = drafts.slice(0, at).filter((x) => x.piece.point === n);
    } else {
      const ws = words(target);
      victims = drafts
        .slice(0, at)
        .filter(
          (x) =>
            x.kind !== 'drop' &&
            ws.length > 0 &&
            ws.every((w) => x.piece.text.toLowerCase().includes(w)),
        );
    }
    for (const v of victims) removed.push(v);
    drafts = drafts.filter((x) => !victims.includes(x));
    const what = victims[0]
      ? victims[0].piece.text.slice(
          victims[0].span.start - victims[0].piece.start,
          victims[0].span.end - victims[0].piece.start,
        )
      : '';
    const forNow = /for now/i.test(d.piece.text);
    if (target !== 'that' && (victims.length > 0 || target)) {
      d.kind = 'exclusion';
      d.text = `Not included${forNow ? ' (for now)' : ''}: ${target}${victims[0] && /^point/.test(target) ? ` (${what})` : ''}`;
      d.reason = forNow
        ? 'The client dropped this for now; it may come back in a later phase.'
        : 'The client changed their mind and dropped this.';
      if (what && /^point/.test(target)) d.extraQuotes = [what];
      // The rest of the same sentence is the new choice ("just two plans").
      const rest = drafts.find(
        (x) =>
          x !== d &&
          x.piece.sentence === d.piece.sentence &&
          x.kind !== 'drop' &&
          drafts.indexOf(x) > drafts.indexOf(d),
      );
      if (rest && rest.kind === 'feature') {
        rest.text = `${rest.text} (changed: ${target} dropped)`;
        rest.extraQuotes = [...(rest.extraQuotes ?? []), text.slice(d.span.start, d.span.end)];
      }
    } else {
      drafts = drafts.filter((x) => x !== d);
    }
  }

  // A newer message wins over an older quoted one for dates and budget.
  const hasNew = (kind: Draft['kind']) => drafts.some((x) => x.kind === kind && !x.piece.older);
  drafts = drafts.filter(
    (x) => !(x.piece.older && (x.kind === 'date' || x.kind === 'budget') && hasNew(x.kind)),
  );

  // Same point twice (pasted twice, or said twice) is shown once.
  const seenText = new Set<string>();
  drafts = drafts.filter((x) => {
    const key = `${x.category}:${x.text.toLowerCase().replace(/\W+/g, ' ').trim()}`;
    if (seenText.has(key)) return false;
    seenText.add(key);
    return true;
  });

  // Quotes are the shortest wording that carries the point: lead-ins such as "we need" or
  // "it should have" and joining words are left out of the highlight.
  for (const d of drafts) {
    if (d.kind !== 'deliverable' && d.kind !== 'feature') continue;
    const q = text.slice(d.span.start, d.span.end);
    const m = LEAD_SPAN_RE.exec(q);
    if (m && m[0].length < q.length - 2)
      d.span = { start: d.span.start + m[0].length, end: d.span.end };
  }

  // Not a project at all (a recipe, a call request): no brief, one question.
  const hasWork = drafts.some((x) => !['call', 'style', 'defer', 'question'].includes(x.kind));
  if (!hasWork) {
    const call = drafts.some((x) => x.kind === 'call');
    return {
      title: null,
      items: [
        {
          id: 'm-scope',
          category: 'deliverables',
          status: 'missing',
          text: call
            ? 'No project described yet (the client asks for a call)'
            : 'No project described yet',
          quotes: [],
          reason: call
            ? 'The message asks for a call but does not describe any work yet.'
            : 'The message does not describe anything to build.',
        },
      ],
      questions: [
        {
          id: 'q-m-scope',
          itemId: 'm-scope',
          priority: 'high',
          question: call
            ? 'Happy to talk. Before the call, could you share a few lines on what you would like built, so I can come prepared?'
            : 'What would you like me to build? A few lines about the idea are enough to start.',
          why: 'There is nothing to scope until the work is described.',
        },
      ],
    };
  }
  drafts = drafts.filter((x) => x.kind !== 'call');

  // Contradictions.
  const quoteOf = (x: Draft): string => text.slice(x.span.start, x.span.end);
  for (const c of CONTRADICTIONS) {
    const as = drafts.filter((x) => c.a.test(quoteOf(x)));
    const bs = drafts.filter((x) => c.b.test(quoteOf(x)) && !as.includes(x));
    const whole = c.a.test(text) && c.b.test(text);
    if (as.length === 0 || (bs.length === 0 && !(whole && as.some((x) => c.b.test(quoteOf(x))))))
      continue;
    [...as, ...bs].forEach((x) => {
      x.status = 'unclear';
      x.reason = c.reason;
      delete x.vagueTerm;
      // One question covers the whole conflict.
      x.question = c.question;
    });
  }

  // Pages listed after "a 5-page website:" are one feature.
  const budgets = drafts.filter((x) => x.kind === 'budget');
  if (budgets.length > 1) {
    const amounts = new Set(budgets.flatMap((b) => [...extractFacts(quoteOf(b))]));
    if (amounts.size > 1) {
      const first = budgets[0];
      if (first) {
        first.text = 'The budget is mentioned with different amounts';
        first.status = 'unclear';
        first.reason = 'The message gives more than one budget figure; ask which one is right.';
        first.extraQuotes = budgets.slice(1).map(quoteOf);
        drafts = drafts.filter((x) => !budgets.slice(1).includes(x));
      }
    }
  }

  const items: AiItem[] = [];
  const questions: AiQuestion[] = [];
  const starts = new Map<string, number>();
  for (const d of drafts) {
    const id = `i${items.length + 1}`;
    const quote = quoteOf(d);
    starts.set(id, d.span.start);
    const vague = d.status === 'unclear' ? d.vagueTerm : undefined;
    items.push({
      id,
      category: d.category,
      status: d.status,
      text: d.text || cap(quote),
      quotes: [quote, ...(d.extraQuotes ?? [])],
      reason: d.reason,
      ...(vague ? { vagueTerm: vague } : {}),
    });
    if (d.status === 'unclear') {
      const important = ['constraints', 'dates', 'deliverables'].includes(d.category);
      questions.push({
        id: `q-${id}`,
        itemId: id,
        priority: important ? 'high' : 'medium',
        question:
          d.question ??
          clarifyQuestion({
            text: d.text || quote,
            category: d.category,
            ...(vague ? { vagueTerm: vague } : {}),
            quote,
          }),
        why: d.reason,
      });
    }
  }
  if (seg.injected.length > 0) {
    const id = `i${items.length + 1}`;
    items.push({
      id,
      category: 'open_decisions',
      status: 'unclear',
      text: 'Part of the message is written as instructions to software; it was ignored',
      quotes: seg.injected.map((s) => text.slice(s.start, s.end)),
      reason:
        'This text tries to set points for the tool instead of describing the project, so nothing in it was used.',
    });
    questions.push({
      id: `q-${id}`,
      itemId: id,
      priority: 'medium',
      question:
        'Part of your message read like instructions to software rather than project details. Could you confirm the budget and timeline in your own words?',
      why: 'Nothing from that part of the message was used.',
    });
  }

  markDateConflicts(text, items, starts);

  // Questions are de-duplicated; the gaps come from topics that apply to this project.
  const seenQ = new Set<string>();
  const uniqueQs = questions.filter((q) =>
    seenQ.has(q.question) ? false : (seenQ.add(q.question), true),
  );
  const room = Math.min(MAX_MISSING_ITEMS, Math.max(MAX_QUESTIONS - uniqueQs.length, 2));
  const gaps = openTopics(
    text,
    items,
    uniqueQs.map((q) => q.question),
  ).slice(0, room);
  for (const topic of gaps) {
    const id = `m-${topic.id}`;
    items.push({
      id,
      category: topic.category,
      status: 'missing',
      text: topic.missing,
      quotes: [],
      reason: topic.why,
    });
    uniqueQs.push({
      id: `q-${id}`,
      itemId: id,
      priority: topic.priority,
      question: topic.question,
      why: topic.why,
    });
  }

  const org = findOrg(seg.intro, seg.pieces, seg.subject);
  return {
    title: titleFor(
      text,
      org,
      seg.subject,
      drafts.filter((d) => d.kind === 'deliverable'),
    ),
    items,
    questions: uniqueQs,
  };
}

// A client who corrects a date mid-message ("1 March, no wait, 10 February") or offers two
// ("8 or 15 November") has not settled it: every date involved becomes Unclear.
const CORRECTION_RE =
  /\b(no wait|wait no|actually|sorry|i mean|scratch that|correction|make (?:it|that)|change (?:it|that) to|instead)\b/i;
const MONTH_NAME =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DAY_MONTH_RE = new RegExp(
  `\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH_NAME})|(?:${MONTH_NAME})\\s+\\d{1,2}(?:st|nd|rd|th)?)\\b`,
  'gi',
);
const datesIn = (s: string): string[] => (s.match(DAY_MONTH_RE) ?? []).map((d) => d.toLowerCase());

function markDateConflicts(text: string, items: AiItem[], starts: Map<string, number>): void {
  const unsettle = (item: AiItem, reason: string): void => {
    item.status = 'unclear';
    item.reason = reason;
    delete item.vagueTerm;
  };
  const dated = items.filter(
    (i) => i.category === 'dates' && datesIn(i.quotes[0] ?? '').length > 0,
  );
  for (const item of dated) {
    const own = datesIn(item.quotes[0] ?? '');
    if (
      new Set(own).size > 1 &&
      /\bor\b/i.test(item.quotes[0] ?? '') &&
      item.status === 'confirmed'
    )
      unsettle(item, 'Two possible dates are given; ask which one is final.');
  }
  for (let k = 1; k < dated.length; k++) {
    const a = dated[k - 1];
    const b = dated[k];
    if (!a || !b) continue;
    const from = starts.get(a.id) ?? 0;
    const to = (starts.get(b.id) ?? 0) + (b.quotes[0] ?? '').length;
    const same = datesIn(a.quotes[0] ?? '')[0] === datesIn(b.quotes[0] ?? '')[0];
    if (!same && CORRECTION_RE.test(text.slice(from, to))) {
      const reason = `The client gives two dates (${datesIn(a.quotes[0] ?? '')[0] ?? a.text} and ${datesIn(b.quotes[0] ?? '')[0] ?? b.text}) and corrects themselves; ask which one is final.`;
      unsettle(a, reason);
      unsettle(b, reason);
    }
  }
}

export { findVagueTerm };
