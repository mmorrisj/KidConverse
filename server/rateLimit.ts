/**
 * In-memory per-user rate limiting. Single-instance deployment (one Docker
 * container on the Pi), so no shared store is needed. Limits protect against
 * a kid mashing send and against runaway OpenAI API costs.
 */

interface UserWindow {
  minuteStart: number;
  minuteCount: number;
  dayKey: string;
  dayCount: number;
}

const windows = new Map<string, UserWindow>();

const PER_MINUTE_LIMIT = 10;
const PER_DAY_LIMIT = 200;

/** Today in the server's time zone (TZ), so the daily limit resets at midnight at home, not in UTC. */
export function todayKey(now = new Date()): string {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export function checkRateLimit(userKey: string): {
  allowed: boolean;
  reason?: string;
} {
  const now = Date.now();
  const day = todayKey();
  let win = windows.get(userKey);

  if (!win || win.dayKey !== day) {
    win = { minuteStart: now, minuteCount: 0, dayKey: day, dayCount: 0 };
    windows.set(userKey, win);
  }

  if (now - win.minuteStart >= 60_000) {
    win.minuteStart = now;
    win.minuteCount = 0;
  }

  if (win.dayCount >= PER_DAY_LIMIT) {
    return {
      allowed: false,
      reason:
        "Wow, you've done a LOT of studying today! StudyBuddy needs to rest until tomorrow. Great work today!",
    };
  }

  if (win.minuteCount >= PER_MINUTE_LIMIT) {
    return {
      allowed: false,
      reason:
        "Whoa, slow down a little! Take a minute to think, then try again.",
    };
  }

  win.minuteCount++;
  win.dayCount++;
  return { allowed: true };
}
