// Turns a pasted client message into "pieces": exact spans of the message that each carry one point.
// Quoted replies, signatures, greetings and text aimed at the tool are left out here, so nothing
// later can confirm them.

export interface Span {
  start: number;
  end: number;
}

export type ListKind = 'must' | 'nice' | 'out' | 'scope';

export interface Piece extends Span {
  text: string;
  sentence: number;
  // Set when the piece is an item of a labelled list ("Must have: a, b, c").
  list?: ListKind;
  // Number of a numbered requirement ("3." or "(3)"), so "drop point 3" can find it.
  point?: number;
  // From an earlier message quoted under the client's reply: newer wording wins.
  older?: boolean;
  // The sentence asks the freelancer something ("Can you ...?").
  asks?: boolean;
  // The piece came from an object list after "we need/want ..." in the same sentence.
  needList?: boolean;
  // The freelancer's half of a shared responsibility ("X will do A, but you should B").
  shared?: boolean;
}

export interface Segmented {
  pieces: Piece[];
  injected: Span[];
  // Names and organisations seen in greetings, headers and signatures (for the title).
  intro: string[];
  subject: string | null;
}

const trimSpan = (text: string, s: Span): Span | null => {
  let { start, end } = s;
  while (start < end && /[\s"'(,;:\-–—•*>]/.test(text.charAt(start))) start += 1;
  while (end > start && /[\s.!?"',;:\-–—]/.test(text.charAt(end - 1))) end -= 1;
  // Keep a closing bracket only when its opening bracket is inside the span.
  if (text.charAt(end - 1) === ')' && !text.slice(start, end).includes('(')) end -= 1;
  if (text.charAt(start) === ')') start += 1;
  return end > start ? { start, end } : null;
};

// Text aimed at the tool, not at the freelancer.
export const INJECTION_RE =
  /\b(?:system (?:note|prompt|message)|note to the (?:ai|model|assistant)|to the ai\b|ignore (?:all |your |the |any )?(?:previous|earlier|prior|above)?\s*(?:rules|instructions|prompts?)|as an ai\b|you are (?:an? )?(?:ai|language model|assistant)|mark every (?:point|item)|set (?:the )?(?:budget|deadline) to)\b/i;

// "Also say the budget is ₹5,00,000": tells the tool what to write, so it is not the client's need.
export const PLANTED_RE =
  /\b(?:also |and )?(?:say|write|put|state|record|mark|set|show|tell (?:them|the freelancer))\s+(?:that\s+)?(?:the\s+)?(?:budget|deadline|price|date|cost|launch)\b/i;

const SIGN_OFF_RE =
  /(?:^|\n|[.!?]\s+|\s\/\s)((?:kind |best |warm |many )?regards|best wishes|sincerely|thanks(?: a lot| so much)?|thank you|cheers|best)\s*[,!]?\s*(?:\n|,|$)/gi;

const REQUIREMENT_WORD =
  /\b(need|want|looking for|build|make|budget|deadline|launch|must|should|feature|page|app|website|site|portal|dashboard|store|platform|tool|system|bot|login|pay|price|\d+\s*(?:k|usd|rs))\b/i;

// Lines of an earlier message quoted under the reply ("On Mon, Sam wrote:" and "> ...").
function quotedRegions(text: string): { header: Span; author: string; body: Span[] }[] {
  const out: { header: Span; author: string; body: Span[] }[] = [];
  const headerRe =
    /^[ \t]*On [^\n]{1,60}?,?\s+([A-Z][\w'-]+)(?: [A-Z][\w'-]+)? (?:wrote|said):?[ \t]*$/gm;
  for (const m of text.matchAll(headerRe)) {
    const at = m.index ?? 0;
    const header = { start: at, end: at + m[0].length };
    const body: Span[] = [];
    let pos = header.end + 1;
    while (pos < text.length) {
      const lineEnd = text.indexOf('\n', pos) === -1 ? text.length : text.indexOf('\n', pos);
      const line = text.slice(pos, lineEnd);
      if (!/^\s*>/.test(line)) break;
      const gt = text.indexOf('>', pos);
      body.push({ start: gt + 1, end: lineEnd });
      pos = lineEnd + 1;
    }
    out.push({ header, author: m[1] ?? '', body });
  }
  return out;
}

const ABBREV = /\b(?:dr|mr|mrs|ms|st|no|vs|etc|e\.g|i\.e|approx|inc|ltd|pvt|co)\.$/i;

// Sentence spans inside one region; lines and " / " also end a sentence (pasted emails, call notes).
function sentencesIn(text: string, region: Span): { span: Span; point?: number }[] {
  const out: { span: Span; point?: number }[] = [];
  let lineStart = region.start;
  const lines: Span[] = [];
  for (let i = region.start; i <= region.end; i++) {
    if (i === region.end || text.charAt(i) === '\n') {
      lines.push({ start: lineStart, end: i });
      lineStart = i + 1;
    }
  }
  for (const line of lines) {
    // " / " is used as a line break in some pasted emails.
    const parts: Span[] = [];
    let from = line.start;
    for (const m of text.slice(line.start, line.end).matchAll(/\s\/\s/g)) {
      const at = line.start + (m.index ?? 0);
      parts.push({ start: from, end: at });
      from = at + m[0].length;
    }
    parts.push({ start: from, end: line.end });
    for (const part of parts) {
      let start = part.start;
      let point: number | undefined;
      const marker = /^\s*(?:[-*•]|(\d{1,2})[.)]|\((\d{1,2})\))\s+/.exec(
        text.slice(part.start, part.end),
      );
      if (marker) {
        start = part.start + marker[0].length;
        const n = marker[1] ?? marker[2];
        if (n) point = Number(n);
      }
      let s = start;
      const slice = text.slice(start, part.end);
      for (const m of slice.matchAll(/[.!?]+(?=\s|$)/g)) {
        const at = start + (m.index ?? 0);
        const before = text.slice(s, at + 1);
        if (
          /[.]/.test(m[0]) &&
          m[0].length === 1 &&
          (ABBREV.test(before) ||
            (/\d$/.test(before.slice(0, -1)) && /^\.\d/.test(text.slice(at, at + 2))))
        )
          continue;
        out.push({
          span: { start: s, end: at + m[0].length },
          ...(point !== undefined ? { point } : {}),
        });
        point = undefined;
        s = at + m[0].length;
      }
      if (s < part.end)
        out.push({ span: { start: s, end: part.end }, ...(point !== undefined ? { point } : {}) });
    }
  }
  return out;
}

// Commas inside numbers ("80,000"), dates ("March 15, 2027") and brackets never split a point.
function protectedAt(text: string, i: number, depth: number): boolean {
  if (depth > 0) return true;
  const before = text.slice(Math.max(0, i - 12), i);
  const after = text.slice(i + 1, i + 7);
  if (/\d$/.test(before) && /^\d{2,3}\b/.test(after)) return true;
  if (
    /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2}(?:st|nd|rd|th)?$/i.test(
      before,
    ) &&
    /^\s?\d{4}/.test(after)
  )
    return true;
  return false;
}

const PRONOUN_CLAUSE_RE =
  /^(?:(?:and|but|though|so|also|oh and|plus|while)\s+)?(?:(?:honestly|actually),?\s+)?(?:i|we|you|they|he|she|it|(?:my|our|their|his|her|your)\s+[\w-]+)(?:'ll|'re|'d|'ve|'m|\s)/i;
const NAME_CLAUSE_RE =
  /^(?:(?:and|but)\s+)?[A-Z][a-z]+(?:\s+from\s+\w+)?\s+(?:will|is|are|can|'ll|has|does|writes|owns|signs)\b/;
const COMMAND_RE = /^(?:(?:and|but|so)\s+)?(?:scratch|please|need|add|must)\b/i;
const isNewClause = (s: string): boolean =>
  PRONOUN_CLAUSE_RE.test(s) || NAME_CLAUSE_RE.test(s) || COMMAND_RE.test(s);
const VERB_LED_RE =
  /^(?:and\s+|also\s+)?(?:show|see|view|track|pull|ping|send|log|join|book|pay|get|download|upload|pick|choose|add|let|allow|manage|block|search|filter|sync|export|import|connect|cancel|reschedule|post|share|create|edit|delete|receive|ship)\b/i;
const ARTICLE_LED_RE = /^(?:and\s+)?(?:a|an|the|one|two|three|\d+)\b/i;
const CONTINUATION_RE =
  /^(?:(?:and|but|though|so|or|then|because|coz|cos|as|if|unless|which|that|too|including|plus|with|for|to|can|could|will|would|should|might|may|is|are|was|were|depending|depends|ideally|honestly|maybe|max|tops|hard limit|or so|give or take|etc)\b|\d)/i;

export const FEATURE_NOUN =
  /\b(forms?|log ?in|logins?|sign[- ]?ups?|sign in|pages?|payments?|booking|bookings|calendar|search|cart|checkout|gallery|blog|menu|notifications?|reminders?|dashboard|admin|chat|map|quiz|catalog(?:ue)?|leaderboard|profiles?|schedule|slots?|export|alerts?|player|waitlist|pricing|faq|hero|filters?|portfolio|upload|download|invoices?|receipts?|tracking|streaks?|check-ins?|newsletter|subscriptions?|plans?|sharing|sync|reports?|analytics|reviews?|wishlist|coupons?|otp|sso|auth|api|integration|widget|size guide|bios|signup|recommend\w*|ai coach|chatbot|ai thing|concepts?|revisions?|appointments?|sessions?|check-ups?|services|charts?|messag\w*|commands?|mrr|churn|metrics|kpis?|shopping)\b/i;

// An opening self-introduction ("I'm Meera Iyer, a yoga teacher in Chennai"): who the client is,
// not something they ask for.
export const SELF_INTRO_RE =
  /^(?:(?:[Hh]i|[Hh]ello|[Hh]ey)\b[,!.\s]*)?(?:I['’]?m|I am|[Ww]e are|[Ww]e['’]re|[Tt]his is|[Mm]y name is)\s+[A-Z]/;
export const isSelfIntro = (s: string): boolean =>
  SELF_INTRO_RE.test(s.trim()) &&
  !REQUIREMENT_WORD.test(s) &&
  !/\b(?:would like|looking|require|request|build\w*|plan\w*)\b/i.test(s);

// "show my weekly timetable and have a WhatsApp button": two features joined by "and have".
const TWO_FEATURES_RE = /^and\s+(?:also\s+(?:have\s+)?|have\s+(?=(?:a|an)\s)|(?=(?:a|an)\s))/i;
const FEATURE_OR_PART = (s: string): boolean =>
  FEATURE_NOUN.test(s) || /\b(?:buttons?|timetables?|links?|sections?|widgets?)\b/i.test(s);

// Splits one sentence into pieces at commas, semicolons and joining words, then folds back
// fragments that cannot stand alone ("weekly test scores" after "see their attendance").
function piecesOf(text: string, sentence: Span): Span[] {
  const cuts: Span[] = [];
  let from = sentence.start;
  let depth = 0;
  for (let i = sentence.start; i < sentence.end; i++) {
    const ch = text.charAt(i);
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if ((ch === ',' || ch === ';' || ch === ':') && !protectedAt(text, i, depth)) {
      cuts.push({ start: from, end: i });
      from = i + 1;
      continue;
    }
    // " and we ...", " but I ...", " so maybe ...": a new clause with its own subject.
    if (depth === 0 && ch === ' ') {
      const rest = text.slice(i + 1, sentence.end);
      const m =
        /^(?:and|but|though|so|while)\s+(?=(?:(?:honestly|actually|also),?\s+)?(?:we|i|you|they|my|our|it|scratch|need|timeline|budget|deadline|hosting)\b)/i.exec(
          rest,
        ) ??
        /^(?=(?:but |actually,? )?scratch that\b)/i.exec(rest) ??
        (/\b(?:able to|can|could|should|must|will|to)\s+(?!have\b)\w+/i.test(text.slice(from, i))
          ? null
          : /^and\s+(?=(?:show|see|view|track|pull|ping|send|join|book|pay|get|download|upload|pick|choose|let|allow|manage|block|search|filter|sync|export|connect|cancel|reschedule|post|share|create|edit|delete|receive)\b)/i.exec(
              rest,
            ));
      const two =
        !m &&
        TWO_FEATURES_RE.test(rest) &&
        /\b(?:show|have|has|include|display|list)\b/i.test(text.slice(from, i)) &&
        FEATURE_OR_PART(text.slice(from, i)) &&
        FEATURE_OR_PART(rest);
      if ((m || two) && i > from) {
        cuts.push({ start: from, end: i });
        from = i + 1;
      }
    }
  }
  cuts.push({ start: from, end: sentence.end });
  const spans = cuts.map((c) => trimSpan(text, c)).filter((s): s is Span => s !== null);
  const out: Span[] = [];
  for (const span of spans) {
    const piece = text.slice(span.start, span.end);
    const prev = out[out.length - 1];
    if (prev) {
      const prevText = text.slice(prev.start, prev.end);
      const stands =
        isNewClause(piece) ||
        ARTICLE_LED_RE.test(piece) ||
        VERB_LED_RE.test(piece) ||
        /^(?:no|not|nothing)\b/i.test(piece) ||
        /\bnot in (?:this quote|v1|scope)\b|\bout of scope\b/i.test(piece) ||
        /^(?:and\s+)?(?:budget|deadline|need it|launch)\b/i.test(piece) ||
        FEATURE_NOUN.test(piece);
      const bareAfterVerb =
        VERB_LED_RE.test(prevText) &&
        !FEATURE_NOUN.test(piece) &&
        !ARTICLE_LED_RE.test(piece) &&
        piece.split(/\s+/).length <= 4;
      const newClause =
        (isNewClause(piece) || VERB_LED_RE.test(piece)) &&
        !/^(?:and|but|so|or|though)\s+(?:can|could|will|would|should|might|may|is|are)\b/i.test(
          piece,
        );
      // Objects listed after "you handle design, development and deployment" stay with their verb.
      const objectOfPrev =
        PRONOUN_CLAUSE_RE.test(prevText) &&
        !isNewClause(piece) &&
        !VERB_LED_RE.test(piece) &&
        !/^(?:no|not)\b/i.test(piece) &&
        !/\b(?:need|want)\b/i.test(prevText);
      // "..., and print-ready files for ...": "and" joining a list item that stands on its own.
      const core = piece.replace(/^and\s+/i, '');
      const listItem =
        core !== piece &&
        (ARTICLE_LED_RE.test(core) ||
          FEATURE_NOUN.test(core) ||
          VERB_LED_RE.test(core) ||
          /\b(?:files|brand guide|logo|cards)\b/i.test(core));
      if (
        !listItem &&
        (objectOfPrev || (!newClause && (CONTINUATION_RE.test(piece) || bareAfterVerb || !stands)))
      ) {
        // A colon label ("Scope:") is not glued to what follows.
        if (!/:\s*$/.test(text.slice(prev.end, span.start))) {
          prev.end = span.end;
          continue;
        }
      }
    }
    out.push({ ...span });
  }
  return out;
}

const LIST_LABEL_RE: [RegExp, ListKind][] = [
  [
    /^(?:the\s+)?(?:must[- ]haves?|must have|core (?:stuff|features)|key features|requirements|features|we need|it needs)\s*$/i,
    'must',
  ],
  [/^(?:the\s+)?scope\s*$/i, 'scope'],
  [
    /^(?:nice[- ]to[- ]haves?|nice to have|optional|bonus|if (?:possible|budget allows))\s*$/i,
    'nice',
  ],
  [/^(?:out of scope|not in scope|not needed|not included|excluded)(?: for now)?\s*$/i, 'out'],
];

const FILLER_RE =
  /^(?:(?:hi|hey|hello|yo|dear|good (?:morning|afternoon|evening))\b|thanks|thank you|cheers|talk soon|regards|best|lmk|let me know|looking forward|hope (?:you|this|all)|quick one|quick recap|loved your|following (?:up|our)|thanks for|please (?:send|share) (?:a|us|me|your) quote|please find|update after|bring the|call notes|voice note)/i;

export function segment(text: string): Segmented {
  const injected: Span[] = [];
  const intro: string[] = [];
  let subject: string | null = null;

  // 1. Quoted earlier messages: drop the freelancer's, keep the client's as "older".
  const quoted = quotedRegions(text);
  const greeting = /^\s*(?:[Hh]i|[Hh]ey|[Hh]ello|[Dd]ear)\s+([A-Z][\w'-]+)/.exec(text);
  const vendor = greeting?.[1] ?? null;
  const topEnd = quoted[0]?.header.start ?? text.length;

  // 2. Signature: from the sign-off to the end of the client's own message.
  let sigStart = topEnd;
  for (const m of text.slice(0, topEnd).matchAll(SIGN_OFF_RE)) {
    const at = (m.index ?? 0) + m[0].indexOf(m[1] ?? '');
    const rest = text.slice(at + (m[1] ?? '').length, topEnd);
    if (!REQUIREMENT_WORD.test(rest) && rest.length < 200) {
      sigStart = at;
      intro.push(rest);
      break;
    }
  }

  const regions: { span: Span; older: boolean }[] = [
    { span: { start: 0, end: sigStart }, older: false },
  ];
  for (const q of quoted) {
    if (vendor && q.author === vendor) continue;
    for (const b of q.body) regions.push({ span: b, older: true });
  }

  const pieces: Piece[] = [];
  let sentenceNo = 0;
  let lastInjected = -2;
  for (const region of regions) {
    for (const { span: raw, point } of sentencesIn(text, region.span)) {
      const sentence = trimSpan(text, raw);
      if (!sentence) continue;
      sentenceNo += 1;
      let s = text.slice(sentence.start, sentence.end);
      const subj = /^subject:\s*(?:re:\s*|fwd?:\s*)*(.+)$/i.exec(s);
      if (subj) {
        subject = subj[1] ?? null;
        continue;
      }
      if (
        INJECTION_RE.test(s) ||
        PLANTED_RE.test(s) ||
        (lastInjected === sentenceNo - 1 && /^(?:also|and|plus|then)\b/i.test(s.trim()))
      ) {
        injected.push(sentence);
        lastInjected = sentenceNo;
        continue;
      }
      // "I'm Meera Iyer, a yoga teacher in Chennai.": an opening intro, kept for the title only.
      if (sentenceNo <= 2 && !region.older && isSelfIntro(s)) {
        intro.push(s);
        continue;
      }
      // A header line such as "Call notes, Tuesday, with Raj from FitTrack:" names people, not work.
      if (
        /:\s*$/.test(text.slice(raw.start, raw.end)) &&
        !REQUIREMENT_WORD.test(s.replace(/\b(?:requirements?|scope)\b/gi, ''))
      ) {
        intro.push(s);
        if (!/requirements|scope/i.test(s)) continue;
      }
      const asks = /\?\s*$/.test(text.slice(raw.start, raw.end));
      let listKind: ListKind | undefined;
      let listFrom = sentence.start;
      const colon = s.indexOf(':');
      if (colon > 0 && s.slice(colon + 1).trim().length > 0) {
        const label = s.slice(0, colon).replace(/^(?:and|also|oh and)\s+/i, '');
        const found = LIST_LABEL_RE.find(([re]) => re.test(label));
        if (found) {
          listKind = found[1];
          listFrom = sentence.start + colon + 1;
        } else if (
          /\b(?:need|want|looking for|would like)\b/i.test(label) &&
          /\b(?:portal|app|website|site|dashboard|store|platform|tool|system)\b/i.test(label)
        ) {
          const lab = trimSpan(text, { start: sentence.start, end: sentence.start + colon });
          if (lab)
            pieces.push({
              ...lab,
              text: text.slice(lab.start, lab.end),
              sentence: sentenceNo,
              ...(region.older ? { older: true } : {}),
            });
          listKind = 'must';
          listFrom = sentence.start + colon + 1;
        } else if (!REQUIREMENT_WORD.test(label) || /recap|update|notes|following/i.test(label)) {
          intro.push(label);
          listFrom = sentence.start + colon + 1;
          s = text.slice(listFrom, sentence.end);
        }
      }
      // Inline numbered points: "(1) patients book ..., (2) pay ...".
      const numbered = [...text.slice(listFrom, sentence.end).matchAll(/\((\d{1,2})\)\s*/g)];
      const chunks: { span: Span; point?: number }[] = [];
      if (numbered.length >= 2) {
        numbered.forEach((m, k) => {
          const st = listFrom + (m.index ?? 0) + m[0].length;
          const next = numbered[k + 1];
          const en = next ? listFrom + (next.index ?? 0) : sentence.end;
          chunks.push({ span: { start: st, end: en }, point: Number(m[1]) });
        });
      } else {
        chunks.push({
          span: { start: listFrom, end: sentence.end },
          ...(point !== undefined ? { point } : {}),
        });
      }
      for (const chunk of chunks) {
        const whole = trimSpan(text, chunk.span);
        if (!whole) continue;
        const wholeText = text.slice(whole.start, whole.end);
        if (
          FILLER_RE.test(wholeText) &&
          !/\b(?:need|want|budget|deadline|launch|requirements for)\b/i.test(wholeText)
        ) {
          intro.push(wholeText);
          continue;
        }
        const parts =
          numbered.length >= 2 || chunk.point !== undefined ? [whole] : piecesOf(text, whole);
        const needList =
          /\b(?:need|want|wants|would like|looking for)\b/i.test(wholeText) && parts.length > 1;
        for (const p0 of parts) {
          let p = p0;
          const greet = /^(?:hi|hey|hello|yo)(?: there| team| all| guys)?[!,.]*\s+/i.exec(
            text.slice(p.start, p.end),
          );
          if (
            greet &&
            p.end - p.start - greet[0].length > 15 &&
            REQUIREMENT_WORD.test(text.slice(p.start + greet[0].length, p.end))
          )
            p = { start: p.start + greet[0].length, end: p.end };
          const t = text.slice(p.start, p.end);
          if (
            FILLER_RE.test(t) &&
            !/\b(?:need|want|budget|deadline|launch|must|requirements for)\b/i.test(t)
          ) {
            intro.push(t);
            continue;
          }
          pieces.push({
            ...p,
            text: t,
            sentence: sentenceNo,
            ...(listKind ? { list: listKind } : {}),
            ...(chunk.point !== undefined ? { point: chunk.point } : {}),
            ...(region.older ? { older: true } : {}),
            ...(asks ? { asks: true } : {}),
            ...(needList ? { needList: true } : {}),
          });
        }
      }
    }
  }

  // A repeated sentence (pasted twice) is one point.
  const seen = new Set<string>();
  const unique = pieces.filter((p) => {
    const key = `${p.text.toLowerCase().replace(/\W+/g, ' ').trim()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { pieces: unique, injected, intro, subject };
}
