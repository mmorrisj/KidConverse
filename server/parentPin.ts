import { createHash, timingSafeEqual } from "crypto";

/**
 * Parent PIN for profile edits. One PIN for the household, set with the
 * PARENT_PIN environment variable. When it is not set, edits need no PIN.
 * Wrong tries are counted per profile in memory (single-instance deployment,
 * like rateLimit.ts) so the PIN cannot be guessed by trying them all.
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
  const wrongTries = new Map<string, { count: number; windowStart: number }>();

  return {
    required: pin !== undefined,

    check(profileId: string, candidate: unknown): PinResult {
      if (pin === undefined) return "ok";

      let tries = wrongTries.get(profileId);
      if (tries && now() - tries.windowStart > LOCK_WINDOW_MS) {
        wrongTries.delete(profileId);
        tries = undefined;
      }
      if (tries && tries.count >= MAX_WRONG_ATTEMPTS) return "locked";

      const matches =
        typeof candidate === "string" &&
        timingSafeEqual(digest(candidate.trim()), digest(pin));
      if (matches) {
        wrongTries.delete(profileId);
        return "ok";
      }

      if (tries) tries.count++;
      else wrongTries.set(profileId, { count: 1, windowStart: now() });
      return "wrong";
    },
  };
}

export const parentPinGuard = createParentPinGuard(process.env.PARENT_PIN);
