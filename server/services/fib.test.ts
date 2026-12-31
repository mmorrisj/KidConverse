import { describe, expect, it } from "vitest";
import { fibProblem } from "./fib";

const item = (question: string, ...correct_answers: string[]) => ({ question, correct_answers });

describe("fibProblem", () => {
  it("rejects two answers in one blank", () => {
    expect(fibProblem(item("Write an equation, then $m =$ and the solution: __blank__", "m + 18 = 53; m = 35"))).toMatch(/two answers/);
    expect(fibProblem(item("Write and solve it: __blank__", "m+18=53, m=35"))).toMatch(/two answers/);
    // One bad spelling among good ones is enough: the question must be asking for both.
    expect(fibProblem(item("Solve: __blank__", "35", "x + 2 = 37; 35"))).toMatch(/two answers/);
    expect(fibProblem(item("__blank__ and __blank__ are factors of 7", "1"))).toBe("more than one blank");
  });

  it("rejects a question with no answer", () => {
    expect(fibProblem(item("2 + 2 = __blank__"))).toBe("no answer listed");
    expect(fibProblem(item("2 + 2 = __blank__", " "))).toBe("no answer listed");
  });

  it("keeps ordinary answers", () => {
    for (const answer of ["35", "2 3/4", "m = 35", "(3, 4)", "1,250", ";", "semicolon", "x >= 5", "0 <= x <= 10", "photosynthesis"]) {
      expect(fibProblem(item("Fill it in: __blank__", answer)), answer).toBeNull();
    }
  });
});
