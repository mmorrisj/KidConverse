import { useCallback, useEffect, useState } from "react";

/** After this long with no taps or typing, the app asks who is using it. */
export const IDLE_LIMIT_MS = 30 * 60_000;

const LAST_ACTIVE_KEY = "studybuddy-last-active";
const CHECK_EVERY_MS = 30_000;
const ACTIVITY_EVENTS = ["pointerdown", "keydown"] as const;

export function isIdle(lastActive: number | null, now: number, limit = IDLE_LIMIT_MS): boolean {
  if (lastActive === null || Number.isNaN(lastActive)) return true;
  return now - lastActive > limit;
}

function readLastActive(): number | null {
  const stored = localStorage.getItem(LAST_ACTIVE_KEY);
  return stored === null ? null : Number(stored);
}

/** Record activity now. Call when a student opens their account. */
export function markActive(): void {
  localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
}

/**
 * Watches for a long quiet spell while `enabled` (a student is signed in).
 * Returns whether it is time to ask who is there, and a function to call
 * once they have answered yes. The time of last activity is kept in
 * localStorage, so closing the tab and coming back later also counts.
 */
export function useIdleCheck(enabled: boolean): { idle: boolean; confirm: () => void } {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setIdle(false);
      return;
    }

    const check = () => {
      if (isIdle(readLastActive(), Date.now())) setIdle(true);
    };
    // Activity only counts while the question is not on screen, so tapping
    // around a pending question cannot dismiss it.
    const onActivity = () => {
      if (isIdle(readLastActive(), Date.now())) setIdle(true);
      else markActive();
    };

    check();
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", check);
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, onActivity, true));
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, onActivity, true));
    };
  }, [enabled]);

  const confirm = useCallback(() => {
    markActive();
    setIdle(false);
  }, []);

  return { idle, confirm };
}
