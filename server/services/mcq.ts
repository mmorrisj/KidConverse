/**
 * Turns the AI's right answer and three wrong ones into lettered options.
 * The order is drawn here because a model asked to place the answer itself
 * almost always puts it first.
 */

export interface McqItem {
  question: string;
  options: string[]; // "A) ...", "B) ...", "C) ...", "D) ..."
  correct_answer: "A" | "B" | "C" | "D";
  explanation: string;
}

export interface McqDraft {
  question: string;
  correct_option: string;
  wrong_options: string[];
  explanation: string;
}

const LETTERS = ["A", "B", "C", "D"] as const;

// Options are shuffled, so nothing may depend on their order.
const COMBINED_OPTION = /\b(?:all|none|both|neither) of (?:the above|these|the other)|\bboth [A-D] and [A-D]\b/i;
const NAMES_A_LETTER = [
  /\b(?:options?|choices?|answers?)\s+\(?[A-D]\b(?!′|')/i,
  /(?:^|[.!?;,]\s+(?:and\s+|but\s+|while\s+)?)(?:[B-D]\s+[a-z]+s|A\s+(?:is|uses|has))\s/,
];

/** Letters or "above" in the text would point at the wrong option after shuffling. */
export function mentionsPosition(draft: McqDraft): boolean {
  return (
    [draft.correct_option, ...draft.wrong_options].some((o) => COMBINED_OPTION.test(o)) ||
    NAMES_A_LETTER.some((pattern) => pattern.test(draft.explanation))
  );
}

/** The finished question, or the reason the draft cannot be used. */
export function buildMcq(draft: McqDraft, random: () => number = Math.random): McqItem | { problem: string } {
  // The model is told not to add letters; drop them if it does.
  const clean = (option: string) => option.replace(/^\s*\(?[A-D][).:]\s+/, "").trim();
  const texts = [draft.correct_option, ...draft.wrong_options].map(clean);

  if (texts.length !== 4 || texts.some((t) => !t)) return { problem: "wrong option count" };
  if (new Set(texts.map((t) => t.toLowerCase())).size !== 4) return { problem: "repeated option" };
  if (mentionsPosition(draft)) return { problem: "text depends on option order" };

  const order = [0, 1, 2, 3];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    question: draft.question,
    options: order.map((from, i) => `${LETTERS[i]}) ${texts[from]}`),
    correct_answer: LETTERS[order.indexOf(0)],
    explanation: draft.explanation,
  };
}
