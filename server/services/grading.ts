/**
 * Fill-in-the-blank grading. Lenient about how an answer is typed (spaces,
 * capitals, "$5" for "5"), strict about what it says: signs and comparison
 * symbols always count.
 */

const NUMBER_WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
];

// When the question is about how a number is written, 0.5 is not an
// acceptable way to write 1/2.
const ASKS_FOR_A_FORM =
  /fraction|decimal|percent|mixed number|improper|simplif|simplest|lowest terms|reduce|equivalent|convert|notation|expanded form|standard form|word form|rewrite|\bround/i;

// Everything except letters, numbers and symbols that carry meaning. (Built with
// RegExp because the project's compile target predates the "u" flag in literals.)
const IGNORED = new RegExp("[^\\p{L}\\p{N}\\s_./\\-+<>=≤≥≠√^*(),:]", "gu");

function tidySymbols(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u0335\u0337\u0339-\u036f]/g, "") // accents, but not the slash in ≠
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, "-") // typographic hyphens, dashes and minus
    .replace(/[×·∙]/g, "*")
    .replace(/÷/g, "/")
    .replace(/<=|=</g, "≤")
    .replace(/>=/g, "≥")
    .replace(/!=/g, "≠")
    .replace(/sqrt\s*\(\s*([\w.]+)\s*\)|sqrt\s*([\w.]+)/g, "√$1$2")
    .trim();
}

function normalizeText(value: string): string {
  return tidySymbols(value)
    .replace(IGNORED, "") // $ % quotes ! ? and the like
    .replace(/^\(([^()]*)\)$/, "$1") // (2, 3) and 2, 3
    .replace(/,/g, " ")
    .replace(/\s*([<>=≤≥≠+*/^:\-])\s*/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.+$/, "")
    .replace(/^(?:the|an|a) (?=.)/, "");
}

type Parsed = { value: number; form: "number" | "fraction" | "word" };

function parseNumber(value: string): Parsed | null {
  let text = tidySymbols(value).replace(/^([-+]?)\s*\$/, "$1").replace(/%$/, "").replace(/\.$/, "").trim();
  if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) text = text.replace(/,/g, "");
  if (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(text)) return { value: Number(text), form: "number" };

  const word = NUMBER_WORDS.indexOf(text);
  if (word !== -1) return { value: word, form: "word" };

  const fraction = text.match(/^([-+]?)(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
  if (fraction && Number(fraction[4]) !== 0) {
    const size = Number(fraction[2] ?? 0) + Number(fraction[3]) / Number(fraction[4]);
    return { value: fraction[1] === "-" ? -size : size, form: "fraction" };
  }
  return null;
}

// Punctuation marks as answers ("What mark belongs in the blank?"), by symbol or by name.
const MARKS: [name: string, ...others: string[]][] = [
  ["comma", ","],
  ["semicolon", ";", "semi-colon", "semi colon"],
  ["colon", ":"],
  ["period", ".", "full stop"],
  ["question mark", "?"],
  ["exclamation point", "!", "exclamation mark"],
  ["apostrophe", "'"],
  ["quotation marks", '"', '""', "quotation mark", "quote marks", "quotes"],
  ["hyphen", "-"],
  ["dash", "--", "em dash", "en dash"],
  ["parentheses", "()", "( )"],
  ["ellipsis", "..."],
];

function markName(value: string): string | null {
  const raw = value.trim();
  if (/^[\u2013\u2014]$/.test(raw)) return "dash";
  if (raw === "\u2026") return "ellipsis";
  const text = tidySymbols(raw).replace(/^(?:the|an|a) /, "");
  return MARKS.find((names) => names.includes(text))?.[0] ?? null;
}

// Questions where the marks are the point: "its" is then not "it's".
const MARKS_MATTER = /punctuat|apostrophe|possessive|contraction|hyphen/i;
// Words that become a different word without their apostrophe, whatever the question.
const DIFFERENT_WORD = /^(?:its|were|well|wed|ill|id|shell|hell|shed|cant|wont|lets)$/;

/** Text with its punctuation kept, ignoring only capitals, spacing and a leading article. */
function exactText(value: string): string {
  return tidySymbols(value).replace(/\s*,\s*/g, ", ").replace(/\s+/g, " ").replace(/^(?:the|an|a) (?=.)/, "");
}

/**
 * "x-rays" as "x rays" and "xrays". One side must be a word of four letters or
 * more and nothing else may look like math, so x-y and xy-z stay subtractions.
 */
function hyphenForms(text: string): string[] {
  if (/[\d<>=≤≥≠√^*/+()]/.test(text)) return [text];
  const wordHyphen = /([a-z]{4,})-(?=[a-z])|([a-z]+)-(?=[a-z]{4,})/g;
  return [text, text.replace(wordHyphen, "$1$2 "), text.replace(wordHyphen, "$1$2")];
}

function sameText(response: string, answer: string, question: string): boolean {
  if (MARKS_MATTER.test(question)) {
    const typed = exactText(response);
    const key = exactText(answer);
    return typed === key || typed.replace(/\.$/, "") === key;
  }
  const typed = normalizeText(response);
  const key = normalizeText(answer);
  if (!typed || !key) return false;
  if (typed === key) {
    return !DIFFERENT_WORD.test(key) || exactText(response).includes("'") === exactText(answer).includes("'");
  }
  const keyForms = hyphenForms(key);
  return hyphenForms(typed).some((form) => keyForms.includes(form));
}

// Units that can be mistaken for one another, by what they measure.
const UNIT_KINDS = [
  ["inch", "foot", "yard", "mile", "millimeter", "centimeter", "meter", "kilometer"],
  ["ounce", "pound", "ton", "milligram", "gram", "kilogram"],
  ["fluid ounce", "cup", "pint", "quart", "gallon", "milliliter", "liter"],
  ["second", "minute", "hour"],
];

function singular(unit: string): string {
  return unit
    .replace(/\bfeet\b/g, "foot")
    .replace(/\binches\b/g, "inch")
    .replace(/([a-z]{2,})s\b/g, "$1");
}

/** Whether `text` begins with `unit` as a whole: "feet per second" does not begin with "feet". */
function startsWithUnit(text: string, unit: string): boolean {
  return text.startsWith(unit) && /^(?!\s+per\b)(?![a-z])/.test(text.slice(unit.length));
}

/**
 * Whether `unit` is the one the question wants its answer in. "How many
 * centimeters long is a 2 meter rope?" wants centimeters, not meters.
 */
function isRequestedUnit(unit: string, question: string): boolean {
  const asked = singular(tidySymbols(question).replace(/\s+/g, " "));
  const after = (pattern: RegExp) =>
    Array.from(asked.matchAll(pattern)).map((m) => asked.slice(m.index! + m[0].length));

  // The question names the unit outright; the first kind of wording found decides.
  const told = after(/\b(?:answer|express|written|write)\b[^.?!]*?\bin (?=[a-z])/g);
  if (told.some((text) => startsWithUnit(text, unit))) return true;
  const howMany = after(/\bhow many (?:(?:more|fewer|additional|extra|total|whole|full) )?/g);
  if (howMany.length > 0) return startsWithUnit(howMany[howMany.length - 1], unit);
  const blank = after(/_{2,}(?:blank_{2,})? (?=[a-z])/g);
  if (blank.some((text) => startsWithUnit(text, unit))) return true;
  // An area is never in plain feet, nor a volume. A blank on its own after the
  // question mark is not the sentence that asks.
  const finalSentence = asked.split(/[.?!](?:\s|$)/).filter((part) => /[a-z]/.test(part.replace(/_+blank_+/g, ""))).pop() ?? "";
  if (/\b(?:area|volume)\b/.test(finalSentence) && UNIT_KINDS[0].includes(unit)) return false;
  const inUnit = after(/\b(?:in|number of) (?=(?:square |cubic )?[a-z])/g);
  if (inUnit.some((text) => startsWithUnit(text, unit))) return true;

  // It does not ("How much ribbon is left?"), so the unit must be one the
  // question uses, with no other unit it could have been confused with.
  const mentions = (name: string) => new RegExp(`\\b${name}\\b`).test(asked);
  if (!mentions(unit)) return false;
  const kind = UNIT_KINDS.find((units) => units.includes(unit));
  return !kind || !kind.some((other) => other !== unit && mentions(other));
}

/**
 * "2 3/4 meters" when the question asks "how many meters": naming the unit is
 * right, not wrong. Returns the number with the unit removed, but only for the
 * unit the question wants, so "200 meters" fails when it asks for centimeters.
 */
function withoutQuestionUnit(response: string, question: string): string | null {
  if (!question) return null;
  const match = tidySymbols(response).match(/^(.*[\d/])\s+([a-z]+(?:\s[a-z]+){0,2})\.?$/);
  if (!match) return null;
  return isRequestedUnit(singular(match[2]), question) ? match[1].trim() : null;
}

/** Whether a typed answer matches any acceptable one. `question` decides if the way a number is written matters. */
export function fibMatches(response: string, acceptable: unknown[], question = ""): boolean {
  if (!response.trim()) return false;
  const typedMark = markName(response);
  const unitless = withoutQuestionUnit(response, question);
  const typedNumber = parseNumber(response) ?? (unitless === null ? null : parseNumber(unitless));
  const formMatters = ASKS_FOR_A_FORM.test(question);

  return acceptable.some((answer) => {
    if (answer === null || answer === undefined) return false;
    const key = String(answer);
    if (!key.trim()) return false;
    if (response.trim() === key.trim()) return true;

    const keyMark = markName(key);
    // An ordinary keyboard has no dash, so a hyphen will do for one.
    if (keyMark && (keyMark === typedMark || (keyMark === "dash" && typedMark === "hyphen"))) return true;
    if (sameText(response, key, question)) return true;
    // Also as text, so "1/2 cup" is right even when only the fraction form will do.
    if (unitless !== null && sameText(unitless, key, question)) return true;

    const keyNumber = parseNumber(String(answer));
    if (!typedNumber || !keyNumber) return false;
    if (Math.abs(typedNumber.value - keyNumber.value) > 1e-9) return false;
    return formMatters ? typedNumber.form === "number" && keyNumber.form === "number" : true;
  });
}
