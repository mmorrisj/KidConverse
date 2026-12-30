import { describe, expect, it } from "vitest";
import { buildMcq, type McqDraft, type McqItem } from "./mcq";

const draft = (over: Partial<McqDraft> = {}): McqDraft => ({
  question: "Six cans cost $9. What do 10 cans cost?",
  correct_option: "$15",
  wrong_options: ["$12", "$18", "$24"],
  explanation: "Each can costs $1.50, so 10 cans cost $15.",
  ...over,
});

describe("buildMcq", () => {
  it("spreads the right answer evenly over A to D and always keys it correctly", () => {
    const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
    for (let i = 0; i < 4000; i++) {
      const item = buildMcq(draft()) as McqItem;
      counts[item.correct_answer]++;
      expect(item.options["ABCD".indexOf(item.correct_answer)]).toBe(`${item.correct_answer}) $15`);
      expect(item.options.map((o) => o.slice(0, 3))).toEqual(["A) ", "B) ", "C) ", "D) "]);
    }
    for (const n of Object.values(counts)) {
      expect(n).toBeGreaterThan(800);
      expect(n).toBeLessThan(1200);
    }
  });

  it("drops letters the model added anyway", () => {
    const item = buildMcq(draft({ correct_option: "A) $15", wrong_options: ["B) $12", "(C) $18", "D. $24"] })) as McqItem;
    expect(item.options.map((o) => o.slice(3)).sort()).toEqual(["$12", "$15", "$18", "$24"]);
  });

  it.each([
    [{ wrong_options: ["$12", "$18"] }, "wrong option count"],
    [{ wrong_options: ["$12", "$12", "$24"] }, "repeated option"],
    [{ wrong_options: ["$12", "$18", "All of the above"] }, "text depends on option order"],
    [{ explanation: "Option B forgets to divide." }, "text depends on option order"],
    [{ explanation: "A uses a semicolon. B misplaces the comma, C creates a comma splice." }, "text depends on option order"],
  ])("refuses %j", (over, problem) => {
    expect(buildMcq(draft(over as Partial<McqDraft>))).toEqual({ problem });
  });

  it.each([
    "A gas expands to fill its container.",
    "A triangle has three sides, so the angles add to 180 degrees.",
    "Point P moves to P′(-1, -1).",
    "The answer is 15 because each can costs $1.50.",
    "Both processes release energy.",
  ])("accepts an ordinary explanation: %s", (explanation) => {
    expect(buildMcq(draft({ explanation }))).not.toHaveProperty("problem");
  });
});
