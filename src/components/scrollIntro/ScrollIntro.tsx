import { useEffect, useRef, useState } from 'react';
import { Logo } from '../Logo';
import {
  AlertIcon,
  ArrowDownIcon,
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  DashIcon,
  EditIcon,
  PlusIcon,
} from '../icons';
import {
  CHAPTERS,
  CLIENT_CHAPTERS,
  CLIENT_PHASE_LABELS,
  PHASE_END,
  PHASE_LABELS,
  createScene,
} from './scene';
import '../../styles/scrollIntro.css';

interface ScrollIntroProps {
  /** Go to the paste box. `warn` = the visitor picked a later step, so ask them to paste first. */
  onStep: (warn: boolean) => void;
  /** Called once per downward pass when the visitor scrolls to the end of the sequence. */
  onEnd?: () => void;
  /** 'client' tells the same scene from the hiring side (post → brief → answer → approve). */
  variant?: 'freelancer' | 'client';
  /** Client variant: the "Post a job" buttons (first step and the Welcome screen). */
  onPost?: () => void;
}

const COPY = {
  freelancer: {
    chapters: CHAPTERS,
    labels: PHASE_LABELS,
    heading: 'From a messy client message to a clear brief.',
    endLabel: 'Paste your message',
  },
  client: {
    chapters: CLIENT_CHAPTERS,
    labels: CLIENT_PHASE_LABELS,
    heading: 'Post a job. Get back a brief you both agree on.',
    endLabel: 'Post a job',
  },
} as const;

/** Progress (0..1) at which the sequence counts as finished. */
const END_AT = 0.985;
/** Scene seconds played per real second going forward; going back rewinds fast. */
const PLAY_SPEED = 1.15;
const REWIND_SPEED = 9;
/** Ignore further wheel input for this long after a phase step (absorbs trackpad momentum). */
const STEP_LOCK_MS = 900;
/** Wait this long after the splash has gone before the first phase plays by itself. */
const AUTOSTART_DELAY_MS = 500;
/** After a phase has finished playing, move on by itself if the visitor has not scrolled for this long. */
const AUTO_ADVANCE_MS = 600;
const LAST = PHASE_END.length - 1;

/** Scrolling back above this re-arms the end trigger. */
const REARM_AT = 0.9;

const PrintIcon = () => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2" />
    <path d="M6 14h12v7H6z" />
  </svg>
);

/** Landing intro: a sticky 3D scene of the app that plays as the visitor scrolls. */
export function ScrollIntro({ onStep, onEnd, variant = 'freelancer', onPost }: ScrollIntroProps) {
  const copy = COPY[variant];
  const isClient = variant === 'client';
  /** Client CTAs: the first step and Welcome post a job; the rest go to the client's jobs. */
  const post = () => (onPost ?? (() => onStep(false)))();
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const goRef = useRef<(i: number) => void>(() => undefined);
  const [phase, setPhase] = useState(0);
  const onEndRef = useRef(onEnd);
  useEffect(() => {
    onEndRef.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const progress = () => {
      const r = section.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
    };
    // Already past the intro on mount (reload, back nav): don't fire until scrolled back up.
    let armed = progress() < END_AT;
    let prev = progress();
    const onScroll = () => {
      const p = progress();
      if (p < REARM_AT) armed = true;
      else if (armed && p >= END_AT && p > prev) {
        armed = false;
        onEndRef.current?.();
      }
      prev = p;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    if (!section || !sticky) return;
    let scene: ReturnType<typeof createScene>;
    try {
      scene = createScene(sticky);
    } catch {
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cur = 0;
    let target = 0;
    let current = -1;
    let raf = 0;
    let last = 0;
    let lockUntil = 0;

    const fit = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const s = vw < vh ? vw / 1100 : Math.min(vw / 1920, vh / 1080);
      sticky.style.setProperty('--si-scale', String(s));
      // The intro is 100vw wide (scrollbar included); keep right-edge UI clear of the scrollbar.
      const sbw = Math.max(0, vw - document.documentElement.clientWidth);
      sticky.style.setProperty('--si-sbw', `${sbw}px`);
    };
    const vh = () => window.innerHeight;
    const phaseNow = () => {
      const r = section.getBoundingClientRect();
      return Math.min(LAST, Math.max(0, Math.round(-r.top / vh())));
    };
    const pinned = () => {
      const r = section.getBoundingClientRect();
      return r.top <= 2 && r.top >= -LAST * vh() - 2;
    };
    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (reduced) cur = target;
      else if (cur < target) cur = Math.min(target, cur + dt * PLAY_SPEED);
      else if (cur > target) cur = Math.max(target, cur - dt * REWIND_SPEED);
      scene.render(cur);
      if (cur !== target) raf = requestAnimationFrame(tick);
      else {
        last = 0;
        scheduleAuto();
      }
    };
    // Auto-advance: once a phase has played, go to the next one after AUTO_ADVANCE_MS
    // unless the visitor scrolls, swipes or presses a key first. Stops at Welcome.
    let autoTimer = 0;
    const cancelAuto = () => {
      window.clearTimeout(autoTimer);
      autoTimer = 0;
    };
    const scheduleAuto = () => {
      cancelAuto();
      if (reduced || !started || current >= LAST || target !== PHASE_END[current]) return;
      autoTimer = window.setTimeout(() => {
        autoTimer = 0;
        if (!pinned() || document.hidden || phaseNow() !== current || cur !== target) return;
        // Wait while the visitor points at the step card or the timeline.
        if (sticky.querySelector('.si-cap:hover, .si-timeline:hover')) {
          scheduleAuto();
          return;
        }
        go(current + 1);
      }, AUTO_ADVANCE_MS);
    };
    const sync = () => {
      const p = phaseNow();
      if (p !== current) {
        cancelAuto();
        current = p;
        setPhase(p);
        // Phase 0 waits for the autostart; later phases play as soon as they are reached.
        target = p === 0 && !started ? 0 : (PHASE_END[p] ?? 0);
        // Jumped several phases (timeline click, fast scroll): skip straight to the last one.
        const start = PHASE_END[p - 1] ?? 0;
        if (cur < start) cur = start;
        if (!raf) raf = requestAnimationFrame(tick);
      }
    };
    const go = (i: number) => {
      const top = window.scrollY + section.getBoundingClientRect().top + i * vh();
      window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
    };
    goRef.current = go;
    /** One input = one phase. Returns true when the input was used here. */
    const step = (dir: 1 | -1) => {
      cancelAuto();
      const p = phaseNow();
      if (dir < 0 && p === 0) return false;
      if (dir > 0 && p === LAST) {
        onEndRef.current?.();
        return true;
      }
      go(p + dir);
      return true;
    };
    const onWheel = (e: WheelEvent) => {
      if (!pinned() || e.ctrlKey) return;
      if (Date.now() < lockUntil) {
        e.preventDefault();
        return;
      }
      if (Math.abs(e.deltaY) < 4) return;
      if (step(e.deltaY > 0 ? 1 : -1)) {
        e.preventDefault();
        lockUntil = Date.now() + STEP_LOCK_MS;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (!pinned() || e.altKey || e.ctrlKey || e.metaKey) return;
      if (el?.closest('input, textarea, select, [contenteditable="true"]')) return;
      const down = ['ArrowDown', 'PageDown', ' '].includes(e.key) && !e.shiftKey;
      const up = ['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey);
      if ((down || up) && step(down ? 1 : -1)) e.preventDefault();
    };
    let touchY: number | null = null;
    const onTouchStart = (e: TouchEvent) => {
      touchY = pinned() ? (e.touches[0]?.clientY ?? null) : null;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (touchY === null) return;
      const dy = touchY - (e.touches[0]?.clientY ?? touchY);
      const p = phaseNow();
      const leaving = (dy < 0 && p === 0) || (dy > 0 && p === LAST);
      if (!leaving) e.preventDefault();
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (touchY === null) return;
      const dy = touchY - (e.changedTouches[0]?.clientY ?? touchY);
      touchY = null;
      if (Math.abs(dy) > 40) step(dy > 0 ? 1 : -1);
    };
    const onResize = () => {
      fit();
      scene.render(cur);
    };
    // Play the first phase (typing) by itself once the splash has gone.
    let started = false;
    let startTimer = 0;
    const start = () => {
      if (started) return;
      started = true;
      if (current === 0) {
        target = PHASE_END[0] ?? 0;
        if (!raf) raf = requestAnimationFrame(tick);
      }
    };
    const waitForSplash = () => {
      startTimer = window.setTimeout(
        document.querySelector('.splash') ? waitForSplash : start,
        document.querySelector('.splash') ? 150 : AUTOSTART_DELAY_MS,
      );
    };

    fit();
    current = phaseNow();
    setPhase(current);
    cur = target = current === 0 ? 0 : (PHASE_END[current] ?? 0);
    scene.render(cur);
    if (current === 0) waitForSplash();
    else started = true;
    void document.fonts?.ready.then(() => {
      scene.measure();
      scene.render(cur);
    });
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('scroll', sync);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.clearTimeout(startTimer);
      cancelAuto();
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const current = phase <= LAST - 1 ? copy.chapters[phase] : undefined;
  const chapter = phase;

  return (
    <section ref={sectionRef} className="si" aria-labelledby="si-heading" data-scroll-intro="">
      <div ref={stickyRef} className="si-sticky">
        <div className="si-bg" aria-hidden="true">
          <div className="si-glow" data-k="glow" />
          <div className="si-grid" />
          <div className="si-beam" data-k="beam" />
          <div className="si-flash" data-k="flash" />
        </div>
        <div className="si-canvas" aria-hidden="true">
          <div className="si-stage" data-k="stage">
            <div className="si-world" data-k="world">
              <div className="si-win">
                <div className="si-hdr">
                  <Logo size={46} />
                  <div>
                    <div className="si-hdr-name">
                      Brief<b>Ready</b>
                    </div>
                    <div className="si-hdr-sub">Brief generation &amp; a freelancer platform</div>
                  </div>
                  <div className="si-hdr-steps">
                    <span data-k="st1">Paste</span>→<span data-k="st2">Review</span>→
                    <span data-k="st3">Edit</span>→<span data-k="st4">Ask</span>
                  </div>
                </div>

                <div className="si-left">
                  <div className="si-lbl">Client&rsquo;s message</div>
                  <div className="si-box">
                    <div className="si-scanglow" data-k="scanglow" />
                    <div className="si-txt" data-k="txt" />
                    <div className="si-scan" data-k="scan" />
                  </div>
                  <div className="si-cnt" data-k="cnt" />
                  <div className="si-btn" data-k="btn">
                    Review request
                  </div>
                  <div className="si-pill" data-k="pill">
                    <i data-k="pillDot" />
                    Checking every quote…
                  </div>
                </div>

                <div className="si-right" data-k="right">
                  <div className="si-tabs">
                    <span data-k="tabR">Review</span>
                    <span data-k="tabB">Brief</span>
                    <span data-k="tabQ">Questions</span>
                  </div>

                  <div className="si-layer" data-k="layerR">
                    <div className="si-prog">
                      <div className="si-prog-t" data-k="progt" />
                      <div className="si-prog-bar">
                        <i data-k="progi" />
                      </div>
                    </div>
                    <div className="si-chips">
                      <span className="is-all">All 7</span>
                      <span>
                        <i style={{ background: 'var(--color-blue)' }} />
                        Confirmed 3
                      </span>
                      <span>
                        <i style={{ background: 'var(--color-orange)' }} />
                        Unclear 2
                      </span>
                      <span>
                        <i style={{ background: '#d92d20' }} />
                        Missing 2
                      </span>
                    </div>
                    <div className="si-card si-card--m" data-k="cM" style={{ top: 120 }}>
                      <div className="si-row">
                        <span className="si-badge">
                          <DashIcon size={14} /> Missing
                        </span>
                        <span className="si-ti">Exact budget amount not stated</span>
                      </div>
                      <div className="si-ex">Client&rsquo;s exact words</div>
                      <div className="si-q">&ldquo;Budget is affordable&rdquo;</div>
                    </div>
                    <div className="si-card si-card--u" data-k="cU" style={{ top: 280 }}>
                      <div className="si-row">
                        <span className="si-badge">
                          <AlertIcon size={14} /> Unclear
                        </span>
                        <span className="si-ti">Some way to order online</span>
                      </div>
                      <div className="si-ex">Client&rsquo;s exact words</div>
                      <div className="si-q">&ldquo;order online somehow&rdquo;</div>
                    </div>
                    <div className="si-card si-card--c" data-k="cC" style={{ top: 440 }}>
                      <div className="si-row">
                        <span className="si-badge">
                          <CheckIcon size={14} /> Confirmed
                        </span>
                        <span className="si-ti">A website for their mithai shop</span>
                      </div>
                      <div className="si-ex">Client&rsquo;s exact words</div>
                      <div className="si-q">&ldquo;We need a website&rdquo;</div>
                    </div>
                  </div>

                  <div className="si-layer" data-k="layerB">
                    <div className="si-small">Title</div>
                    <div className="si-title" data-k="bTitleBox">
                      <span data-k="bTitle" />
                      <span className="si-icon-btn" data-k="bPencil">
                        <EditIcon size={18} />
                      </span>
                    </div>
                    <p className="si-sum">
                      The client wants a website for their mithai shop in Pune, with a place to show
                      their sweets.
                    </p>
                    <div className="si-h">Deliverables</div>
                    <div className="si-li" style={{ top: 206 }}>
                      A website for their mithai shop
                    </div>
                    <div className="si-li" style={{ top: 254 }}>
                      A page that shows their sweets
                    </div>
                    <div className="si-li si-li--new" data-k="bNew" style={{ top: 302 }}>
                      Online order form <span className="si-tbc">To be confirmed</span>
                    </div>
                    <div className="si-add" style={{ top: 360 }}>
                      <span className="si-input" data-k="bAdd">
                        <span data-k="bAddText" />
                      </span>
                      <span className="si-add-btn" data-k="bAddBtn">
                        <PlusIcon size={16} /> Add
                      </span>
                    </div>
                    <div className="si-h" style={{ top: 436 }}>
                      Checklist
                    </div>
                    <div className="si-chk" style={{ top: 474 }}>
                      <span className="si-box-chk" data-k="bChk">
                        <CheckIcon size={14} />
                      </span>
                      Confirm: exact budget in ₹
                    </div>
                    <div className="si-chk" style={{ top: 522 }}>
                      <span className="si-box-chk" />
                      Confirm: how online orders are paid
                    </div>
                  </div>

                  <div className="si-layer" data-k="layerQ">
                    <div className="si-qhead">
                      Questions to ask the client <span data-k="qCount">2</span>
                    </div>
                    <div className="si-qrow" style={{ top: 52 }}>
                      <b>1</b>
                      <span>How should customers pay for online orders?</span>
                      <em className="si-pr si-pr--h">High</em>
                    </div>
                    <div className="si-qrow" style={{ top: 122 }}>
                      <b>2</b>
                      <span>Which two websites do you like the look of?</span>
                      <em className="si-pr si-pr--m">Medium</em>
                    </div>
                    <div className="si-qrow" data-k="qNew" style={{ top: 192 }}>
                      <b>3</b>
                      <span>Which exact date before Diwali should we launch?</span>
                      <em className="si-pr si-pr--h">High</em>
                    </div>
                    <div className="si-compose" style={{ top: 280 }}>
                      <span className="si-input si-input--wide" data-k="qInput">
                        <span data-k="qText" />
                      </span>
                      <div className="si-prio">
                        <span className="si-pr si-pr--l">Low</span>
                        <span className="si-pr si-pr--m">Medium</span>
                        <span className="si-pr si-pr--h si-pick" data-k="qHigh">
                          High
                        </span>
                        <span className="si-add-btn" data-k="qAddBtn">
                          <PlusIcon size={16} /> Add question
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="si-act" data-k="act">
                    <div className="si-toast" data-k="toast">
                      <span className="si-pdf" />
                      Brief saved as PDF
                      <span className="si-ok">
                        <CheckIcon size={16} />
                      </span>
                    </div>
                    <span className="si-btn2" data-k="copyBtn">
                      <CopyIcon size={18} />
                      <span data-k="copyLbl">Copy questions</span>
                    </span>
                    <span className="si-print" data-k="printBtn">
                      <PrintIcon />
                      Print / Save as PDF
                    </span>
                  </div>
                </div>
              </div>
              <div className="si-ripple" data-k="ripple" />
              <svg className="si-cursor" data-k="cursor" viewBox="0 0 44 56">
                <path
                  d="M4 3 L4 44 L14.5 34 L22 51 L29 48 L21.5 31.5 L36 31.5 Z"
                  fill="#fff"
                  stroke="#14213d"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
          <div className="si-outro" data-k="outro">
            <div className="si-welcome" data-k="welcome" />
            <div className="si-rule" data-k="rule" />
            <div className="si-brand">
              <div className="si-mark" data-k="mark">
                <div className="si-markglow" data-k="markglow" />
                <Logo size={250} />
              </div>
              <div>
                <div className="si-name" data-k="name" />
                <div className="si-tag" data-k="tag">
                  BRIEF GENERATION &amp; WORKFLOW PLATFORM
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="si-hero" data-k="hero">
          <p className="si-eyebrow">BriefReady</p>
          <h2 id="si-heading">{copy.heading}</h2>
        </div>

        {current && (
          <div className="si-cap" key={chapter}>
            <button
              type="button"
              className="si-hint"
              onClick={() => goRef.current(phase + 1)}
              aria-label="Next step of the BriefReady animation"
            >
              <span className="si-hint-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M7 7l5 5 5-5" />
                  <path d="M7 13l5 5 5-5" />
                </svg>
              </span>
              <span className="si-hint-txt">
                <span className="si-hint-wheel">Scroll</span>
                <span className="si-hint-touch">Swipe up</span> to see <b>BriefReady</b> in action
              </span>
            </button>
            <p className="si-cap-n">
              {String(chapter + 1).padStart(2, '0')} /{' '}
              {String(copy.chapters.length).padStart(2, '0')}
            </p>
            <h3>{current.title}</h3>
            <p>{current.text}</p>
            <button
              type="button"
              className={chapter === 0 ? 'btn btn-primary si-cta' : 'btn si-cta'}
              onClick={() => {
                if (!isClient) onStep(chapter > 0);
                else if (chapter === 0) post();
                else onStep(false);
              }}
            >
              {current.label} <ArrowRightIcon />
            </button>
          </div>
        )}

        {phase === LAST && (
          <div className="si-end">
            <button
              type="button"
              className="btn btn-primary si-cta"
              onClick={() => (isClient ? post() : onStep(false))}
            >
              {copy.endLabel} <ArrowRightIcon />
            </button>
          </div>
        )}

        <nav className="si-timeline" aria-label="Intro steps">
          <ol>
            {copy.labels.map((label, i) => (
              <li key={label} className={i === phase ? 'is-on' : i < phase ? 'is-done' : undefined}>
                <button
                  type="button"
                  aria-current={i === phase ? 'step' : undefined}
                  onClick={() => goRef.current(i)}
                >
                  <span className="si-dot" aria-hidden="true" />
                  <span className="si-tl-label">{label}</span>
                </button>
                {i < LAST && (
                  <span className="si-ticks" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>

        <button type="button" className="si-skip" onClick={() => onStep(false)}>
          Skip intro <ArrowDownIcon size={14} />
        </button>
      </div>
    </section>
  );
}
