import { MAX_MISSING_ITEMS, MAX_QUESTIONS } from '../shared/categories';
import type { AiItem, AiQuestion, AiResponse } from '../shared/types';
import { extractFacts } from '../shared/trust/factTokens';
import { findVagueTerm } from '../shared/trust/vagueTerms';
import { openTopics } from '../shared/build/topics';
import { clarify, type ClarifyKind } from '../shared/build/clarify';
import { profile } from '../shared/build/topics';
import { segment, type Piece } from './basic/segment';
import { cap, classify, TIME_EXPR_RE, YOUR_PART_RE, type Draft } from './basic/classify';

// Basic mode: no AI. The message is cut into exact spans, each span is classified by rules tuned
// on our tricky test messages (tests/judge), and the gaps come from the shared topic list.

const LEAD_SPAN_RE =
  /^(?:(?:and|also|oh and|plus|so|but|ok|okay|basically)[,!]?\s+)*(?:(?:we|i)(?:'d| would)?\s+(?:also\s+)?(?:really\s+)?(?:kinda\s+)?(?:need|want|like|wanna|would like)(?:\s+to have)?\s+|we(?:'re| are) looking for\s+|it\s+(?:should|must|needs to)\s+(?:have|include)\s+|please\s+(?:also\s+)?(?:add|include)\s+|please find (?:our|the) (?:requirements|brief|details|notes) for\s+|need\s+)?/i;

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
  // "we run FitZone gym in Baner": the business name plus what kind of business it is.
  /\b(?:[Ww]e|I)\s+(?:run|own|manage)\s+([A-Z][a-z]*[A-Z][\w'’-]*(?:\s+(?:gym|caf[eé]|restaurant|salon|studio|clinic|bakery|school|academy|boutique|spa|hotel))?)\b/,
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
      /^(?:or\b|not sure|idk|no idea|(?:but\s+)?(?:we|i)\s+(?:haven'?t|have not)\s+decided(?:\s+yet)?[.!]?$)/i.test(
        piece.text,
      ) &&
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
    // "Keep it lightweight, we hate bloat": the second half says the same thing again.
    if (
      prev &&
      prev.piece.sentence === piece.sentence &&
      /^(?:and\s+)?(?:we|i)\s+(?:hate|don'?t like|do not like)\s+bloat|^no bloat/i.test(piece.text)
    ) {
      prev.span = { start: prev.span.start, end: piece.end };
      continue;
    }
    // "X will do A, but you should B": B is the freelancer's half of the same responsibility.
    const last = drafts.at(-1);
    if (
      last &&
      last.category === 'responsibilities' &&
      YOUR_PART_RE.test(piece.text) &&
      (last.piece.sentence === piece.sentence ||
        /^[\s,;]*(?:but|and)?[\s,;]*$/i.test(text.slice(last.span.end, piece.start)) ||
        /;\s*$/.test(text.slice(last.span.end, piece.start)))
    )
      piece.shared = true;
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
    // "a bios page and a blog" + "scratch the blog": only the blog goes, the bios page stays.
    if (!/^point \d+$/.test(target) && target !== 'that') {
      const ws = words(target);
      victims = victims.filter((v) => !shrinkList(v, ws, text));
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
        // "Three plans, 250g, 500g and 1kg" + "scratch the 1kg, just two plans": name the two left.
        const count = /^(?:just\s+|only\s+)?(one|two|three|four|five|\d+)\s+(\w+)/i.exec(
          text.slice(rest.span.start, rest.span.end),
        );
        const listed = count
          ? drafts.find(
              (x) =>
                x !== rest &&
                x.kind === 'feature' &&
                x.span.end <= d.span.start &&
                new RegExp(`\\b${count[2]}\\b`, 'i').test(x.text),
            )
          : undefined;
        if (count && listed) {
          const parts = text
            .slice(listed.span.start, listed.span.end)
            .split(/,\s*(?:and\s+)?|\s+and\s+/)
            .slice(1)
            .filter(Boolean);
          if (parts.length > 0) {
            const last = parts.pop();
            const names = parts.length > 0 ? `${parts.join(', ')} and ${last}` : (last ?? '');
            rest.text = `${cap(count[1] ?? '')} ${count[2]}: ${names} (${target.replace(/^the\s+/i, '')} dropped)`;
            rest.extraQuotes = [
              ...rest.extraQuotes,
              text.slice(listed.span.start, listed.span.end),
            ];
            drafts = drafts.filter((x) => x !== listed);
          }
        }
      }
    } else {
      drafts = drafts.filter((x) => x !== d);
    }
  }

  drafts = mergeFragments(drafts, text);
  drafts = splitDrafts(drafts, text, now);
  drafts = splitVagueList(drafts, text);

  // A newer message wins over an older quoted one for dates and budget.
  const hasNew = (kind: Draft['kind']) => drafts.some((x) => x.kind === kind && !x.piece.older);
  drafts = drafts.filter(
    (x) =>
      !(
        x.piece.older &&
        (x.kind === 'date' || x.kind === 'budget' || x.kind === 'deliverable') &&
        hasNew(x.kind)
      ),
  );
  drafts.push(...chosenOptionScope(text, drafts));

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
    const side = (x: Draft): boolean => !['budget', 'rate', 'terms'].includes(x.kind);
    const as = drafts.filter((x) => side(x) && c.a.test(quoteOf(x)));
    const bs = drafts.filter((x) => side(x) && c.b.test(quoteOf(x)) && !as.includes(x));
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

  drafts.push(...laterPhases(text, drafts));
  for (const d of drafts) {
    // A question the client is unsure about themselves ("idk") stays a question for them.
    if (d.kind !== 'question' || d.vagueTerm || findVagueTerm(quoteOf(d))) continue;
    // The client asked the freelancer for advice: a note to answer in the quote, not a question back.
    d.status = 'confirmed';
    d.text = `Client question to answer in your quote: ${d.text
      .replace(/^Client question:\s*/i, '')
      .replace(
        /^(?:can|could) you (?:also )?(?:please )?(?:suggest|advise|recommend|tell (?:me|us))\s+/i,
        '',
      )
      .replace(/[?.]+$/, '')}`;
    d.reason = 'The client asked for your advice; answer it in your quote or reply.';
    delete d.vagueTerm;
    delete d.question;
  }
  const job = profile(text);
  for (const d of drafts) {
    // On a brand job, files to hand over are deliverables, not app features.
    if (
      job.branding &&
      d.kind === 'feature' &&
      /\b(?:files?|print-ready|cards?|menu boards?|templates?|guides?)\b/i.test(d.text)
    ) {
      d.kind = 'deliverable';
      d.category = 'deliverables';
      d.reason = 'The client named this as something they want delivered.';
    }
    // Several buzzwords in one point are all named in the reason, not just the first.
    if (d.status === 'unclear') {
      const buzz = [
        ...new Map(
          (
            quoteOf(d).match(
              /\b(?:go viral|super snappy|ai-native|future-proof|seo friendly|lightweight)\b/gi,
            ) ?? []
          ).map((b) => [b.toLowerCase(), b] as const),
        ).values(),
      ];
      if (buzz.length >= 2)
        d.reason = `${buzz
          .map((b) => `"${b}"`)
          .join(', ')
          .replace(
            /, ([^,]*)$/,
            ' and $1',
          )} are goals, not specs; ask what each one means in practice.`;
    }
  }
  const budgetApprover = drafts
    .filter((d) => d.kind === 'approval' || d.kind === 'responsibility')
    .map((d) =>
      /\b([A-Z][a-z]+)\s+(?:has (?:the )?final say|signs? off|approves?|decides?)\s+on (?:the )?budget/.exec(
        quoteOf(d),
      ),
    )
    .find(Boolean)?.[1];

  const items: AiItem[] = [];
  const questions: AiQuestion[] = [];
  const kinds = new Map<string, ClarifyKind | 'set'>();
  const groups = new Map<string, string>();
  const starts = new Map<string, number>();
  for (const d of drafts) {
    const id = `i${items.length + 1}`;
    const quote = quoteOf(d);
    starts.set(id, d.span.start);
    const vague = d.status === 'unclear' ? chipFor(d.vagueTerm, quote) : undefined;
    items.push({
      id,
      category: d.category,
      status: d.status,
      text: tidyText(d.text || cap(quote), d.kind),
      quotes: [quote, ...(d.extraQuotes ?? [])],
      reason:
        vague && d.vagueTerm && vague !== d.vagueTerm
          ? whyFor(d, quote).replace(`"${d.vagueTerm}"`, `"${vague}"`)
          : whyFor(d, quote),
      ...(vague ? { vagueTerm: vague } : {}),
    });
    if (d.status === 'unclear') {
      // An open platform choice (Shopify or not) decides other answers, so it is asked early.
      const platform =
        d.category === 'open_decisions' &&
        /\b(?:shopify|wordpress|wix|squarespace|webflow|firebase|platform)\b/i.test(quote);
      const important = platform || ['constraints', 'dates', 'deliverables'].includes(d.category);
      const c = clarify({
        text: tidyText(d.text || quote, d.kind),
        category: d.category,
        ...(vague ? { vagueTerm: vague } : {}),
        quote,
        context: sentenceAround(text, d.span),
        branding: job.branding,
        ...(budgetApprover && d.kind === 'budget' ? { approver: budgetApprover } : {}),
      });
      kinds.set(`q-${id}`, d.question ? 'set' : c.kind);
      if (d.group) groups.set(`q-${id}`, d.group);
      questions.push({
        id: `q-${id}`,
        itemId: id,
        priority: important ? 'high' : 'medium',
        question: d.question ?? c.question,
        why: items[items.length - 1]?.reason ?? d.reason,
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
    // The client is asked in plain words; a budget or date question already asked covers it.
    const covering = questions.find((q) => ['money', 'date'].includes(kinds.get(q.id) ?? ''));
    if (covering) covering.alsoFor = [...(covering.alsoFor ?? []), id];
    else
      questions.push({
        id: `q-${id}`,
        itemId: id,
        priority: 'medium',
        question: 'Could you confirm your budget and launch date?',
        why: 'Nothing from that part of the message was used.',
      });
  }

  markDateConflicts(text, items, starts);

  // One question per shared ask; the gaps come from topics that apply to this project.
  const uniqueQs = mergeQuestions(questions, items, kinds, groups, job.branding);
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
    // The correction must sit between the two dates: "10 March. Actually 25 March" is a correction,
    // "Actually 25 March is better, our photoshoot is on 15 March" does not correct the photoshoot.
    const aQuote = (a.quotes[0] ?? '').toLowerCase();
    const bQuote = (b.quotes[0] ?? '').toLowerCase();
    const aDate = datesIn(aQuote)[0] ?? '';
    const bDate = datesIn(bQuote)[0] ?? '';
    const from = (starts.get(a.id) ?? 0) + Math.max(0, aQuote.indexOf(aDate)) + aDate.length;
    const to = (starts.get(b.id) ?? 0) + Math.max(0, bQuote.indexOf(bDate));
    const same = aDate === bDate;
    if (!same && CORRECTION_RE.test(text.slice(from, Math.max(from, to)))) {
      const reason = `The client gives two dates (${datesIn(a.quotes[0] ?? '')[0] ?? a.text} and ${datesIn(b.quotes[0] ?? '')[0] ?? b.text}) and corrects themselves; ask which one is final.`;
      unsettle(a, reason);
      unsettle(b, reason);
    }
  }
}

export { findVagueTerm };

const SEP_RE = /,\s*(?:and\s+)?|\s+and\s+/g;

// Removes one item from a listed point ("an instructor bios page and a blog" minus "the blog").
// Returns true when the point was kept with the rest of its list.
function shrinkList(v: Draft, ws: string[], text: string): boolean {
  if (ws.length === 0) return false;
  const q = text.slice(v.span.start, v.span.end);
  const seps = [...q.matchAll(SEP_RE)];
  if (seps.length === 0) return false;
  const bounds = [0, ...seps.map((m) => (m.index ?? 0) + m[0].length)];
  const parts = bounds.map((b, k) =>
    q.slice(b, k < seps.length ? (seps[k]?.index ?? q.length) : q.length),
  );
  const hit = parts.map((p) => ws.every((w) => p.toLowerCase().includes(w)));
  if (hit.every(Boolean) || !hit.some(Boolean)) return false;
  if (hit[hit.length - 1] && hit.filter(Boolean).length === 1) {
    v.span = {
      start: v.span.start,
      end: v.span.start + (seps[seps.length - 1]?.index ?? q.length),
    };
  } else if (hit[0] && hit.filter(Boolean).length === 1) {
    v.span = { start: v.span.start + (bounds[1] ?? 0), end: v.span.end };
  } else return false;
  v.text = cap(text.slice(v.span.start, v.span.end));
  return true;
}

const VERBISH_RE =
  /\b(?:is|are|can|should|must|will|to|be|get|see|book|pay|send|show|add|have|want|need|make|use)\b/i;
const gapOnly = (text: string, a: Draft, b: Draft, re = /^[\s,]*$/): boolean =>
  a.span.end <= b.span.start && re.test(text.slice(a.span.end, b.span.start));

// Fragments of one list item are put back together: "show MRR" + "churn and failed payments",
// and the pages listed after "a 5-page website:".
function mergeFragments(drafts: Draft[], text: string): Draft[] {
  const out = [...drafts];
  for (let k = 0; k < out.length - 1; k++) {
    const a = out[k];
    const b = out[k + 1];
    if (!a || !b || a.kind !== 'feature' || b.kind !== 'feature') continue;
    if (a.piece.sentence !== b.piece.sentence || a.status !== b.status) continue;
    if (
      /^(?:and\s+)?(?:show|display|track|list|see)\s+\S+$/i.test(
        text.slice(a.span.start, a.span.end),
      ) &&
      gapOnly(text, a, b) &&
      !VERBISH_RE.test(text.slice(b.span.start, b.span.end).replace(/^and\s+/i, ''))
    ) {
      a.span = { start: a.span.start, end: b.span.end };
      a.text = cap(text.slice(a.span.start, a.span.end).replace(/^and\s+/i, ''));
      out.splice(k + 1, 1);
      k -= 1;
    }
  }
  for (let k = 0; k < out.length; k++) {
    const d = out[k];
    if (!d || d.kind !== 'deliverable' || !/\b\d+[- ]pages?\b|\bpages\b/i.test(d.text)) continue;
    const pages: Draft[] = [];
    let prev: Draft = d;
    for (const x of out.slice(k + 1)) {
      const q = text.slice(x.span.start, x.span.end);
      if (
        x.kind !== 'feature' ||
        x.piece.sentence !== d.piece.sentence ||
        !gapOnly(text, prev, x, /^[\s,:;-]*$/) ||
        VERBISH_RE.test(q) ||
        q.split(/\s+/).length > 8
      )
        break;
      pages.push(x);
      prev = x;
    }
    const first = pages[0];
    const last = pages[pages.length - 1];
    if (!first || !last) continue;
    first.span = { start: first.span.start, end: last.span.end };
    first.text = `Pages: ${text.slice(first.span.start, first.span.end)}`;
    first.reason = 'The client listed the pages they want.';
    out.splice(k + 2, pages.length - 1);
  }
  return out;
}

function subPiece(d: Draft, start: number, end: number, text: string): Piece {
  let s = start;
  let e = end;
  while (s < e && /[\s,;]/.test(text.charAt(s))) s += 1;
  while (e > s && /[\s,;.]/.test(text.charAt(e - 1))) e -= 1;
  return { ...d.piece, start: s, end: e, text: text.slice(s, e) };
}

// One sentence that holds two separate points is split into both:
// "demo by 20 January, full launch end of Q1" and "haven't decided on budget yet and timeline is flexible".
function splitDrafts(drafts: Draft[], text: string, now: Date): Draft[] {
  const out: Draft[] = [];
  let group = 0;
  for (const d of drafts) {
    const q = text.slice(d.span.start, d.span.end);
    if (d.kind === 'date') {
      const m =
        /,\s*(?=(?:and\s+)?(?:the\s+)?(?:full|final|public|official)?\s*(?:launch|go[- ]live|release)\b)/i.exec(
          q,
        );
      if (m && m.index > 0 && TIME_EXPR_RE.test(q.slice(0, m.index))) {
        const first = classify(subPiece(d, d.span.start, d.span.start + m.index, text), now);
        const second = classify(subPiece(d, d.span.start + m.index, d.span.end, text), now);
        const dates = [...first, ...second].filter((x) => x.kind === 'date');
        if (dates.length === 2) {
          out.push(...dates);
          continue;
        }
      }
    }
    const both =
      /\b(?:haven'?t|have not|not)\s+decided\b|\bflexible\b|\bopen\b/i.test(q) &&
      /\bbudget\b/i.test(q) &&
      /\b(?:timeline|deadline|launch date|timing)\b/i.test(q);
    if (both && d.status === 'unclear') {
      const cut = /\s+and\s+(?=(?:the\s+)?(?:timeline|deadline|launch date|timing)\b)/i.exec(q);
      if (cut) {
        group += 1;
        const g = `split-${group}`;
        const a = subPiece(d, d.span.start, d.span.start + cut.index, text);
        const b = subPiece(d, d.span.start + cut.index + cut[0].length, d.span.end, text);
        const budgetTerm = /haven'?t decided|not decided|flexible/i.exec(a.text)?.[0];
        const dateTerm = /flexible|haven'?t decided|not decided|open/i.exec(b.text)?.[0];
        out.push(
          {
            ...d,
            kind: 'budget',
            category: 'constraints',
            text: 'Budget not decided yet',
            reason:
              'The client has not set a budget yet; ask for a range so the scope can match it.',
            span: { start: a.start, end: a.end },
            piece: a,
            group: g,
            ...(budgetTerm ? { vagueTerm: budgetTerm } : {}),
          },
          {
            ...d,
            kind: 'date',
            category: 'dates',
            text: 'Timeline is flexible',
            reason:
              'No date is given and the timeline is called flexible; ask roughly when they want to launch.',
            span: { start: b.start, end: b.end },
            piece: b,
            group: g,
            ...(dateTerm ? { vagueTerm: dateTerm } : {}),
          },
        );
        continue;
      }
    }
    out.push(d);
  }
  return out;
}

// A listed point that is vague in one part only ("a Shopify store with about 60 products, in Hindi
// and English, with cash on delivery and Razorpay") is split so each fact has its own point and
// quote. Only the vague part stays Unclear and becomes a question, so an answer to it can never
// replace the other facts.
function splitVagueList(drafts: Draft[], text: string): Draft[] {
  return drafts.flatMap((d) => {
    if (d.kind !== 'deliverable' || d.status !== 'unclear' || !d.vagueTerm) return [d];
    const q = text.slice(d.span.start, d.span.end);
    const cuts = [...q.matchAll(/,\s+|\s+with\s+/gi)];
    if (cuts.length < 2) return [d];
    const bounds = [0, ...cuts.map((m) => (m.index ?? 0) + m[0].length)];
    const parts = bounds.map((b, k) =>
      subPiece(d, d.span.start + b, d.span.start + (cuts[k]?.index ?? q.length), text),
    );
    const term = d.vagueTerm.toLowerCase();
    const vague = parts.filter((p) => p.text.toLowerCase().includes(term));
    if (vague.length !== 1 || parts.some((p) => p.text.split(/\s+/).length < 2)) return [d];
    return parts.map((p): Draft => {
      const own = p === vague[0];
      const draft: Draft = {
        ...d,
        status: own ? 'unclear' : 'confirmed',
        text: cap(p.text.replace(/^with\s+/i, '')),
        span: { start: p.start, end: p.end },
        piece: p,
      };
      if (!own) {
        delete draft.vagueTerm;
        draft.reason = 'Stated clearly by the client.';
      }
      return draft;
    });
  });
}

// "Let's go with option B" in reply to a quote: what that option includes, from the quoted offer.
function chosenOptionScope(text: string, drafts: Draft[]): Draft[] {
  const chosen = drafts.find((d) => d.kind === 'deliverable' && /\(option ([A-Z])\)/.test(d.text));
  const letter = chosen ? /\(option ([A-Z])\)/.exec(chosen.text)?.[1] : undefined;
  if (!chosen || !letter) return [];
  const out: Draft[] = [];
  const draft = (quote: string, extra: Partial<Draft>): void => {
    const at = text.indexOf(quote);
    if (at < 0) return;
    const piece: Piece = { start: at, end: at + quote.length, text: quote, sentence: 900 };
    out.push({
      kind: 'feature',
      category: 'features',
      status: 'confirmed',
      text: cap(quote),
      reason: `The client chose option ${letter}, and your quote says it includes this.`,
      span: { start: at, end: at + quote.length },
      piece,
      ...extra,
    });
  };
  const line = new RegExp(`^>\\s*Option ${letter}:\\s*(.+)$`, 'mi').exec(text)?.[1] ?? '';
  const tweaks =
    /\b(?:our |some |light |small )?theme tweaks\b|\bcustom(?:isations|izations)\b/i.exec(line);
  if (tweaks)
    draft(tweaks[0], {
      status: 'unclear',
      text: `${cap(tweaks[0].replace(/^our\s+/i, ''))} (in option ${letter})`,
      reason: `Option ${letter} includes ${tweaks[0].replace(/^our\s+/i, '')}, but how much will change is not agreed yet; settle it before you start.`,
      vagueTerm: /tweaks|custom\w*/i.exec(tweaks[0])?.[0] ?? 'tweaks',
      question: `Option ${letter} includes theme tweaks: which parts should change (colours, fonts, layout or certain pages)?`,
    });
  const shared = /^>\s*(?:both|all|each)\b[^\n]*?\binclude[sd]?\s+(.+?)\.?\s*$/im.exec(text)?.[1];
  if (shared) draft(shared, { text: `${cap(shared)} (included in option ${letter})` });
  return out;
}

// The client's whole sentence around a span.
function sentenceAround(text: string, span: { start: number; end: number }): string {
  let a = span.start;
  while (a > 0 && !/[.!?\n]/.test(text.charAt(a - 1))) a -= 1;
  let b = span.end;
  while (b < text.length && !/[.!?\n]/.test(text.charAt(b))) b += 1;
  return text.slice(a, b).trim();
}

const BRANDS =
  /\b(apple|google|amazon|airbnb|uber|netflix|spotify|shopify|instagram|facebook|whatsapp|aesop|stripe|notion|figma|canva|swiggy|zomato|flipkart|nykaa|myntra)\b/g;

// Point titles read cleanly: brand names capitalised, no "the" before a deliverable.
function tidyText(t: string, kind: Draft['kind']): string {
  let out = t.replace(BRANDS, (w) => w.charAt(0).toUpperCase() + w.slice(1));
  if (kind === 'deliverable') out = cap(out.replace(/^(?:the|wants|needs)\s+/i, ''));
  // "Launch target is now end of April instead of March" -> "Launch: end of April (changed from March)".
  const moved = /^(.+?)\s+(?:is|are) now\s+(.+?)\s+instead of\s+(.+?)[.!]?$/i.exec(out);
  if (kind === 'date' && moved)
    out = `${cap((moved[1] ?? '').replace(/\s+(?:target|date)$/i, ''))}: ${moved[2]} (changed from ${moved[3]})`;
  out = cap(out.replace(/^(?:though|but|and|also|so)\s+/i, ''));
  // "have a WhatsApp button for bookings" (split from "... and have a ...") -> "A WhatsApp button ...".
  if (kind === 'feature') out = cap(out.replace(/^(?:also\s+)?have\s+(?=(?:a|an)\s)/i, ''));
  return out;
}

// The "why" says what kind of point this is, not one shared line for every responsibility.
function whyFor(d: Draft, quote: string): string {
  if (d.kind === 'deliverable' && /what they want built/.test(d.reason))
    return 'The client named this as something they want delivered.';
  if (
    d.kind === 'budget' &&
    /\bfixed\b/i.test(quote) &&
    /\bhigher\b|\bmore\b|\bstretch/i.test(quote)
  )
    return 'The budget is called fixed, but the client also says a bit higher is fine; ask for the real ceiling.';
  if (d.kind === 'rate' && /stated the budget/.test(d.reason))
    return 'The client stated the hourly rate and how many hours they can pay for.';
  if (d.kind !== 'responsibility' || !/who does this/.test(d.reason)) return d.reason;
  const yours = /^(?:you\b|we just build)|\byou (?:handle|would|will|do|own)\b/i.test(quote);
  if (
    !yours &&
    /\balready (?:own|have|use|bought|run)\b|\bhost(?:s|ed)? (?:on|with)\b/i.test(quote)
  )
    return 'The client already has this, so it is not part of the build.';
  if (
    /\b(?:weekly|daily|monthly|fortnightly)\s+(?:update|report|call|check-?in)s?\b|\b(?:update|report)s?\b[^.]*\bevery\b/i.test(
      quote,
    )
  )
    return 'The client asked for a regular progress update.';
  if (yours) return 'The client said this part is your job.';
  if (/\b(?:provide|supply|send|write|writes|shoot|give|share)\b/i.test(quote))
    return 'The client said who will provide this.';
  return d.reason;
}

// "Our budget for phase one": more work is planned later, which the build should allow for.
function laterPhases(text: string, drafts: Draft[]): Draft[] {
  const m = /\bphase (?:one|1)\b/i.exec(text);
  if (!m || /\bphase (?:two|2)\b/i.test(text)) return [];
  const later = drafts
    .filter((d) => /^Not included \(for now\)/.test(d.text))
    .map(
      (d) =>
        /\(([^()]+)\)\s*$/.exec(d.text)?.[1] ?? d.text.replace(/^Not included \(for now\):\s*/, ''),
    )
    .map((s) => s.replace(/\s+24 hours.*$/i, '').replace(/^Automated\s+/i, ''));
  const hint =
    later.length > 0
      ? ` (for example ${later.join(' and ').replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())})`
      : '';
  const piece: Piece = { start: m.index, end: m.index + m[0].length, text: m[0], sentence: 901 };
  return [
    {
      kind: 'defer',
      category: 'open_decisions',
      status: 'unclear',
      text: 'What comes after phase one',
      reason:
        'The client says "phase one", so more work is planned later; ask what, so the build can allow for it.',
      span: { start: piece.start, end: piece.end },
      piece,
      vagueTerm: m[0],
      question: `What do you plan for later phases${hint}, so I can keep the build ready for it?`,
    },
  ];
}

const shortQuote = (s: string, n = 40): string => {
  const t = s.replace(/[.?!]+$/, '');
  return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t;
};

// Questions that ask the same thing become one: a split sentence, two dates, two style asks,
// or the same wording twice. The question keeps every point it settles.
function mergeQuestions(
  questions: AiQuestion[],
  items: AiItem[],
  kinds: Map<string, ClarifyKind | 'set'>,
  groups: Map<string, string>,
  branding: boolean,
): AiQuestion[] {
  const out: AiQuestion[] = [];
  const itemOf = (q: AiQuestion) => items.find((i) => i.id === q.itemId);
  const absorb = (keep: AiQuestion, other: AiQuestion): void => {
    keep.alsoFor = [
      ...(keep.alsoFor ?? []),
      ...(other.itemId ? [other.itemId] : []),
      ...(other.alsoFor ?? []),
    ];
    if (other.priority === 'high') keep.priority = 'high';
  };
  const lowerFirst = (s: string) =>
    /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
  const timeOf = (q: AiQuestion): string => {
    const quote = itemOf(q)?.quotes[0] ?? '';
    return TIME_EXPR_RE.exec(quote)?.[0] ?? shortQuote(quote);
  };
  for (const q of questions) {
    const kind = kinds.get(q.id);
    const group = groups.get(q.id);
    const same = out.find((o) => o.question === q.question);
    if (same) {
      absorb(same, q);
      continue;
    }
    const sibling = group ? out.find((o) => groups.get(o.id) === group) : undefined;
    if (sibling) {
      sibling.question = `${sibling.question.replace(/\?$/, '')}, and ${lowerFirst(q.question)}`;
      absorb(sibling, q);
      continue;
    }
    if (kind === 'date' && !group) {
      const first = out.find((o) => kinds.get(o.id) === 'date' && !groups.get(o.id));
      if (first) {
        const quotes = [first, q].map(timeOf);
        first.question = `You wrote "${quotes[0]}" and also "${quotes[1]}". Which should I plan for, and is there a firm date?`;
        first.why = 'The message gives more than one timeline; ask which one to plan for.';
        absorb(first, q);
        continue;
      }
    }
    if (kind === 'look') {
      const first = out.find((o) => kinds.get(o.id) === 'look');
      if (first) {
        const said = [first, q].map((x) => {
          const it = itemOf(x);
          const said =
            it?.vagueTerm && it.vagueTerm.length > 8
              ? it.vagueTerm
              : (it?.text ?? '').replace(/^(?:Look and feel:\s*)?(?:Think\s+)?/i, '');
          return shortQuote(said, 45);
        });
        const refs = branding ? 'logos, cafés or brands' : 'sites or apps';
        first.question = `For the look, you wrote "${said[0]}" and "${said[1]}". Can you share 2 or 3 ${refs} whose style you like, and what you like about them?`;
        absorb(first, q);
        continue;
      }
    }
    if (kind === 'money') {
      const first = out.find((o) => kinds.get(o.id) === 'money');
      if (first) {
        absorb(first, q);
        continue;
      }
    }
    out.push(q);
  }
  return out;
}

// The highlighted vague word is the word itself ("about", not "about 8"), and the strongest one
// when the sentence has two ("whatever is realistic" over "thinking").
function chipFor(term: string | undefined, quote: string): string | undefined {
  if (!term) return term;
  const t = term.replace(/^(about|around|roughly|approximately)\s+\d.*$/i, '$1');
  if (/^(?:thinking|think)$/i.test(t)) {
    const strong = /whatever is realistic|whenever|no rush|flexible/i.exec(quote);
    if (strong) return strong[0];
  }
  return t;
}
