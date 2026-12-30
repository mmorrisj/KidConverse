// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QuestionContent } from "./QuestionContent";

function html(content: string) {
  return renderToStaticMarkup(<QuestionContent content={content} />);
}

describe("QuestionContent", () => {
  it("renders a multi-paragraph passage with bold headings and a boxed quote", () => {
    const stem = [
      "Read the excerpt from an article about later school start times.",
      "",
      "**Why Start Later?**",
      "",
      "Many teenagers learn better when school starts later.",
      "",
      "> Sleep is food for the brain. Teens need more of it.",
      "",
      "What is the main idea of the excerpt?",
    ].join("\n");

    const out = html(stem);
    expect(out).toContain("<strong>Why Start Later?</strong>");
    expect(out).toContain("<blockquote>");
    expect(out).not.toContain("**");
    // The passage keeps its paragraphs instead of running together.
    expect(out.match(/<p>/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
  });

  it("keeps __blank__ visible as a blank line, not bold text", () => {
    const out = html("A triangle is a shape with __blank__ sides.");
    expect(out).toContain("________");
    expect(out).not.toContain("<strong>");
  });

  it("keeps a blank at the start of a line from becoming a horizontal rule", () => {
    const out = html("Fill in the blank:\n\n__blank__ is the largest planet.");
    expect(out).toContain("________");
    expect(out).not.toContain("<hr");
  });

  it("renders inline math as a placeholder instead of raw dollar signs", () => {
    const out = html("Solve $3x + 4 = 10$ for x.");
    expect(out).toContain("math-inline");
    expect(out).not.toContain("$3x");
  });
});
