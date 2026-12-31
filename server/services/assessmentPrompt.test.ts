import { describe, expect, it } from "vitest";
import { buildAssessmentSystemPrompt } from "./assessmentPrompt";

const base = {
  standardId: "8.RC.1",
  subject: "english",
  description: "Analyze an author's use of text structure",
  difficulty: "medium",
  grade: "8",
} as const;

describe("buildAssessmentSystemPrompt", () => {
  it("tells the generator which formatting the student will see rendered", () => {
    const prompt = buildAssessmentSystemPrompt({ ...base, itemType: "MCQ" });
    expect(prompt).toContain("Markdown");
    expect(prompt).toContain("**bold**");
    expect(prompt).toContain("blockquote");
    expect(prompt).toContain("boxed sidebar");
  });

  it("forbids referring to pictures or layout the student cannot see", () => {
    const prompt = buildAssessmentSystemPrompt({ ...base, itemType: "MCQ" });
    expect(prompt).toMatch(/never (mention|refer to) pictures/i);
    expect(prompt).toContain("photographs");
    expect(prompt).toContain("diagrams");
  });

  it("keeps the standard, grade and item-specific rules", () => {
    const mcq = buildAssessmentSystemPrompt({ ...base, itemType: "MCQ" });
    expect(mcq).toContain("8.RC.1");
    expect(mcq).toContain("Grade 8");
    expect(mcq).toContain("shuffled");

    const fib = buildAssessmentSystemPrompt({ ...base, itemType: "FIB" });
    expect(fib).toContain("__blank__");
    expect(fib).toContain("blank line");
    expect(fib).toContain("one answer only");

    const cr = buildAssessmentSystemPrompt({ ...base, itemType: "CR" });
    expect(cr).not.toContain("shuffled");
    expect(cr).not.toContain("__blank__");
  });

  it("adds the standard's limit and the questions to avoid only when there are some", () => {
    const plain = buildAssessmentSystemPrompt({ ...base, itemType: "FIB" });
    expect(plain).toContain("Never state or hint at the answer");
    expect(plain).not.toContain("Limit for this standard");
    expect(plain).not.toContain("already exist");

    const full = buildAssessmentSystemPrompt({ ...base, itemType: "FIB", limit: "one number", avoid: ["Seven\nnotebooks"] });
    expect(full).toContain("Limit for this standard: one number");
    expect(full).toContain("- Seven notebooks");
  });
});
