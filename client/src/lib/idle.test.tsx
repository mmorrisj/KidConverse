import { describe, expect, it } from "vitest";
import { IDLE_LIMIT_MS, isIdle } from "./idle";

describe("isIdle", () => {
  const now = 1_000_000_000;

  it("is not idle right after activity", () => {
    expect(isIdle(now - 1000, now)).toBe(false);
  });

  it("is not idle exactly at the limit", () => {
    expect(isIdle(now - IDLE_LIMIT_MS, now)).toBe(false);
  });

  it("is idle once the limit has passed", () => {
    expect(isIdle(now - IDLE_LIMIT_MS - 1, now)).toBe(true);
  });

  it("is idle when there is no record of activity", () => {
    expect(isIdle(null, now)).toBe(true);
    expect(isIdle(Number.NaN, now)).toBe(true);
  });
});
