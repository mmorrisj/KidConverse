import { describe, expect, it } from "vitest";
import { exceedsLimit, hasControlCharacters, questionText, standardLimit, tooSimilar } from "./questionQuality";

describe("exceedsLimit", () => {
  it("rejects a grade 6 inequality that needs a calculation", () => {
    for (const answer of ["18 + 3x >= 45", "3x + 18 ≥ 45", "$4x + 12 \\le 60$", "x - 5 > 10", "5n < 20", "x/2 > 4", "3 \\cdot x > 9"]) {
      expect(exceedsLimit("6.PFA.4", [answer]), answer).toBe(true);
    }
  });

  it("allows a variable compared with a number", () => {
    for (const answer of ["x > 5", "$x \\geq 48$", "-5 > x", "n <= 2.5", "h ≥ 1/2", "x > 5, with an open circle at 5", "a closed circle"]) {
      expect(exceedsLimit("6.PFA.4", [answer]), answer).toBe(false);
    }
  });

  it("leaves other standards alone", () => {
    expect(exceedsLimit("7.PFA.4", ["3x + 18 >= 45"])).toBe(false);
    expect(standardLimit("7.PFA.4")).toBeUndefined();
    expect(standardLimit("6.PFA.4")).toContain("one number");
  });
});

describe("tooSimilar", () => {
  it("spots the same question with other numbers", () => {
    expect(
      tooSimilar(
        "Seven identical notebooks cost $56 in all. Let $c$ be the cost, in dollars, of one notebook. What is the value of $c$? __blank__",
        "Seven identical notebooks cost $42 in total. What is the cost, in dollars, of one notebook? __blank__",
      ),
    ).toBe(true);
  });

  it("keeps different situations on the same topic", () => {
    expect(
      tooSimilar(
        "A teacher puts the same number of notebooks in each of 6 boxes. The boxes hold 78 notebooks altogether. How many notebooks are in each box?",
        "Seven identical notebooks cost $42 in total. What is the cost, in dollars, of one notebook?",
      ),
    ).toBe(false);
    expect(
      tooSimilar(
        "A circular flower bed has a diameter of 8 meters. Using 3.14 for pi, its area is __blank__ square meters.",
        "A circular garden has a diameter of 12 feet. Using 3.14 for pi, what is the garden's circumference? The circumference is __blank__ feet.",
      ),
    ).toBe(false);
  });

  it("does not compare short number questions, and reads options too", () => {
    expect(tooSimilar("What is 3/4 + 1/2?", "What is 5/8 + 1/4?")).toBe(false);
    const stem = "Which sentence uses commas correctly?";
    const a = questionText(stem, { options: ["A) We packed apples, bread, and cheese.", "B) We packed, apples bread and cheese."] });
    const b = questionText(stem, { options: ["A) After dinner, Rosa washed her bicycle.", "B) After, dinner Rosa washed her bicycle."] });
    expect(tooSimilar(a, b)).toBe(false);
  });
});

describe("hasControlCharacters", () => {
  it("finds a null byte or a LaTeX command that lost its backslash, at any depth", () => {
    expect(hasControlCharacters({ question: "What is 2+2?\u0000" })).toBe(true);
    expect(hasControlCharacters({ rubric: { score_4: ["ok", "\u0000"] } })).toBe(true);
    expect(hasControlCharacters(JSON.parse('{"question": "$\\frac{1}{2}$"}'))).toBe(true);
  });

  it("allows ordinary text, line breaks and correct LaTeX", () => {
    expect(hasControlCharacters({ question: "Line one\nLine two\t$\\frac{1}{2}$ caf\u00e9 \u2264", dok: 2, units: null })).toBe(false);
  });
});
