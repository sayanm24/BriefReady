import { useCallback, useEffect, useRef, useState } from 'react';
import '../styles/splash.css';

const SEEN_KEY = 'briefready:splash-seen';
const FADE_MS = 450;
const FAILSAFE_MS = 6000;

function alreadySeen(): boolean {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

/** Intro video shown once per browser session, over the app while it loads. */
export function Splash() {
  const [phase, setPhase] = useState<'show' | 'fade' | 'gone'>(() =>
    alreadySeen() ? 'gone' : 'show',
  );
  const videoRef = useRef<HTMLVideoElement>(null);

  const finish = useCallback(() => setPhase((p) => (p === 'show' ? 'fade' : p)), []);

  useEffect(() => {
    if (phase === 'gone') return;
    if (phase === 'fade') {
      try {
        sessionStorage.setItem(SEEN_KEY, '1');
      } catch {
        /* private mode: fine to replay */
      }
      const t = window.setTimeout(() => setPhase('gone'), FADE_MS);
      return () => window.clearTimeout(t);
    }
    document.documentElement.style.overflow = 'hidden';
    const failsafe = window.setTimeout(finish, FAILSAFE_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish();
    };
    window.addEventListener('keydown', onKey);
    videoRef.current?.play().catch(finish); // autoplay blocked → skip
    return () => {
      window.clearTimeout(failsafe);
      window.removeEventListener('keydown', onKey);
    };
  }, [phase, finish]);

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
      <video
        ref={videoRef}
        className="splash__video"
        src="/splash.webm"
        muted
        playsInline
        autoPlay
        preload="auto"
        onEnded={finish}
        onError={finish}
        aria-hidden="true"
      />
      <span className="splash__skip">Click to skip</span>
    </div>
  );
}
