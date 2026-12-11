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
import { CHAPTERS, T, chapterAt, createScene } from './scene';
import '../../styles/scrollIntro.css';

interface ScrollIntroProps {
  /** Go to the paste box. `warn` = the visitor picked a later step, so ask them to paste first. */
  onStep: (warn: boolean) => void;
  /** Called once per downward pass when the visitor scrolls to the end of the sequence. */
  onEnd?: () => void;
}

/** Progress (0..1) at which the sequence counts as finished. */
const END_AT = 0.985;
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
export function ScrollIntro({ onStep, onEnd }: ScrollIntroProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const [chapter, setChapter] = useState(-1);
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
    let raf = 0;
    let lastChapter = -2;
    let visible = true;

    const fit = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const s = vw < vh ? vw / 1100 : Math.min(vw / 1920, vh / 1080);
      sticky.style.setProperty('--si-scale', String(s));
      // The intro is 100vw wide (scrollbar included); keep right-edge UI clear of the scrollbar.
      const sbw = Math.max(0, vw - document.documentElement.clientWidth);
      sticky.style.setProperty('--si-sbw', `${sbw}px`);
    };
    const read = () => {
      const r = section.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      target = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) * T : 0;
    };
    const draw = () => {
      scene.render(cur);
      const ch = chapterAt(cur);
      if (ch !== lastChapter) {
        lastChapter = ch;
        setChapter(ch);
      }
    };
    const frame = () => {
      raf = 0;
      read();
      const d = target - cur;
      cur = reduced || Math.abs(d) < 0.002 ? target : cur + d * 0.12;
      draw();
      if (visible && cur !== target) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      kick();
    });
    io.observe(section);
    const onResize = () => {
      fit();
      kick();
    };
    fit();
    read();
    cur = target;
    draw();
    void document.fonts?.ready.then(() => {
      scene.measure();
      draw();
    });
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      io.disconnect();
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', onResize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const current = CHAPTERS[chapter];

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
          <h2 id="si-heading">From a messy client message to a clear brief.</h2>
          <p className="si-scroll">
            Scroll to see how it works <ArrowDownIcon size={16} />
          </p>
        </div>

        {current && (
          <div className="si-cap" key={chapter}>
            <p className="si-cap-n">
              {String(chapter + 1).padStart(2, '0')} / {String(CHAPTERS.length).padStart(2, '0')}
            </p>
            <h3>{current.title}</h3>
            <p>{current.text}</p>
            <button
              type="button"
              className={chapter === 0 ? 'btn btn-primary si-cta' : 'btn si-cta'}
              onClick={() => onStep(chapter > 0)}
            >
              {current.label} <ArrowRightIcon />
            </button>
          </div>
        )}

        {chapter === CHAPTERS.length && (
          <div className="si-end">
            <button type="button" className="btn btn-primary si-cta" onClick={() => onStep(false)}>
              Paste your message <ArrowRightIcon />
            </button>
          </div>
        )}

        <button type="button" className="si-skip" onClick={() => onStep(false)}>
          Skip intro <ArrowDownIcon size={14} />
        </button>
      </div>
    </section>
  );
}
