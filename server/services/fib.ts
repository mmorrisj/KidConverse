/**
 * Why a fill-in-the-blank question should not be used, or null when it is fine.
 * Only the listed answers are accepted, so a blank wanting two things (an
 * equation and its solution) marks children wrong for how they wrote it.
 */
export function fibProblem(item: { question?: unknown; correct_answers?: unknown }): string | null {
  const question = String(item.question ?? "");
  if (question.split("__blank__").length > 2) return "more than one blank";

  const answers = Array.isArray(item.correct_answers) ? item.correct_answers.map(String) : [];
  if (!answers.some((answer) => answer.trim())) return "no answer listed";
  // "m + 18 = 53; m = 35". A semicolon by itself can be the answer to a punctuation question,
  // and the "=" in "0 <= x <= 10" belongs to a comparison.
  const twoInOne = (answer: string) => /[a-z0-9].*;.*[a-z0-9]/i.test(answer) || /=.*=/.test(answer.replace(/[<>!]=/g, ""));
  if (answers.some(twoInOne)) return "asks for two answers in one blank";
  return null;
}
