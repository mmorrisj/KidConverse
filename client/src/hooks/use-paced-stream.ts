import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Smooths a streamed AI reply into a steady typewriter reveal.
 *
 * Fast models (gpt-5.x) tend to pause while reasoning and then emit the whole
 * reply in well under a second, which reads as "everything at once" even
 * though the server and proxy stream chunk-by-chunk. This hook buffers the
 * incoming text and reveals it at a fixed rate, speeding up when the backlog
 * is large so long replies never lag more than MAX_LAG_SECONDS behind.
 */
const CHARS_PER_SECOND = 90;
const MAX_LAG_SECONDS = 4;

export function usePacedStream() {
  const [displayed, setDisplayed] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);

  const target = useRef("");
  const shown = useRef(0); // fractional char count revealed so far
  const streamDone = useRef(true);
  const rafId = useRef<number | null>(null);
  const lastTick = useRef<number | null>(null);
  const finishResolvers = useRef<Array<() => void>>([]);

  const stop = () => {
    if (rafId.current !== null) cancelAnimationFrame(rafId.current);
    rafId.current = null;
    lastTick.current = null;
  };

  const finish = () => {
    stop();
    setDisplayed("");
    setIsStreaming(false);
    const resolvers = finishResolvers.current;
    finishResolvers.current = [];
    resolvers.forEach((r) => r());
  };

  const step = (now: number) => {
    const dt = lastTick.current === null ? 0 : (now - lastTick.current) / 1000;
    lastTick.current = now;

    const total = target.current.length;
    const backlog = total - shown.current;
    if (backlog > 0) {
      const rate = Math.max(CHARS_PER_SECOND, backlog / MAX_LAG_SECONDS);
      shown.current = Math.min(total, shown.current + rate * dt);
      setDisplayed(target.current.slice(0, Math.floor(shown.current)));
    }

    if (streamDone.current && shown.current >= total) {
      finish();
    } else {
      rafId.current = requestAnimationFrame(step);
    }
  };

  const ensureRunning = () => {
    if (rafId.current === null) rafId.current = requestAnimationFrame(step);
  };

  /**
   * Mirror of the MessageInput `onStreamingUpdate` contract:
   *   update('', true)        -> stream started
   *   update(content, true)   -> new cumulative content
   *   update('', false)       -> stream ended; resolves once the reveal has
   *                              caught up (or immediately if nothing to show)
   */
  const update = useCallback((content: string, streaming: boolean): Promise<void> => {
    if (streaming) {
      if (streamDone.current) {
        // new stream
        target.current = "";
        shown.current = 0;
        streamDone.current = false;
        setDisplayed("");
        setIsStreaming(true);
      }
      if (content.length > target.current.length) target.current = content;
      ensureRunning();
      return Promise.resolve();
    }

    streamDone.current = true;
    if (shown.current >= target.current.length) {
      finish();
      return Promise.resolve();
    }
    ensureRunning();
    return new Promise((resolve) => finishResolvers.current.push(resolve));
  }, []);

  /** Abandon any in-flight reveal immediately (e.g. user switched chats). */
  const reset = useCallback(() => {
    target.current = "";
    shown.current = 0;
    streamDone.current = true;
    finish();
  }, []);

  useEffect(() => stop, []);

  return { displayed, isStreaming, update, reset };
}
