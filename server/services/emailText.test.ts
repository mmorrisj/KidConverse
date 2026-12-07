import { describe, it, expect } from "vitest";
import { messageTextForEmail } from "./emailText";

const bar = '```visual\n{"type":"fraction_bar","numerator":3,"denominator":4}\n```';

describe("messageTextForEmail", () => {
  it("describes a picture in a tutor message", () => {
    expect(messageTextForEmail({ role: "assistant", content: `Look:\n${bar}\nHow many?` })).toBe(
      "Look:\n[picture: Fraction bar: 3 of 4 equal parts shaded]\nHow many?",
    );
  });
  it("never rewrites what the child typed", () => {
    const typed = "```visual\nI want to hurt myself";
    expect(messageTextForEmail({ role: "user", content: typed })).toBe(typed);
    const closed = "hello\n```visual\nsecret text here\n```\nbye";
    expect(messageTextForEmail({ role: "user", content: closed })).toBe(closed);
  });
  it("keeps the text around a broken picture in a tutor message", () => {
    expect(messageTextForEmail({ role: "assistant", content: "A\n```visual\n{oops\n\nStill here" })).toBe(
      "A\n[picture]\n\nStill here",
    );
  });
});
