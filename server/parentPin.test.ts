import { describe, expect, it } from "vitest";
import { createParentPinGuard, MAX_WRONG_ATTEMPTS } from "./parentPin";

describe("parent PIN guard", () => {
  it("lets every edit through when no PIN is configured", () => {
    const guard = createParentPinGuard(undefined);
    expect(guard.required).toBe(false);
    expect(guard.check("user-1", undefined)).toBe("ok");
  });

  it("treats a blank PIN setting as not configured", () => {
    expect(createParentPinGuard("   ").required).toBe(false);
  });

  it("accepts the right PIN and refuses a wrong or missing one", () => {
    const guard = createParentPinGuard("4821");
    expect(guard.required).toBe(true);
    expect(guard.check("user-1", "4821")).toBe("ok");
    expect(guard.check("user-1", "0000")).toBe("wrong");
    expect(guard.check("user-1", undefined)).toBe("wrong");
    expect(guard.check("user-1", 4821)).toBe("wrong");
  });

  it("locks a profile after too many wrong tries, even for the right PIN", () => {
    let now = 0;
    const guard = createParentPinGuard("4821", () => now);
    for (let i = 0; i < MAX_WRONG_ATTEMPTS; i++) {
      expect(guard.check("user-1", "0000")).toBe("wrong");
    }
    expect(guard.check("user-1", "4821")).toBe("locked");
    // Other profiles are not affected.
    expect(guard.check("user-2", "4821")).toBe("ok");
    // The lock ends after the window.
    now += 15 * 60_000 + 1;
    expect(guard.check("user-1", "4821")).toBe("ok");
  });

  it("clears the wrong-try count after a correct PIN", () => {
    const guard = createParentPinGuard("4821");
    for (let i = 0; i < MAX_WRONG_ATTEMPTS - 1; i++) guard.check("user-1", "0000");
    expect(guard.check("user-1", "4821")).toBe("ok");
    for (let i = 0; i < MAX_WRONG_ATTEMPTS - 1; i++) {
      expect(guard.check("user-1", "0000")).toBe("wrong");
    }
  });
});
