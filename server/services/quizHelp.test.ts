import { beforeAll, describe, expect, it } from "vitest";
import type { User } from "@shared/schema";

// openai.ts constructs its client at import time, which requires a key.
let createPersonalizedSystemPrompt: (typeof import("./openai"))["createPersonalizedSystemPrompt"];

beforeAll(async () => {
  process.env.OPENAI_API_KEY ??= "test-key";
  ({ createPersonalizedSystemPrompt } = await import("./openai"));
});

const user = { id: "u1", name: "Evelyn", grade: "4" } as User;

describe("quiz help mode in the system prompt", () => {
  it("is absent when no quiz context is given", () => {
    expect(createPersonalizedSystemPrompt(user)).not.toContain("QUIZ HELP MODE");
    expect(createPersonalizedSystemPrompt(user, "- 4.NS.1 (recent mastery 50%)")).not.toContain(
      "QUIZ HELP MODE",
    );
  });

  it("embeds the quiz question and the never-reveal rule when context is given", () => {
    const prompt = createPersonalizedSystemPrompt(
      user,
      undefined,
      "Quiz question the student is looking at: What is 91 divided by 7?",
    );
    expect(prompt).toContain("QUIZ HELP MODE");
    expect(prompt).toContain("What is 91 divided by 7?");
    expect(prompt).toContain("NEVER say or hint which answer");
    expect(prompt).toContain("check that your reply does not state it");
    // The ordinary tutoring rules must still be present.
    expect(prompt).toContain("HOW TO TUTOR");
  });
});
