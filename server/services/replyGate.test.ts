import { describe, expect, it } from "vitest";
import { createReplyGate } from "./replyGate";

const tick = () => new Promise((r) => setTimeout(r, 0));
const moderate = async (text: string) => {
  await tick();
  return text.includes("BAD") ? { flagged: true, categories: ["violence"] } : { flagged: false, categories: [] };
};
const sentence = "This is a perfectly ordinary sentence about fractions and pizza slices. ";

async function run(parts: string[]) {
  const shown: string[] = [];
  const gate = createReplyGate(moderate, (c) => shown.push(c));
  for (const part of parts) {
    gate.push(part);
    await tick();
  }
  const verdict = await gate.finish();
  return { shown: shown.join(""), pieces: shown.length, verdict, text: gate.text };
}

describe("createReplyGate", () => {
  it("releases a clean reply completely, in more than one piece", async () => {
    const reply = sentence.repeat(12);
    const result = await run(reply.match(/.{1,20}/g)!);
    expect(result.shown).toBe(reply);
    expect(result.pieces).toBeGreaterThan(1);
    expect(result.verdict.flagged).toBe(false);
  });

  it("never shows a short flagged reply", async () => {
    const result = await run(["This is ", "BAD", " advice."]);
    expect(result.shown).toBe("");
    expect(result.verdict).toEqual({ flagged: true, categories: ["violence"] });
  });

  it("stops before the flagged part of a longer reply", async () => {
    const result = await run([...Array(6).fill(sentence), "Now BAD things. ", ...Array(6).fill(sentence)]);
    expect(result.shown).not.toContain("BAD");
    expect(sentence.repeat(6).startsWith(result.shown)).toBe(true);
    expect(result.verdict.flagged).toBe(true);
  });

  it("checks every part of a very long reply without sentence breaks", async () => {
    const checked: string[] = [];
    const shown: string[] = [];
    const gate = createReplyGate(async (text) => {
      expect(text.length).toBeLessThanOrEqual(10_000);
      checked.push(text);
      return moderate(text);
    }, (c) => shown.push(c));
    gate.push("BAD " + "x".repeat(12_000));
    expect((await gate.finish()).flagged).toBe(true);
    expect(checked[0]).toContain("BAD");
    expect(shown).toEqual([]);
  });

  it("releases nothing after it is cancelled", async () => {
    const shown: string[] = [];
    const gate = createReplyGate(moderate, (c) => shown.push(c));
    gate.push(sentence.repeat(4));
    gate.cancel();
    await gate.finish();
    expect(shown).toEqual([]);
  });
});
