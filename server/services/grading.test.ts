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

  it("accepts a number followed by the unit the question names", () => {
    const ribbon = "You cut 1 1/4 meters from 4 meters of ribbon. How many meters of ribbon are left?";
    expect(fibMatches("2 3/4 meters", ["2 3/4"], ribbon)).toBe(true);
    expect(fibMatches("2.75 meters", ["2 3/4"], ribbon)).toBe(true);
    expect(fibMatches("2 3/4 meter", ["2 3/4"], ribbon)).toBe(true); // singular of a unit the question has
    expect(fibMatches("2 3/4", ["2 3/4"], ribbon)).toBe(true);
    expect(fibMatches("16 square feet", ["16"], "What is the area in square feet?")).toBe(true);
    expect(fibMatches("3 cups", ["3"], "How many cups of flour does the recipe need?")).toBe(true);
    expect(fibMatches("72 degrees", ["72"], "What is the measure of the angle in degrees?")).toBe(true);
  });

  it("still refuses wrong numbers and units the question never mentions", () => {
    const ribbon = "How many meters of ribbon are left?";
    expect(fibMatches("2 1/4 meters", ["2 3/4"], ribbon)).toBe(false);
    expect(fibMatches("2 3/4 bananas", ["2 3/4"], ribbon)).toBe(false);
    expect(fibMatches("2 3/4 meters", ["2 3/4"])).toBe(false); // no question to name the unit
    expect(fibMatches("meters", ["2 3/4"], ribbon)).toBe(false);
    // A word key is never treated as a number with a unit.
    expect(fibMatches("evaporation meters", ["evaporation"], "How many meters?")).toBe(false);
  });

  it.each([
    ["200 meters", "200", "A rope is 2 meters long. How many centimeters long is it?"],
    ["16 feet", "16", "What is the area in square feet?"],
    ["12 feet", "12", "A rug is 3 feet by 4 feet. What is its area?"],
    ["24 feet", "24", "A cube-shaped box is measured in feet. What is its volume?"],
    ["60 miles", "60", "How many miles per hour did the car travel?"],
    ["3 feet", "3", "A board is 36 inches, or 3 feet. How many yards is 9 feet?"],
    ["90 minutes", "90", "A film lasts 1 hour and 30 minutes. How long is it?"],
  ])("refuses %s (key %s), the wrong unit for: %s", (typed, key, question) => {
    expect(fibMatches(typed, [key], question)).toBe(false);
  });

  it.each([
    ["200 centimeters", "200", "A rope is 2 meters long. How many centimeters long is it?"],
    ["36 inches", "36", "How many inches are in 3 feet?"],
    ["1 inch", "1", "How many inches of rain fell?"],
    ["60 miles per hour", "60", "How many miles per hour did the car travel?"],
    ["5 more meters", "5 more meters", "How many more meters does she need?"],
    ["5 meters", "5", "How many more meters does she need?"],
    ["2 3/4 meters", "2 3/4", "You cut 1 1/4 meters from 4 meters of ribbon. How much ribbon is left?"],
    ["200 centimeters", "200", "A rope is 2 meters long. Write its length in centimeters."],
    ["200 centimeters", "200", "A 2 meter rope is ___ centimeters long."],
    ["4 feet", "4", "A rug has an area of 12 square feet and is 3 feet wide. What is its length in feet?"],
    ["8 apples", "8", "Sam has 5 apples and buys 3 more. What is the total?"],
  ])("accepts %s (key %s), the right unit for: %s", (typed, key, question) => {
    expect(fibMatches(typed, [key], question)).toBe(true);
  });

  it("checks every acceptable answer and ignores empty ones", () => {
    expect(fibMatches("cat", ["", undefined, "dog", "cat"])).toBe(true);
    expect(fibMatches("0", [0])).toBe(true);
  });

  it.each([
    [",", ","], ["comma", ","], ["a comma", ","], [",", "comma"], [";", ";"], ["Semicolon", ";"], [".", "."], ["?", "?"], ["period", "."],
    ["'", "’"], ["-", "—"], ["%", "%"], ["quotation marks", '"'],
  ])("accepts the punctuation answer %s for %s", (typed, key) => {
    expect(fibMatches(typed, [key], "What punctuation mark belongs in the blank?")).toBe(true);
  });

  it.each([[";", ","], ["comma", ";"], [",", "."], ["-", ","], [" ", ","]])("refuses the punctuation answer %j for %s", (typed, key) => {
    expect(fibMatches(typed, [key], "What punctuation mark belongs in the blank?")).toBe(false);
  });

  it("does not mind hyphens in words, but keeps subtraction", () => {
    for (const typed of ["xrays", "x rays", "X-Rays"]) expect(fibMatches(typed, ["X-rays"])).toBe(true);
    expect(fibMatches("well-known", ["well known"])).toBe(true);
    expect(fibMatches("xy", ["x-y"])).toBe(false);
    expect(fibMatches("x5", ["x-5"])).toBe(false);
    expect(fibMatches("xyz", ["xy-z"], "Simplify xy minus z")).toBe(false);
    expect(fibMatches("2 abcd e", ["2abcd-e"])).toBe(false);
  });

  it("tells its from it's", () => {
    expect(fibMatches("it's", ["its"])).toBe(false);
    expect(fibMatches("its", ["it’s"])).toBe(false);
    expect(fibMatches("it's", ["it’s"])).toBe(true);
    expect(fibMatches("newtons laws", ["Newton's laws"])).toBe(true);
    expect(fibMatches("dogs", ["dog's"], "Write the possessive form of dog")).toBe(false);
    expect(fibMatches("dog's.", ["dog's"], "Write the possessive form of dog")).toBe(true);
  });

  it("accepts the unit when the question insists on a fraction", () => {
    const question = "Write the amount as a fraction of a cup: __blank__";
    expect(fibMatches("1/2 cup", ["1/2"], question)).toBe(true);
    expect(fibMatches("0.5 cup", ["1/2"], question)).toBe(false);
  });

  it("still sees that an area is asked for when the blank follows the question", () => {
    const question =
      "A garden has a base of $13$ meters and a perpendicular height of $8$ meters. What is the garden\u2019s area in square meters? __blank__";
    expect(fibMatches("104 meters", ["104"], question)).toBe(false);
    expect(fibMatches("104 square meters", ["104"], question)).toBe(true);
    expect(fibMatches("104", ["104"], question)).toBe(true);
  });
});
