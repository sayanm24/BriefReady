import { useCallback, useEffect, useRef, useState } from 'react';
import '../styles/splash.css';
import { SPLASH_EVENT } from './splashEvents';

const FADE_MS = 450;
const FAILSAFE_MS = 6000;

/** Intro video shown over the app on every load. Its navy background is baked into the video. */
export function Splash() {
  const [phase, setPhase] = useState<'show' | 'fade' | 'gone'>('show');
  const [runId, setRunId] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);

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
      const t = window.setTimeout(() => setPhase('gone'), FADE_MS);
      return () => window.clearTimeout(t);
    }
    document.documentElement.style.overflow = 'hidden';
    const failsafe = window.setTimeout(finish, FAILSAFE_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish();
    };
    window.addEventListener('keydown', onKey);
    const v = videoRef.current;
    if (v) {
      v.currentTime = 0;
      v.play().catch(finish); // autoplay blocked → skip
    }
    return () => {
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
      <video
        key={runId}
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
