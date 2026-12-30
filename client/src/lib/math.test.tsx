import { describe, expect, it } from "vitest";
import { extractMath } from "./math";

const inline = (s: string) => extractMath(s).inline.map((m) => m.latex);
const display = (s: string) => extractMath(s).display.map((m) => m.latex);

describe("extractMath", () => {
  it.each([
    "If apples cost $3 and pears cost $4, how much for both?",
    "It costs $5.",
    "Between $5-$10, or $5/$2 each",
    "A) $7\nB) $28\nC) $30",
    "**$3** and **$4**",
    "He paid $1,250 for it and got $20 back",
  ])("leaves money alone: %s", (s) => {
    expect(extractMath(s)).toEqual({ text: s, display: [], inline: [] });
  });

  it("finds formulas", () => {
    expect(inline("Solve $x^2 + 1 = 5$ and $3$.")).toEqual(["x^2 + 1 = 5", "3"]);
    expect(inline("Solve \\(x + 1\\) now")).toEqual(["x + 1"]);
    expect(display("$$\\frac{1}{2}$$ and \\[a+b\\]")).toEqual(["\\frac{1}{2}", "a+b"]);
  });

  it("handles money and a formula together", () => {
    expect(inline("Tickets cost $5 each, so $5x = 20$ for all.")).toEqual(["5x = 20"]);
  });

  it("leaves code and escaped dollar signs alone", () => {
    expect(inline("`$x$` and <code>$y$</code> and \\$3")).toEqual([]);
  });
});
