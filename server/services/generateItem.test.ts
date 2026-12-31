import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => {
  process.env.OPENAI_API_KEY = "test-key";
  return { items: [] as unknown[], reviews: [] as unknown[], prompts: [] as string[] };
});
// Questions and reviews are handed out in order; a review that is an Error is thrown.
vi.mock("openai", () => ({
  default: class {
    chat = {
      completions: {
        create: async (body: any) => {
          const kind = body.response_format.json_schema.name;
          const next = kind === "question_review" ? (fake.reviews.shift() ?? {}) : fake.items.shift();
          if (kind !== "question_review") fake.prompts.push(body.messages.map((m: any) => m.content).join("\n"));
          if (next instanceof Error) throw next;
          return { choices: [{ message: { content: JSON.stringify(next) } }] };
        },
      },
    };
  },
}));

import { generateAssessmentItem } from "./openai";

const fib = (question: string, answer: string) => ({ question, correct_answers: [answer], explanation: "" });
const GOOD = { gives_away_answer: false, beyond_standard: false };
const ask = (standardId = "6.PFA.4", avoid: string[] = []) =>
  generateAssessmentItem({
    standardId, subject: "mathematics", description: "Represent an inequality", itemType: "FIB", difficulty: "medium", grade: "6", avoid,
  });

beforeEach(() => {
  fake.items.length = fake.reviews.length = fake.prompts.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("generateAssessmentItem", () => {
  it("writes again when the answer goes past the standard, and says why", async () => {
    fake.items.push(fib("Cards: __blank__", "18 + 3x >= 45"), fib("Riders: __blank__", "h >= 48"));
    fake.reviews.push(GOOD);
    expect(await ask()).toMatchObject({ question: "Riders: __blank__", reviewed: true });
    expect(fake.prompts[0]).toContain("Limit for this standard");
    expect(fake.prompts[1]).toContain("beyond the standard");
  });

  it("writes again instead of returning a question that cannot be saved", async () => {
    fake.items.push(fib("What is \u0000{1}{2}? __blank__", "x > 1"), fib("Fine __blank__", "x > 2"));
    fake.reviews.push(GOOD);
    expect((await ask()).question).toBe("Fine __blank__");
    expect(fake.prompts[1]).toContain("broken characters");
  });

  it("writes again when the review objects", async () => {
    fake.items.push(fib("First __blank__", "x > 1"), fib("Second __blank__", "x > 2"), fib("Third __blank__", "x > 3"));
    fake.reviews.push({ ...GOOD, gives_away_answer: true }, { ...GOOD, beyond_standard: true }, GOOD);
    expect(await ask()).toMatchObject({ question: "Third __blank__", reviewed: true });
    expect(fake.prompts[1]).toContain("gives away its own answer");
  });

  it("writes again when it repeats an earlier question", async () => {
    const old = "Seven identical notebooks cost $56 in all. What is the cost, in dollars, of one notebook? __blank__";
    fake.items.push(fib(old.replace("56", "42"), "6"), fib("Marbles __blank__", "35"));
    fake.reviews.push(GOOD, GOOD);
    expect((await ask("6.PFA.3", [old])).question).toBe("Marbles __blank__");
  });

  it("uses an imperfect question over none, but never one past the stated limit", async () => {
    for (let i = 1; i <= 3; i++) {
      fake.items.push(fib(`Try ${i} __blank__`, "x > 1"));
      fake.reviews.push({ ...GOOD, gives_away_answer: true });
    }
    expect(await ask()).toMatchObject({ question: "Try 3 __blank__", reviewed: false });

    for (let i = 1; i <= 3; i++) fake.items.push(fib("Cards __blank__", "3x + 18 >= 45"));
    await expect(ask()).rejects.toThrow(/beyond the standard/);
  });

  it("still gives a question when the review cannot be made", async () => {
    fake.items.push(fib("Only __blank__", "x > 1"));
    fake.reviews.push(new Error("timeout"));
    expect(await ask()).toMatchObject({ question: "Only __blank__", reviewed: false });
  });
});
