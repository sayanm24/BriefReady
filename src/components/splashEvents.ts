export const SPLASH_EVENT = 'briefready:splash';

/** Replay the intro splash (the Splash component listens for this event). */
export function playSplash() {
  window.dispatchEvent(new CustomEvent(SPLASH_EVENT));
}
