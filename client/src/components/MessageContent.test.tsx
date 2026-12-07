// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MessageContent } from "./MessageContent";

const count = (html: string, needle: string) => html.split(needle).length - 1;
const bar = '```visual\n{"type":"fraction_bar","numerator":3,"denominator":4}\n```';

afterEach(() => vi.restoreAllMocks());

describe("MessageContent", () => {
  it("renders text, a picture, and text in order", () => {
    const html = renderToStaticMarkup(<MessageContent content={`Look at this:\n\n${bar}\n\nHow many parts?`} />);
    expect(count(html, "visual-block ")).toBe(1);
    expect(html.indexOf("Look at this:")).toBeLessThan(html.indexOf("visual-block "));
    expect(html.indexOf("visual-block ")).toBeLessThan(html.indexOf("How many parts?"));
    expect(html).not.toContain("fraction_bar");
  });

  it("shows a placeholder, not JSON, while a block is still streaming", () => {
    const html = renderToStaticMarkup(
      <MessageContent content={'Look:\n```visual\n{"type":"fraction_bar","num'} streaming />,
    );
    expect(html).toContain("Drawing…");
    expect(html).not.toContain("fraction_bar");
    expect(html).not.toContain("{");
    expect(html).not.toContain("|");
  });

  it("shows the friendly note, not the raw spec, for an invalid block", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const html = renderToStaticMarkup(
      <MessageContent content={'```visual\n{"type":"fraction_bar","numerator":3,"denominator":0}\n```'} />,
    );
    expect(html).toContain("My drawing didn&#x27;t work. Ask me to try again!");
    expect(html).not.toContain("denominator");
    expect(warn).toHaveBeenCalled();
  });

  it("appends the typing cursor to streaming text", () => {
    expect(renderToStaticMarkup(<MessageContent content="Hi" streaming />)).toContain("Hi|");
    expect(renderToStaticMarkup(<MessageContent content="Hi" />)).not.toContain("Hi|");
  });
});
