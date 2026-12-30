import { describe, expect, it } from "vitest";
import { fibMatches } from "./grading";

describe("fibMatches", () => {
  it.each([
    [">", ">"], ["<", "<"], [">=", "≥"], ["-5", "−5"], ["−5", "-5"], ["1/2", "0.5"], ["2 1/4", "9/4"], ["-1/2", "-0.5"],
    ["7.0", "7"], [" 7 ", "7"], ["1,000", "1000"], ["$5", "5"], ["5", "$5.00"], ["50", "50%"], ["seven", "7"],
    ["the water cycle", "water cycle"], ["Water Cycle.", "the water cycle"], ["café", "cafe"], ["x > 5", "x>5"],
    ["(2,3)", "(2, 3)"], ["2, 3", "(2, 3)"], ["1,2,3", "1, 2, 3"], ["sqrt(10)", "√10"], ["3:4", "3 : 4"],
    ["−√10, −3.1, 3.14, 22/7, √10", "-√10, -3.1, 3.14, 22/7, √10"],
  ])("accepts %s for %s", (typed, key) => {
    expect(fibMatches(typed, [key])).toBe(true);
  });

  it.each([
    ["5", "−5"], ["-5", "5"], ["x>5", "x<5"], ["x≥5", "x>5"], ["x≠5", "x=5"], ["17", "7"], ["7", "17"], ["23", "(2, 3)"], ["34", "3:4"],
    ["2x+3", "2(x+3)"], ["", "7"], ["?", "7"], ["1/0", "0"], ["evaporation", "condensation"], ["a", "b"],
  ])("refuses %s for %s", (typed, key) => {
    expect(fibMatches(typed, [key])).toBe(false);
  });

  it("insists on the form when the question is about how a number is written", () => {
    const question = "Write 0.5 as a fraction in simplest form: __blank__";
    expect(fibMatches("0.5", ["1/2"], question)).toBe(false);
    expect(fibMatches("2/4", ["1/2"], question)).toBe(false);
    expect(fibMatches("1/2", ["1/2"], question)).toBe(true);
    expect(fibMatches("0.50", ["0.5"], "Write 1/2 as a decimal")).toBe(true);
    expect(fibMatches("7", ["seven"], "Write 7 in word form: __blank__")).toBe(false);
    expect(fibMatches("seven", ["7"], "Write seven in standard form: __blank__")).toBe(false);
    expect(fibMatches("Seven", ["seven"], "Write 7 in word form: __blank__")).toBe(true);
  });

  it("checks every acceptable answer and ignores empty ones", () => {
    expect(fibMatches("cat", ["", undefined, "dog", "cat"])).toBe(true);
    expect(fibMatches("0", [0])).toBe(true);
  });
});
