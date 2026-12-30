// Finds LaTeX in a tutor reply without mistaking money for math.

export interface MathMatch {
  latex: string;
  id: string;
}

const MATH = new RegExp(
  [
    "```[\\s\\S]*?```|`[^`\\n]*`|<code>[\\s\\S]*?<\\/code>", // code: left alone
    "\\\\\\$", // escaped dollar sign: left alone
    "\\$\\$([^$]+)\\$\\$", // 1: $$display$$
    "\\\\\\[([\\s\\S]+?)\\\\\\]", // 2: \[display\]
    "\\\\\\(([\\s\\S]+?)\\\\\\)", // 3: \(inline\)
    // 4: $inline$. No space just inside either sign and no digit right after
    // the closing one, so "$3 and pears cost $4" is money, not a formula.
    "\\$([^\\s$](?:[^$\\n]*[^\\s$])?)\\$(?!\\d)",
  ].join("|"),
  "g",
);

/** Swaps each formula for a placeholder element and returns the formulas found. */
export function extractMath(content: string): { text: string; display: MathMatch[]; inline: MathMatch[] } {
  const display: MathMatch[] = [];
  const inline: MathMatch[] = [];
  const newId = () => `MATH_${Math.random().toString(36).slice(2, 11)}`;

  const text = content.replace(MATH, (match, display1, display2, inline1, inline2) => {
    const displayLatex = display1 ?? display2;
    if (displayLatex !== undefined) {
      const id = newId();
      display.push({ latex: displayLatex.trim(), id });
      return `<div class="math-display" data-math-id="${id}"></div>`;
    }
    const inlineLatex = inline1 ?? inline2;
    if (inlineLatex !== undefined) {
      const id = newId();
      inline.push({ latex: inlineLatex.trim(), id });
      return `<span class="math-inline" data-math-id="${id}"></span>`;
    }
    return match;
  });
  return { text, display, inline };
}
