import { z } from "zod";

// Pictures the tutor can show inside a chat reply. The model writes a small
// JSON spec; nothing is drawn unless the spec passes this schema, so a picture
// is either correct for its numbers or not shown at all. No field carries a
// computed answer.

const fraction = z.object({
  numerator: z.number().int().min(0).max(24),
  denominator: z.number().int().min(1).max(12),
});

const fractionBarSchema = z.object({
  type: z.literal("fraction_bar"),
  numerator: fraction.shape.numerator,
  denominator: fraction.shape.denominator,
  compare: fraction.optional(),
});

const lineLabel = z.string().min(1).max(8).optional();

const numberLineSchema = z.object({
  type: z.literal("number_line"),
  min: z.number().finite(),
  max: z.number().finite(),
  step: z.number().finite().min(0.001).optional(),
  denominator: z.number().int().min(2).max(12).optional(),
  points: z
    .array(z.object({ value: z.number().finite(), label: lineLabel }))
    .max(6)
    .default([]),
  jumps: z
    .array(z.object({ from: z.number().finite(), to: z.number().finite(), label: lineLabel }))
    .max(6)
    .optional(),
});

const factorParts = z.array(z.number().int().min(1).max(9000)).min(1).max(3);

const areaModelSchema = z.object({
  type: z.literal("area_model"),
  rows: factorParts,
  cols: factorParts,
});

const placeValueSchema = z.object({
  type: z.literal("place_value"),
  number: z.string().regex(/^\d{1,7}(\.\d{1,3})?$/),
});

const tapeDiagramSchema = z.object({
  type: z.literal("tape_diagram"),
  bars: z
    .array(
      z.object({
        label: z.string().min(1).max(12),
        parts: z.number().int().min(1).max(12),
        partLabel: z.string().min(1).max(4).optional(),
      }),
    )
    .min(1)
    .max(3),
  total: z.string().min(1).max(12).optional(),
});

const longDivisionSchema = z.object({
  type: z.literal("long_division"),
  dividend: z.number().int().min(1).max(99999),
  divisor: z.number().int().min(2).max(99),
  // How many divide-multiply-subtract cycles to show. 0 draws just the
  // bracket; omitted shows the whole worked example. The drawing computes
  // every digit itself, so the spec never carries an answer.
  throughStep: z.number().int().min(0).max(5).optional(),
});

// Years: negative means BC (drawn as "500 BC"). Wide enough for geologic-era
// talk to stay out; K-8 history lives well inside this range.
const timelineYear = z.number().int().min(-10000).max(2100);

// Event names are display text, not answers, and the model regularly overruns
// a tight cap however firmly the prompt states it. One long label must not
// cost the student the whole picture, so an overlong one is shortened instead
// of rejected. Math-picture labels stay strict.
const TIMELINE_LABEL_MAX = 40;
const timelineLabel = z
  .string()
  .min(1)
  .max(200)
  .transform((label) =>
    label.length <= TIMELINE_LABEL_MAX ? label : `${label.slice(0, TIMELINE_LABEL_MAX - 1).trimEnd()}…`,
  );

const timelineSchema = z.object({
  type: z.literal("timeline"),
  min: timelineYear,
  max: timelineYear,
  events: z
    .array(z.object({ year: timelineYear, label: timelineLabel }))
    .min(1)
    .max(6),
});

const stageLabel = z.string().min(1).max(16);
const diagramTitle = z.string().min(1).max(24).optional();

// Stages that repeat in a loop (water cycle, life cycles, rock cycle).
const cycleDiagramSchema = z.object({
  type: z.literal("cycle_diagram"),
  title: diagramTitle,
  stages: z.array(stageLabel).min(3).max(8),
});

// A one-way sequence (food chain, energy flow, cause and effect).
const flowChainSchema = z.object({
  type: z.literal("flow_chain"),
  title: diagramTitle,
  items: z.array(stageLabel).min(2).max(6),
});

// Keeps axis labels to at most four characters.
const gridBound = z.number().int().min(-100).max(100);

const coordinateGridSchema = z.object({
  type: z.literal("coordinate_grid"),
  xMin: gridBound,
  xMax: gridBound,
  yMin: gridBound,
  yMax: gridBound,
  points: z
    .array(z.object({ x: z.number().finite(), y: z.number().finite(), label: z.string().min(1).max(3).optional() }))
    .max(8)
    .default([]),
  connect: z.boolean().optional(),
});

const EPSILON = 1e-9;
export const MAX_LINE_INTERVALS = 20;
const MAX_GRID_SPAN = 20;

export const visualSpecSchema = z
  .discriminatedUnion("type", [
    fractionBarSchema,
    numberLineSchema,
    areaModelSchema,
    placeValueSchema,
    tapeDiagramSchema,
    coordinateGridSchema,
    longDivisionSchema,
    timelineSchema,
    cycleDiagramSchema,
    flowChainSchema,
  ])
  .superRefine((spec, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message });

    if (spec.type === "fraction_bar") {
      for (const f of [spec, spec.compare]) {
        if (f && f.numerator > 2 * f.denominator) fail("numerator is more than two wholes");
      }
    }

    if (spec.type === "number_line") {
      if (spec.min >= spec.max) return fail("min must be below max");
      const hasStep = spec.step !== undefined;
      const hasDenominator = spec.denominator !== undefined;
      if (hasStep === hasDenominator) return fail("give exactly one of step or denominator");

      const values = [
        ...spec.points.map((p) => p.value),
        ...(spec.jumps ?? []).flatMap((j) => [j.from, j.to]),
      ];

      if (spec.denominator !== undefined) {
        if (!Number.isInteger(spec.min) || !Number.isInteger(spec.max)) {
          return fail("fraction mode needs whole-number min and max");
        }
        if ((spec.max - spec.min) * spec.denominator > MAX_LINE_INTERVALS) fail("too many ticks");
        const lo = spec.min * spec.denominator;
        const hi = spec.max * spec.denominator;
        if (values.some((v) => !Number.isInteger(v) || v < lo || v > hi)) {
          fail("fraction-mode values are whole-number unit counts inside the line");
        }
      } else if (spec.step !== undefined) {
        const intervals = (spec.max - spec.min) / spec.step;
        if (Math.abs(intervals - Math.round(intervals)) > EPSILON) fail("step does not land on max");
        if (intervals > MAX_LINE_INTERVALS + EPSILON) fail("too many ticks");
        if (Math.round(intervals) < 1) fail("step is larger than the line");
        if (values.some((v) => v < spec.min - EPSILON || v > spec.max + EPSILON)) {
          fail("value is off the line");
        }
      }
    }

    if (spec.type === "long_division") {
      if (spec.dividend < spec.divisor) fail("dividend must be at least the divisor");
    }

    if (spec.type === "timeline") {
      if (spec.min >= spec.max) return fail("min must be below max");
      if (spec.events.some((e) => e.year < spec.min || e.year > spec.max)) {
        fail("event year is outside the timeline");
      }
    }

    if (spec.type === "coordinate_grid") {
      if (spec.xMin >= spec.xMax || spec.yMin >= spec.yMax) return fail("min must be below max");
      if (spec.xMax - spec.xMin > MAX_GRID_SPAN || spec.yMax - spec.yMin > MAX_GRID_SPAN) {
        fail("grid is too large");
      }
      if (
        spec.points.some(
          (p) => p.x < spec.xMin || p.x > spec.xMax || p.y < spec.yMin || p.y > spec.yMax,
        )
      ) {
        fail("point is off the grid");
      }
    }
  });

export type VisualSpec = z.infer<typeof visualSpecSchema>;
export type FractionBarSpec = Extract<VisualSpec, { type: "fraction_bar" }>;
export type NumberLineSpec = Extract<VisualSpec, { type: "number_line" }>;
export type AreaModelSpec = Extract<VisualSpec, { type: "area_model" }>;
export type PlaceValueSpec = Extract<VisualSpec, { type: "place_value" }>;
export type TapeDiagramSpec = Extract<VisualSpec, { type: "tape_diagram" }>;
export type CoordinateGridSpec = Extract<VisualSpec, { type: "coordinate_grid" }>;
export type LongDivisionSpec = Extract<VisualSpec, { type: "long_division" }>;
export type TimelineSpec = Extract<VisualSpec, { type: "timeline" }>;
export type CycleDiagramSpec = Extract<VisualSpec, { type: "cycle_diagram" }>;
export type FlowChainSpec = Extract<VisualSpec, { type: "flow_chain" }>;

export function formatYear(year: number): string {
  return year < 0 ? `${-year} BC` : String(year);
}

const DENOMINATOR_WORDS: Record<number, string> = {
  2: "halves",
  3: "thirds",
  4: "fourths",
  5: "fifths",
  6: "sixths",
  7: "sevenths",
  8: "eighths",
  9: "ninths",
  10: "tenths",
  11: "elevenths",
  12: "twelfths",
};

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// Plain-words description, used as the picture's text alternative and as its
// stand-in wherever a picture cannot be shown (the parent email).
export function describeVisual(spec: VisualSpec): string {
  switch (spec.type) {
    case "fraction_bar": {
      const main = `Fraction bar: ${spec.numerator} of ${spec.denominator} equal parts shaded`;
      return spec.compare
        ? `${main}, compared with ${spec.compare.numerator} of ${spec.compare.denominator}`
        : main;
    }
    case "number_line": {
      const d = spec.denominator;
      const range = `Number line from ${spec.min} to ${spec.max}${d ? ` in ${DENOMINATOR_WORDS[d]}` : ""}`;
      const shown = spec.points.map((p) => (d ? `${p.value}/${d}` : String(p.value)));
      return shown.length ? `${range}, showing ${joinList(shown)}` : range;
    }
    case "area_model":
      return `Area model: ${spec.rows.join(" + ")} by ${spec.cols.join(" + ")}`;
    case "place_value":
      return `Place value chart for ${spec.number}`;
    case "tape_diagram":
      return `Tape diagram: ${spec.bars
        .map((b) => `${b.label} ${b.parts} ${b.parts === 1 ? "part" : "parts"}`)
        .join(", ")}`;
    case "coordinate_grid": {
      const n = spec.points.length;
      if (n === 0) return "Coordinate grid";
      const list = spec.points.map((p) => `(${p.x}, ${p.y})`).join(", ");
      return `Coordinate grid with ${n} ${n === 1 ? "point" : "points"}: ${list}`;
    }
    case "long_division": {
      const main = `Long division of ${spec.dividend} by ${spec.divisor}`;
      if (spec.throughStep === undefined) return `${main}, worked out step by step`;
      if (spec.throughStep === 0) return `${main}, set up and ready to start`;
      return `${main}, first ${spec.throughStep} ${spec.throughStep === 1 ? "step" : "steps"} shown`;
    }
    case "timeline": {
      const events = [...spec.events].sort((a, b) => a.year - b.year);
      const list = joinList(events.map((e) => `${e.label} (${formatYear(e.year)})`));
      return `Timeline from ${formatYear(spec.min)} to ${formatYear(spec.max)}: ${list}`;
    }
    case "cycle_diagram":
      return `Cycle${spec.title ? ` (${spec.title})` : ""} with ${spec.stages.length} stages: ${spec.stages.join(", then ")}, and back around`;
    case "flow_chain":
      return `Chain${spec.title ? ` (${spec.title})` : ""}: ${spec.items.join(", then ")}`;
  }
}

export type MessageSegment =
  | { kind: "text"; text: string }
  | { kind: "visual"; spec: VisualSpec }
  | { kind: "visual-pending" }
  | { kind: "visual-invalid"; raw: string };

export interface SplitOptions {
  /** True while the reply is still arriving: an unfinished block is "pending". */
  streaming?: boolean;
}

const VISUAL_TYPES = [
  "fraction_bar",
  "number_line",
  "area_model",
  "place_value",
  "tape_diagram",
  "coordinate_grid",
  "long_division",
  "timeline",
  "cycle_diagram",
  "flow_chain",
];
const VISUAL_FENCE = "```visual";
// Tolerates what models actually write: indentation, text before the fence,
// different letter case, and JSON starting on the fence line.
const OPEN_FENCE = /^([^`]*)```[ \t]*visual\b[ \t]*(.*)$/i;
const ANY_FENCE = /^\s*```/;
const CLOSE_FENCE = /^\s*```\s*$/;
const GLUED_CLOSE = /```\s*$/;

type RawPart =
  | { kind: "text"; lines: string[] }
  | { kind: "block"; body: string }
  | { kind: "pending" };

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

// A json or unlabelled code fence whose body is a picture spec is a picture
// the model fenced wrongly. It must not reach the child as a block of JSON.
function looksLikeVisual(body: string): boolean {
  try {
    const value = JSON.parse(body);
    return typeof value === "object" && value !== null && VISUAL_TYPES.includes(value.type);
  } catch {
    return false;
  }
}

// Line-by-line scan. Tracks other code fences so that their contents and
// closing lines are never mistaken for a picture block.
function scan(content: string, streaming: boolean): RawPart[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const parts: RawPart[] = [];
  let text: string[] = [];

  const flushText = () => {
    if (text.length) parts.push({ kind: "text", lines: text });
    text = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const open = OPEN_FENCE.exec(line);

    if (open) {
      if (open[1].trim()) text.push(open[1].trimEnd());
      flushText();

      // Body lines, each remembering which line follows it.
      const body: { text: string; next: number }[] = [];
      let closed = false;
      let next = i + 1;
      const take = (raw: string, following: number) => {
        if (GLUED_CLOSE.test(raw)) {
          const rest = raw.replace(GLUED_CLOSE, "");
          if (rest.trim()) body.push({ text: rest, next: following });
          closed = true;
        } else {
          body.push({ text: raw, next: following });
        }
        next = following;
      };

      if (open[2].trim()) take(open[2], i + 1);
      while (!closed && next < lines.length) take(lines[next], next + 1);

      if (closed) {
        parts.push({ kind: "block", body: body.map((b) => b.text).join("\n") });
        i = next;
        continue;
      }
      if (streaming) {
        parts.push({ kind: "pending" });
        break;
      }

      // The message is finished but the fence never closed. Take the shortest
      // run of lines that parses as JSON as the block; failing that, give up
      // on the lines up to the first blank one. Either way the text after it
      // is kept.
      let end = body.findIndex((_, k) => isJson(body.slice(0, k + 1).map((b) => b.text).join("\n")));
      if (end === -1) {
        const blank = body.findIndex((b) => !b.text.trim());
        end = blank === -1 ? body.length - 1 : Math.max(0, blank - 1);
      }
      const used = body.slice(0, end + 1);
      parts.push({ kind: "block", body: used.map((b) => b.text).join("\n") });
      i = used.length ? used[used.length - 1].next : i + 1;
      continue;
    }

    if (ANY_FENCE.test(line)) {
      const info = line.trim().slice(3).trim().toLowerCase();
      const maybeVisual = info === "" || info === "json";
      let close = i + 1;
      while (close < lines.length && !CLOSE_FENCE.test(lines[close])) close++;
      const body = lines.slice(i + 1, close).join("\n");

      if (close < lines.length) {
        if (maybeVisual && looksLikeVisual(body)) {
          flushText();
          parts.push({ kind: "block", body });
        } else {
          text.push(...lines.slice(i, close + 1));
        }
        i = close + 1;
        continue;
      }

      if (streaming) {
        // A fence still arriving ("```", "```vis") would flash as a code
        // block, and a json fence may be a picture: show the placeholder.
        const halfFence = i === lines.length - 1 && VISUAL_FENCE.startsWith(line.trim().toLowerCase());
        if (halfFence || (maybeVisual && body.trimStart().startsWith("{"))) {
          flushText();
          parts.push({ kind: "pending" });
          break;
        }
      }
      text.push(...lines.slice(i));
      break;
    }

    text.push(line);
    i++;
  }

  flushText();
  return parts;
}

function parseBlock(body: string): VisualSpec | null {
  try {
    const result = visualSpecSchema.safeParse(JSON.parse(body));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function splitMessageContent(content: string, options: SplitOptions = {}): MessageSegment[] {
  const segments: MessageSegment[] = [];
  for (const part of scan(content, options.streaming ?? false)) {
    if (part.kind === "text") {
      const text = part.lines.join("\n").replace(/^\n+|\n+$/g, "");
      if (text.trim()) segments.push({ kind: "text", text });
    } else if (part.kind === "pending") {
      segments.push({ kind: "visual-pending" });
    } else {
      const spec = parseBlock(part.body);
      segments.push(spec ? { kind: "visual", spec } : { kind: "visual-invalid", raw: part.body });
    }
  }
  return segments;
}

// For places that cannot show a picture (the parent email): a valid picture
// becomes a short description and a broken one a plain marker. Text is never
// dropped.
export function replaceVisualsWithText(content: string): string {
  const lines: string[] = [];
  for (const part of scan(content, false)) {
    if (part.kind === "text") {
      lines.push(...part.lines);
    } else if (part.kind === "block") {
      const spec = parseBlock(part.body);
      lines.push(spec ? `[picture: ${describeVisual(spec)}]` : "[picture]");
    }
  }
  return lines.join("\n");
}

export function countVisuals(content: string): { valid: number; invalid: number } {
  let valid = 0;
  let invalid = 0;
  for (const segment of splitMessageContent(content)) {
    if (segment.kind === "visual") valid++;
    else if (segment.kind !== "text") invalid++;
  }
  return { valid, invalid };
}
