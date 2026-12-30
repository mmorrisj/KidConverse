import { createHash, timingSafeEqual } from "crypto";

/**
 * Parent PIN for sign-up, profile edits and the parent overview. One PIN for the household, set with the
 * PARENT_PIN environment variable. When it is not set, edits need no PIN.
 * Wrong tries share one household-wide counter, kept in memory (single-instance
 * deployment, like rateLimit.ts). It is one counter on purpose: anything the
 * caller can vary, such as a profile id, would hand out fresh guesses.
 */

export const MAX_WRONG_ATTEMPTS = 5;
const LOCK_WINDOW_MS = 15 * 60_000;

export type PinResult = "ok" | "wrong" | "locked";

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

export function createParentPinGuard(
  configuredPin: string | undefined,
  now: () => number = Date.now,
) {
  const pin = configuredPin?.trim() || undefined;
  let tries: { count: number; windowStart: number } | null = null;

  return {
    required: pin !== undefined,

    check(candidate: unknown): PinResult {
      if (pin === undefined) return "ok";

      if (tries && now() - tries.windowStart > LOCK_WINDOW_MS) tries = null;
      if (tries && tries.count >= MAX_WRONG_ATTEMPTS) return "locked";

      const matches =
        typeof candidate === "string" &&
        timingSafeEqual(digest(candidate.trim()), digest(pin));
      if (matches) {
        tries = null;
        return "ok";
      }

      if (tries) tries.count++;
      else tries = { count: 1, windowStart: now() };
      return "wrong";
    },
  };
}

export const parentPinGuard = createParentPinGuard(process.env.PARENT_PIN);
