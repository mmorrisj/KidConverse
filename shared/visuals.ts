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

const lineLabel = z.string().max(12).optional();

const numberLineSchema = z.object({
  type: z.literal("number_line"),
  min: z.number().finite(),
  max: z.number().finite(),
  step: z.number().finite().positive().optional(),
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
        label: z.string().max(20),
        parts: z.number().int().min(1).max(12),
        partLabel: z.string().max(8).optional(),
      }),
    )
    .min(1)
    .max(3),
  total: z.string().max(20).optional(),
});

const coordinateGridSchema = z.object({
  type: z.literal("coordinate_grid"),
  xMin: z.number().int(),
  xMax: z.number().int(),
  yMin: z.number().int(),
  yMax: z.number().int(),
  points: z
    .array(z.object({ x: z.number().finite(), y: z.number().finite(), label: z.string().max(4).optional() }))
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
        if (values.some((v) => v < spec.min - EPSILON || v > spec.max + EPSILON)) {
          fail("value is off the line");
        }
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
  }
}

export type MessageSegment =
  | { kind: "text"; text: string }
  | { kind: "visual"; spec: VisualSpec }
  | { kind: "visual-pending" }
  | { kind: "visual-invalid"; raw: string };

const VISUAL_FENCE = "```visual";
const OPEN_FENCE = /^```visual\s*$/;
const CLOSE_FENCE = /^```\s*$/;

type RawPart =
  | { kind: "text"; lines: string[] }
  | { kind: "block"; body: string; closed: boolean };

// Line-by-line scan. Tracks other code fences so that their contents and
// closing lines are never mistaken for a picture block.
function scan(content: string): RawPart[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const parts: RawPart[] = [];
  let text: string[] = [];
  let inOtherFence = false;

  const flushText = () => {
    if (text.length) parts.push({ kind: "text", lines: text });
    text = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (inOtherFence) {
      text.push(line);
      if (CLOSE_FENCE.test(line)) inOtherFence = false;
      continue;
    }

    if (OPEN_FENCE.test(line)) {
      flushText();
      const body: string[] = [];
      let closed = false;
      for (i++; i < lines.length; i++) {
        if (CLOSE_FENCE.test(lines[i])) {
          closed = true;
          break;
        }
        body.push(lines[i]);
      }
      parts.push({ kind: "block", body: body.join("\n"), closed });
      continue;
    }

    // A fence still arriving over the stream ("```", "```vis") would flash as
    // a code block; treat it as a picture that has not finished yet.
    const isLast = i === lines.length - 1;
    const trimmed = line.trimEnd();
    if (isLast && trimmed.length >= 3 && VISUAL_FENCE.startsWith(trimmed)) {
      flushText();
      parts.push({ kind: "block", body: "", closed: false });
      continue;
    }

    if (line.startsWith("```")) inOtherFence = true;
    text.push(line);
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

export function splitMessageContent(content: string): MessageSegment[] {
  const segments: MessageSegment[] = [];
  for (const part of scan(content)) {
    if (part.kind === "text") {
      const text = part.lines.join("\n").replace(/^\n+|\n+$/g, "");
      if (text.trim()) segments.push({ kind: "text", text });
    } else if (!part.closed) {
      segments.push({ kind: "visual-pending" });
    } else {
      const spec = parseBlock(part.body);
      segments.push(spec ? { kind: "visual", spec } : { kind: "visual-invalid", raw: part.body });
    }
  }
  return segments;
}

// For places that cannot show a picture (the parent email): a valid picture
// becomes a short description, anything else is dropped.
export function replaceVisualsWithText(content: string): string {
  const lines: string[] = [];
  for (const part of scan(content)) {
    if (part.kind === "text") {
      lines.push(...part.lines);
    } else if (part.closed) {
      const spec = parseBlock(part.body);
      if (spec) lines.push(`[picture: ${describeVisual(spec)}]`);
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
