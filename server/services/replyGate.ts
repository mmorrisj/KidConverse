import type { ModerationResult } from "./moderation";

/**
 * Holds a streamed tutor reply back until moderation has seen it. Text is
 * checked a few sentences at a time, always together with what came before,
 * and each part is released only once it passes. After a flag nothing more
 * is released.
 */
const MIN_CHECK_CHARS = 150;
const MODERATION_WINDOW = 10_000; // moderateText reads at most this much
// The most text one check may release. Smaller than the window, so every
// released character has been checked, along with some of what came before it.
const MAX_STEP = 5_000;

/** Index just past the last finished sentence or line, or 0. */
function lastBoundary(text: string): number {
  let end = 0;
  for (const match of Array.from(text.matchAll(/[.!?](?=\s)|\n/g))) end = match.index! + 1;
  return end;
}

export function createReplyGate(
  moderate: (text: string) => Promise<ModerationResult>,
  release: (chunk: string) => void,
) {
  let full = "";
  let released = 0;
  let stopped = false;
  let verdict: ModerationResult = { flagged: false, categories: [] };
  let checking: Promise<void> | null = null;

  const checkUpTo = async (target: number) => {
    while (!stopped && released < target) await checkStep(Math.min(target, released + MAX_STEP));
  };

  const checkStep = async (end: number) => {
    const result = await moderate(full.slice(Math.max(0, end - MODERATION_WINDOW), end));
    if (result.flagged) {
      verdict = result;
      stopped = true;
    }
    if (stopped) return;
    const chunk = full.slice(released, end);
    released = end;
    if (chunk) release(chunk);
  };

  const checkFinishedSentences = async () => {
    while (!stopped) {
      const end = released + lastBoundary(full.slice(released));
      if (end - released < MIN_CHECK_CHARS) return;
      await checkUpTo(end);
    }
  };

  return {
    push(chunk: string) {
      full += chunk;
      if (stopped || checking) return;
      checking = checkFinishedSentences()
        .catch((error) => console.error("Reply check failed:", error)) // finish() checks again
        .finally(() => {
          checking = null;
        });
    },

    /** Checks and releases whatever is left. Resolves with the verdict on the whole reply. */
    async finish(): Promise<ModerationResult> {
      while (checking) await checking;
      await checkUpTo(full.length);
      return verdict;
    },

    /** Release nothing more, for example because the connection has been closed. */
    cancel() {
      stopped = true;
    },

    get text() {
      return full;
    },
  };
}
