import { useCallback, useEffect, useId, useState } from 'react';
import '../styles/splash.css';
import { SPLASH_EVENT } from './splashEvents';

const FADE_MS = 450;
const ANIM_MS = 2600;
const REDUCED_MS = 600;
const FAILSAFE_MS = 6000;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const SEEN_KEY = 'br-splash-seen';

function splashSeen() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markSplashSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* storage blocked: the splash may replay, which is harmless */
  }
}

/** Logo loading animation, played once per browser session (the Replay intro button replays it). */
export function Splash() {
  const [phase, setPhase] = useState<'show' | 'fade' | 'gone'>(() => {
    return splashSeen() ? 'gone' : 'show';
  });
  // Marked after mount (not in the initialiser) so StrictMode's double render cannot skip it.
  useEffect(markSplashSeen, []);
  const [runId, setRunId] = useState(0);
  // Gradient ids must be unique per page, or they would clash with the header logo.
  const id = useId();
  const body = `${id}-splash-body`;
  const tick = `${id}-splash-tick`;

  const finish = useCallback(() => setPhase((p) => (p === 'show' ? 'fade' : p)), []);

  useEffect(() => {
    const onReplay = () => {
      setRunId((n) => n + 1);
      setPhase('show');
    };
    window.addEventListener(SPLASH_EVENT, onReplay);
    return () => window.removeEventListener(SPLASH_EVENT, onReplay);
  }, []);

  useEffect(() => {
    if (phase === 'gone') return;
    if (phase === 'fade') {
      const t = window.setTimeout(() => setPhase('gone'), prefersReducedMotion() ? 0 : FADE_MS);
      return () => window.clearTimeout(t);
    }
    document.documentElement.style.overflow = 'hidden';
    const done = window.setTimeout(finish, prefersReducedMotion() ? REDUCED_MS : ANIM_MS);
    const failsafe = window.setTimeout(finish, FAILSAFE_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(done);
      window.clearTimeout(failsafe);
      window.removeEventListener('keydown', onKey);
    };
  }, [phase, runId, finish]);

  useEffect(() => {
    if (phase === 'show') return;
    const root = document.documentElement.style;
    root.overflow = '';
    root.background = ''; // set to the splash colour by index.html before JS loads
  }, [phase]);

  if (phase === 'gone') return null;

  return (
    <div
      className={`splash${phase === 'fade' ? ' splash--fade' : ''}`}
      role="presentation"
      onClick={finish}
    >
      {/* key restarts the CSS animations when the splash is replayed mid-run */}
      <div key={runId} className="splash__stage" aria-hidden="true">
        <svg
          className="splash__mark"
          width="160"
          height="160"
          viewBox="0 0 48 48"
          focusable="false"
        >
          <defs>
            <linearGradient id={body} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#3b7bf6" />
              <stop offset="1" stopColor="#1f4fd8" />
            </linearGradient>
            <linearGradient id={tick} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#1f4fd8" />
              <stop offset="1" stopColor="#22c3e6" />
            </linearGradient>
          </defs>
          <path
            className="splash__body"
            d="M9 6h17a9.5 9.5 0 0 1 6 16.8A10.5 10.5 0 0 1 27.5 42H9z"
            fill={`url(#${body})`}
          />
          <rect
            className="splash__page"
            x="14"
            y="10"
            width="17"
            height="21"
            rx="2.5"
            fill="#ffffff"
          />
          <g stroke="#9db6f6" strokeWidth="2" strokeLinecap="round" fill="none">
            <path className="splash__line splash__line--1" d="M18 15h9" pathLength={1} />
            <path className="splash__line splash__line--2" d="M18 19h9" pathLength={1} />
            <path className="splash__line splash__line--3" d="M18 23h5" pathLength={1} />
          </g>
          <path
            className="splash__tick"
            d="M17 29.5l6 6 15-17"
            pathLength={1}
            fill="none"
            stroke={`url(#${tick})`}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <p className="splash__wordmark">
          <span className="splash__brief">Brief</span>
          <span className="splash__ready">Ready</span>
        </p>
      </div>
      <span className="splash__skip">Click to skip</span>
    </div>
  );
}
