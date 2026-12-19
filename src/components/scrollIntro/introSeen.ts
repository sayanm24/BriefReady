// The scroll intro plays once per browser, and never for a signed-in account.
// "Replay intro" in the home footer brings it back on demand.

const KEY = 'briefready.introSeen';
export const REPLAY_INTRO_EVENT = 'briefready:replay-intro';

export function introSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    // Storage blocked (private mode): show it, since it cannot be remembered.
    return false;
  }
}

/** Called once the intro has been shown (watched, skipped or scrolled past). */
export function markIntroSeen(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // Storage blocked: the intro shows again next time; nothing else breaks.
  }
}

/** Footer "Replay intro": show it again now, from the top. */
export function replayIntro(): void {
  window.dispatchEvent(new Event(REPLAY_INTRO_EVENT));
}
