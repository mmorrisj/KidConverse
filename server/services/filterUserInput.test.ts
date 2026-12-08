import { beforeAll, describe, expect, it } from "vitest";

// openai.ts constructs its client at import time, which requires a key.
let filterUserInput: (typeof import("./openai"))["filterUserInput"];

beforeAll(async () => {
  process.env.OPENAI_API_KEY ??= "test-key";
  ({ filterUserInput } = await import("./openai"));
});

describe("filterUserInput", () => {
  it("accepts a one-character answer to a tutor question", () => {
    expect(filterUserInput("4").isValid).toBe(true);
    expect(filterUserInput("b").isValid).toBe(true);
  });

  it("accepts an ordinary question", () => {
    expect(filterUserInput("What is 7 times 6?").isValid).toBe(true);
  });

  it("rejects empty and whitespace-only messages", () => {
    expect(filterUserInput("").isValid).toBe(false);
    expect(filterUserInput("   ").isValid).toBe(false);
  });

  it("rejects messages over 4000 characters", () => {
    expect(filterUserInput("a".repeat(4001)).isValid).toBe(false);
  });
});
