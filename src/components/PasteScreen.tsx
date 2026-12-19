import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import type { AnalyzeResult } from '../../shared/types';
import { MAX_INPUT_CHARS } from '../../shared/categories';
import { validateInput } from '../../shared/validateInput';
import { analyzeText } from '../api/analyzeClient';
import { loadLastSession } from '../state/persistence';
import { ExamplePicker } from './ExamplePicker';
import { HomeAccess } from './HomeAccess';
import { HowItWorks } from './HowItWorks';
import { AlertIcon, ArrowRightIcon } from './icons';
import { ScrollIntro } from './scrollIntro/ScrollIntro';
import { ClientIntro } from '../home/ClientIntro';
import { useHomeRole } from '../home/homeSession';
import { navigate } from '../portal/router';
import '../styles/scan.css';

/** The other screens/rail look this up; keep it stable. */
const MAIN_HEADING_ID = 'paste-main-heading';
/** Client mode: where the scroll intro hands over (the hero with "Post a job"). */
const CLIENT_INTRO_ID = 'client-intro';

interface PasteScreenProps {
  initialText?: string;
  /** `recheck` resolves with the AI recheck when one runs after the rule-based draft. */
  onReady: (original: string, result: AnalyzeResult, recheck?: Promise<AnalyzeResult>) => void;
  /** 'client' skips the paste form: client scroll intro, ClientIntro hero, then `main`. */
  mode?: 'paste' | 'client';
  main?: ReactNode;
  /** Client mode: the hero's "Post a job" button. */
  onPost?: () => void;
  /** Play the scroll intro above the page (first visit in this browser, signed out only). */
  showIntro?: boolean;
  /** Client mode: show the ClientIntro hero (bare home only, not on portal routes). */
  showHero?: boolean;
  /** Changes on each Home click, so the scroll intro restarts from its first step. */
  introKey?: number;
}

const CLIENT_INTRO_SEEN_KEY = 'briefready.clientIntroSeen';
/** A message pasted while signed out: kept across sign-in so the visitor does not paste it again. */
const PENDING_PASTE_KEY = 'briefready.pendingPaste';

function takePendingPaste(): string {
  try {
    const text = sessionStorage.getItem(PENDING_PASTE_KEY) ?? '';
    sessionStorage.removeItem(PENDING_PASTE_KEY);
    return text;
  } catch {
    return '';
  }
}

/** True once the client scroll intro has ended, been skipped or left in this browser session. */
export function clientIntroSeen(): boolean {
  try {
    return sessionStorage.getItem(CLIENT_INTRO_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markClientIntroSeen(): void {
  try {
    sessionStorage.setItem(CLIENT_INTRO_SEEN_KEY, '1');
  } catch {
    // Storage blocked: the intro may replay; nothing else breaks.
  }
}

const fmt = (n: number) => n.toLocaleString('en-US');

/** Minimum time the scanning screen stays visible (starts when the zoom starts). */
export const SCAN_MIN_MS = 5000;
/** Home details fade/slide away before the message box zooms. */
const LEAVE_MS = 320;
/** Message box zooms from the textarea to the enlarged scan box. */
const ZOOM_MS = 700;
const ZOOM_EASE = 'cubic-bezier(0.2, 0, 0, 1)';
const CAPTION_MS = 1250;
const SCAN_CAPTIONS = [
  'Reading the message…',
  'Finding what the client asked for…',
  'Checking every quote…',
  'Spotting missing decisions…',
];

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Span {
  start: number;
  end: number;
}

/** Client quotes found (case-insensitively) in the original, sorted, without overlaps. */
function findQuoteSpans(text: string, result: AnalyzeResult | null): Span[] {
  if (!result) return [];
  const lower = text.toLowerCase();
  const quotes = [
    result.title?.quote.text,
    ...result.items.flatMap((item) => item.quotes.map((q) => q.text)),
  ];
  const seen = new Set<string>();
  const found: Span[] = [];
  for (const q of quotes) {
    const needle = q?.trim().toLowerCase();
    if (!needle || seen.has(needle)) continue;
    seen.add(needle);
    const start = lower.indexOf(needle);
    if (start === -1) continue;
    const end = start + needle.length;
    // Guard against case-mapping that changes string length.
    if (text.slice(start, end).toLowerCase() !== needle) continue;
    found.push({ start, end });
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const spans: Span[] = [];
  let lastEnd = -1;
  for (const s of found) {
    if (s.start >= lastEnd) {
      spans.push(s);
      lastEnd = s.end;
    }
  }
  return spans;
}

interface ScanScreenProps {
  text: string;
  result: AnalyzeResult | null;
  from: DOMRect | null;
}

export function ScanScreen({ text, result, from }: ScanScreenProps) {
  const [step, setStep] = useState(0);
  const [reduced] = useState(prefersReducedMotion);
  const [sweeping, setSweeping] = useState(() => reduced || !from);
  const [lit, setLit] = useState<ReadonlySet<number>>(() => new Set());
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const spans = useMemo(() => findQuoteSpans(text, result), [text, result]);

  // FLIP: start the scan box at the textarea's rect and zoom it into place.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box || !from || reduced || typeof box.animate !== 'function') return;
    const to = box.getBoundingClientRect();
    if (!to.width || !to.height) return;
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    // One scale for both axes so the text zooms in without stretching.
    const scale = from.width / to.width;
    const anim = box.animate(
      [
        { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
        { transformOrigin: '0 0', transform: 'none' },
      ],
      { duration: ZOOM_MS, easing: ZOOM_EASE },
    );
    anim.onfinish = () => setSweeping(true);
    return () => anim.cancel();
  }, [from, reduced]);

  // The form unmounts when the scan starts; move focus here so it is not lost on <body>.
  useEffect(() => {
    textRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => (s + 1) % SCAN_CAPTIONS.length), CAPTION_MS);
    return () => window.clearInterval(id);
  }, []);

  // Light each quote once the sweep line has crossed it (in sweep order, also late arrivals).
  useEffect(() => {
    const textEl = textRef.current;
    const line = lineRef.current;
    if (reduced || !sweeping || !textEl || !line || spans.length === 0) return;
    const boxTop = textEl.getBoundingClientRect().top;
    const overflow = textEl.scrollHeight > textEl.clientHeight + 1;
    // Positions as fractions when the text scrolls, so every quote is reached.
    const marks = Array.from(textEl.querySelectorAll<HTMLElement>('mark[data-start]')).map((el) => {
      const r = el.getBoundingClientRect();
      const y = r.top - boxTop + r.height / 2;
      return {
        start: Number(el.dataset.start),
        pos: overflow ? (y + textEl.scrollTop) / textEl.scrollHeight : y,
      };
    });
    const done = new Set<number>();
    let lo = Infinity;
    let hi = -Infinity;
    let raf = 0;
    const tick = () => {
      const y = line.getBoundingClientRect().top - textEl.getBoundingClientRect().top;
      const p = overflow ? y / textEl.clientHeight : y;
      lo = Math.min(lo, p);
      hi = Math.max(hi, p);
      const fresh = marks.filter((m) => !done.has(m.start) && m.pos >= lo && m.pos <= hi);
      if (fresh.length) {
        fresh.forEach((m) => done.add(m.start));
        setLit((prev) => new Set([...prev, ...fresh.map((m) => m.start)]));
      }
      if (done.size < marks.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [spans, sweeping, reduced]);

  const parts: ReactNode[] = [];
  let pos = 0;
  for (const s of spans) {
    if (s.start > pos) parts.push(text.slice(pos, s.start));
    const on = reduced || lit.has(s.start);
    parts.push(
      <mark
        key={s.start}
        data-start={s.start}
        className={on ? 'quote-highlight scan-mark is-lit' : 'quote-highlight scan-mark'}
      >
        {text.slice(s.start, s.end)}
      </mark>,
    );
    pos = s.end;
  }
  if (pos < text.length) parts.push(text.slice(pos));

  return (
    <div className={from && !reduced ? 'scan-screen' : 'scan-screen no-flip'}>
      <h1 className="visually-hidden">Reviewing the client&rsquo;s message</h1>
      <div ref={boxRef} className={sweeping ? 'scan-box is-sweeping' : 'scan-box'}>
        <div
          ref={textRef}
          className="scan-text client-words"
          aria-label="Client’s message"
          tabIndex={0}
        >
          {parts}
        </div>
        <div className="scan-sweep" aria-hidden="true">
          <div ref={lineRef} className="scan-line" />
        </div>
      </div>
      <p className="scan-caption" role="status" aria-live="polite">
        <span className="scan-caption-dot" aria-hidden="true" />
        <span key={step} className="scan-caption-text">
          {SCAN_CAPTIONS[step]}
        </span>
      </p>
    </div>
  );
}

export function PasteScreen({
  initialText = '',
  onReady,
  mode = 'paste',
  main,
  onPost,
  showIntro = true,
  showHero = true,
  introKey = 0,
}: PasteScreenProps) {
  const role = useHomeRole();
  const [text, setText] = useState(() => initialText || (role ? takePendingPaste() : ''));
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set when the visitor picks a later intro step before pasting anything.
  const [needPaste, setNeedPaste] = useState(false);
  const [nudgeButton, setNudgeButton] = useState(false);
  const submitRef = useRef<HTMLButtonElement>(null);
  const [lastSession] = useState(() => {
    try {
      return loadLastSession();
    } catch {
      return null;
    }
  });
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);
  const [scanText, setScanText] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<AnalyzeResult | null>(null);
  const [scanFrom, setScanFrom] = useState<DOMRect | null>(null);
  const timers = useRef<number[]>([]);
  // Set synchronously so two fast clicks cannot start two scans.
  const busy = useRef(false);

  const ids = {
    input: useId(),
    count: useId(),
    hint: useId(),
    privacy: useId(),
  };

  useEffect(() => {
    mounted.current = true;
    const pending = timers.current;
    return () => {
      mounted.current = false;
      pending.forEach((id) => window.clearTimeout(id));
      pending.length = 0;
    };
  }, []);

  function wait(ms: number) {
    return new Promise<void>((resolve) => {
      timers.current.push(window.setTimeout(resolve, ms));
    });
  }

  /** Fade the home details away, then swap to the scan screen zooming from the textarea. */
  async function enterScan(original: string) {
    setLoading(true);
    setText(original);
    const reduced = prefersReducedMotion();
    if (!reduced) {
      setLeaving(true);
      await wait(LEAVE_MS);
      if (!mounted.current) return;
    }
    const from = textareaRef.current?.getBoundingClientRect() ?? null;
    // The intro above the form unmounts with the scan screen; start that screen at the top.
    window.scrollTo({ top: 0, behavior: 'instant' });
    flushSync(() => {
      setScanFrom(from);
      setLeaving(false);
      setScanText(original);
    });
  }

  /** Bring the main heading to the top of the view, below any fixed/sticky top bar. */
  function scrollToMain(id: string = MAIN_HEADING_ID) {
    const heading = document.getElementById(id);
    if (!heading) return;
    const hdr = document.querySelector('header');
    const pos = hdr ? getComputedStyle(hdr).position : '';
    const pinned = pos === 'fixed' || pos === 'sticky';
    const bar = hdr && pinned ? hdr.getBoundingClientRect().bottom : 0;
    const margin = parseFloat(getComputedStyle(heading).scrollMarginTop) || 0;
    const top = heading.getBoundingClientRect().top + window.scrollY - Math.max(0, bar) - margin;
    window.scrollTo({
      top: Math.max(0, top),
      behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    });
  }

  /** Intro step buttons land here. Later steps need a message first, so flag the box. */
  function goToPaste(warn: boolean) {
    const box = textareaRef.current;
    if (!box) return;
    const reduced = prefersReducedMotion();
    scrollToMain();
    box.focus({ preventScroll: true });
    if (!warn) return;
    if (text.trim() === '') {
      setNeedPaste(true);
      if (!reduced) {
        box.animate(
          [
            { transform: 'translateX(0)' },
            { transform: 'translateX(-8px)' },
            { transform: 'translateX(7px)' },
            { transform: 'translateX(-4px)' },
            { transform: 'translateX(0)' },
          ],
          { duration: 420, delay: 450, easing: 'ease-out' },
        );
      }
    } else {
      setNudgeButton(true);
      timers.current.push(window.setTimeout(() => setNudgeButton(false), 1800));
      submitRef.current?.focus({ preventScroll: true });
    }
  }

  async function scanThenReady(original: string, result: AnalyzeResult) {
    if (busy.current) return;
    busy.current = true;
    setScanResult(result);
    await enterScan(original);
    if (!mounted.current) return;
    await wait(SCAN_MIN_MS);
    if (mounted.current) onReady(original, result);
  }

  const validation = validateInput(text);
  const showFieldError = touched && !validation.ok;
  const over = text.length > MAX_INPUT_CHARS;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy.current) return;
    setTouched(true);
    setError(null);
    const v = validateInput(text);
    if (!v.ok) {
      const box = textareaRef.current;
      if (box && text.trim() === '') {
        // Restart the shake even if it is already running.
        box.classList.remove('is-shaking');
        void box.offsetWidth;
        box.classList.add('is-shaking');
        box.addEventListener('animationend', () => box.classList.remove('is-shaking'), {
          once: true,
        });
        navigator.vibrate?.(120);
      }
      box?.focus();
      return;
    }
    // Signed out: sign in first. The message is kept and back in the box after sign-in.
    if (!role) {
      try {
        sessionStorage.setItem(PENDING_PASTE_KEY, text);
      } catch {
        // Storage blocked: the visitor pastes again after sign-in.
      }
      navigate('/signin');
      return;
    }
    busy.current = true;
    setScanResult(null);
    let recheck: Promise<AnalyzeResult> | undefined;
    const analysis = analyzeText(v.text, { draftOnly: true }).then((result) => {
      if (result.recheckAvailable) recheck = analyzeText(v.text);
      // Highlights start as soon as the result is known.
      if (mounted.current) setScanResult(result);
      return result;
    });
    analysis.catch(() => {}); // handled below; avoids an early unhandled-rejection warning
    try {
      await enterScan(v.text);
      if (!mounted.current) return;
      const [result] = await Promise.all([analysis, wait(SCAN_MIN_MS)]);
      if (!mounted.current) return;
      onReady(v.text, result, recheck);
    } catch (err) {
      if (!mounted.current) return;
      busy.current = false;
      setLeaving(false);
      setScanText(null);
      setScanResult(null);
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Something went wrong while reviewing. Please try again.',
      );
      setLoading(false);
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  }

  const describedBy = [ids.count, ids.hint, ids.privacy].join(' ');

  if (scanText !== null) {
    return (
      <main id="main" className="container paste-main">
        <ScanScreen text={scanText} result={scanResult} from={scanFrom} />
      </main>
    );
  }

  if (mode === 'client') {
    // End of the intro (Welcome / Skip / step buttons) lands on the client hero with "Post a job".
    // Ending/skipping marks it seen for the session; it stays mounted until the next route.
    const toClientHome = () => {
      markClientIntroSeen();
      scrollToMain(CLIENT_INTRO_ID);
    };
    return (
      <main id="main" tabIndex={-1} className="container paste-main home-portal">
        {showIntro && (
          <ScrollIntro
            key={introKey}
            variant="client"
            onStep={toClientHome}
            onEnd={toClientHome}
            onPost={onPost}
          />
        )}
        {showHero && <ClientIntro id={CLIENT_INTRO_ID} onPost={onPost ?? (() => {})} />}
        {/* With the intro above, keep a full screen of room below the jump target, so routes that
            open on the list (My jobs) can scroll past the intro even while the list is loading. */}
        <div className={showIntro ? 'home-portal-body has-intro' : 'home-portal-body'}>
          {/* Not a heading: each screen below has its own h1. Scroll/focus target after route
              changes. It is position:absolute, which in a grid sits at the grid's top edge, so it
              must live in this wrapper (top = start of the list), not in <main> (top = the intro). */}
          <p id={MAIN_HEADING_ID} tabIndex={-1} className="visually-hidden">
            Your jobs and briefs
          </p>
          {main}
        </div>
      </main>
    );
  }

  return (
    <main
      id="main"
      className={leaving ? 'container paste-main is-leaving' : 'container paste-main'}
      aria-busy={loading || undefined}
    >
      {showIntro && <ScrollIntro key={introKey} onStep={goToPaste} onEnd={scrollToMain} />}
      <h1 id={MAIN_HEADING_ID}>Turn a client message into a clear brief</h1>
      <p className="paste-intro">
        Paste what the client sent you. We&rsquo;ll show what is confirmed, what is unclear and what
        is missing, then give you a draft brief and the questions to ask.
      </p>
      <HomeAccess />

      <form onSubmit={handleSubmit} noValidate>
        <label className="field-label" htmlFor={ids.input}>
          Client&rsquo;s message
        </label>
        <textarea
          id={ids.input}
          ref={textareaRef}
          className={needPaste ? 'textarea client-words is-required' : 'textarea client-words'}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            // Never cut a long paste silently: show the length error straight away instead.
            if (e.target.value.length > MAX_INPUT_CHARS) setTouched(true);
            if (needPaste && e.target.value.trim() !== '') setNeedPaste(false);
          }}
          onBlur={() => text.length > 0 && setTouched(true)}
          aria-describedby={describedBy}
          aria-invalid={showFieldError || needPaste || undefined}
          readOnly={loading}
          placeholder="e.g. Namaste! We'd like a new website for our sweet shop in Pune before Diwali…"
          spellCheck
        />
        <div className="paste-meta">
          <span
            id={ids.hint}
            className={showFieldError || needPaste ? 'field-hint is-error' : 'field-hint'}
            aria-live="polite"
          >
            {showFieldError
              ? validation.error
              : needPaste
                ? 'Paste your message first, then press Review request.'
                : 'Emails, chat messages or call notes all work.'}
          </span>
          <span id={ids.count} className={over ? 'char-count is-over' : 'char-count'}>
            {fmt(text.length)} / {fmt(MAX_INPUT_CHARS)}
            <span className="visually-hidden"> characters</span>
          </span>
        </div>
        <p id={ids.privacy} className="privacy-note">
          Remove private details before you paste.
          {!role && ' You sign in first; your message is kept.'}
        </p>

        <div className="paste-actions">
          <button
            ref={submitRef}
            type="submit"
            className={nudgeButton ? 'btn btn-primary is-nudged' : 'btn btn-primary'}
            disabled={loading}
            aria-describedby={ids.privacy}
          >
            Review request
          </button>
        </div>

        {error && (
          <div ref={errorRef} className="message-error paste-error" role="alert" tabIndex={-1}>
            <AlertIcon />
            <span>{error}</span>
          </div>
        )}
      </form>

      {lastSession && (!loading || leaving) && (
        <p className="resume-row">
          <button
            type="button"
            className="text-link"
            onClick={() => onReady(lastSession.original, lastSession.result)}
          >
            Resume last brief <ArrowRightIcon />
          </button>
        </p>
      )}

      <ExamplePicker onPick={scanThenReady} disabled={loading} />
      <HowItWorks />
    </main>
  );
}
