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

/** Whether a typed answer matches any acceptable one. `question` decides if the way a number is written matters. */
export function fibMatches(response: string, acceptable: unknown[], question = ""): boolean {
  const typed = normalizeText(response);
  if (!typed) return false;
  const typedNumber = parseNumber(response);
  const formMatters = ASKS_FOR_A_FORM.test(question);

  return acceptable.some((answer) => {
    if (answer === null || answer === undefined) return false;
    const key = normalizeText(String(answer));
    if (!key) return false;
    if (typed === key) return true;

    const keyNumber = parseNumber(String(answer));
    if (!typedNumber || !keyNumber) return false;
    if (Math.abs(typedNumber.value - keyNumber.value) > 1e-9) return false;
    return formMatters ? typedNumber.form === "number" && keyNumber.form === "number" : true;
  });
}
