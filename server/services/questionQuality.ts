/** Checks on SOL practice questions that need no AI call. */

/**
 * What a standard does not cover, where its one-sentence description alone
 * leads the generator past the grade. In the 2023 standards writing and solving
 * one- and two-step inequalities is 7.PFA.4; grade 6 only represents them.
 */
const STANDARD_LIMITS: Record<string, string> = {
  "6.PFA.4":
    "The inequality compares the variable alone with one number, such as x > 5 or 12 >= n. The situation must state that number directly (for example, 'at least 48 inches tall'): nothing to add, subtract, multiply or divide first, and no starting amount plus a rate",
};

export function standardLimit(standardId: string): string | undefined {
  return STANDARD_LIMITS[standardId];
}

const INEQUALITY = /[<>≤≥]|\\(?:le|ge|leq|geq|lt|gt)\b/;
const OPERATION =
  /\d[a-z]\b|\b[a-z]\s*[-+−]\s*\d|\d\s*[-+−]\s*\d*[a-z]\b|\d\s*(?:[*·×]|\\cdot|\\times)\s*[a-z]\b|\b[a-z]\s*[/÷]\s*\d/i;

/** True for an answer such as "3x + 18 >= 45" under a standard that stops at "x >= 9". */
export function exceedsLimit(standardId: string, answers: string[]): boolean {
  if (standardId !== "6.PFA.4") return false;
  return answers.some((answer) => INEQUALITY.test(answer) && OPERATION.test(answer.replace(/\$/g, "")));
}

const FILLER = new Set(
  ("a an and are as at be by did do does for from had has have he her his how in is it its let many much of on or " +
    "she that the their then there they this to was were what when which who will with all blank answer enter").split(" "),
);

function contentWords(text: string): Set<string> {
  const words = text.toLowerCase().replace(/__blank__/g, " ").match(/[a-z]{2,}/g) ?? [];
  return new Set(words.map((w) => (w.length > 3 ? w.replace(/s$/, "") : w)).filter((w) => !FILLER.has(w)));
}

/**
 * Whether two questions are the same one with the numbers changed. Questions
 * with few words ("What is 3/4 + 1/2?") are never alike here: there the numbers
 * are the question.
 */
export function tooSimilar(a: string, b: string): boolean {
  const [x, y] = [contentWords(a), contentWords(b)];
  if (Math.min(x.size, y.size) < 5) return false;
  const shared = Array.from(x).filter((word) => y.has(word)).length;
  return shared / (x.size + y.size - shared) >= 0.6;
}

/** The text two questions are compared by. Many grammar questions share a stem and differ only in the options. */
export function questionText(stem: string, payload: unknown): string {
  const options = (payload as { options?: unknown } | null)?.options;
  return Array.isArray(options) ? `${stem} ${options.join(" ")}` : stem;
}

/**
 * Whether the model's JSON decoded to control characters. A null byte cannot be
 * stored in Postgres, and they usually stand where a math symbol was lost
 * ("\\frac" with one backslash too few decodes to a form feed and "rac").
 */
export function hasControlCharacters(value: unknown): boolean {
  if (typeof value === "string") return /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value);
  if (value && typeof value === "object") return Object.values(value).some(hasControlCharacters);
  return false;
}
