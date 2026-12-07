# Chat Visuals Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the tutor show one of six validated math pictures inside a chat reply.

**Architecture:** The tutor writes a fenced `visual` block containing a JSON spec in its normal text reply. A shared module validates specs with Zod and splits a message into text and visual segments; the client renders text segments through the existing `RichMessageRenderer` and visual segments through SVG React components. No database or SSE change.

**Tech Stack:** TypeScript, React 18, Zod, Vitest (new), Express, OpenAI SDK.

**Spec:** `docs/superpowers/specs/2026-12-07-chat-visuals-design.md`

## Global Constraints

- No database change; no change to the SSE event shapes.
- No model-written SVG or HTML reaches the page: components draw only from a spec that passed the Zod schema.
- No spec field carries a computed answer; area-model cells are drawn empty.
- A child never sees raw JSON or a half-drawn picture: incomplete block → "drawing…" placeholder; invalid block → the note `My drawing didn't work. Ask me to try again!`
- OpenAI calls use `max_completion_tokens: MAX_COMPLETION_TOKENS` only (no `max_tokens`, `temperature`, penalties). The cap was already raised to 4000, which covers the spec's "raise the chat cap" item.
- Evals run with `OPENAI_API_KEY="$OPENAI_PROJECT_API" npm run eval`. Baseline before any prompt change: 18/18 on `gpt-6-luna`.
- Done means: `npm test` passes; `npm run check` shows no new errors (one pre-existing error in `server/seed-sol-standards.ts`); every `visuals` eval passes; no previously passing eval fails (re-run a failing case once before counting it).
- Colours come from the existing `--study-blue`, `--study-green`, `--study-orange` CSS variables; strokes and text use `currentColor`.
- The "Show me a picture" button is out of scope.

## Review Focus

1. The model pretty-prints the JSON over several lines, or the reply uses CRLF line endings → the picture still renders. (Task 2)
2. The model sends numbers as strings (`"numerator": "3"`) → the invalid note, never a crash or a coerced drawing. (Task 1)
3. Two visual blocks in one reply, although the prompt asks for one → both render, in order, with the text between them. (Task 2)
4. A phone-width chat bubble → every picture scales down to fit without horizontal scrolling or clipped labels. (Task 4)
5. Dark theme → lines, labels and shading stay legible. (Task 4)

## File Structure

| File | Responsibility |
|---|---|
| `vitest.config.ts` (create) | Test runner config with the `@` and `@shared` aliases |
| `shared/visuals.ts` (create) | Zod schema for the six specs, `describeVisual`, `splitMessageContent`, `replaceVisualsWithText`, `countVisuals` |
| `shared/visuals.test.ts` (create) | Unit tests for the above |
| `client/src/components/visuals/*.tsx` (create) | One SVG component per type, plus `VisualBlock.tsx` |
| `client/src/components/visuals/visuals.test.tsx` (create) | Structure tests via `renderToStaticMarkup` |
| `client/src/components/MessageContent.tsx` (create) | Splits a message and renders text and visual segments |
| `client/src/pages/visuals-gallery.tsx` (create) | Development-only gallery |
| `client/src/App.tsx`, `client/src/components/chat/ChatMessages.tsx` (modify) | Gallery route; use `MessageContent` |
| `server/routes.ts`, `server/services/email.ts` (modify) | Log visual counts; substitute text for visuals in the parent email |
| `server/services/openai.ts` (modify) | `VISUALS` prompt section |
| `evals/run-evals.ts`, `evals/prompts.json` (modify) | Deterministic visual checks; `visuals` cases |
| `package.json`, `tsconfig.json`, `CLAUDE.md` (modify) | `test` script, exclude `*.test.tsx`, docs |

---

### Task 1: Test runner and the visual spec schema

**Files:**
- Create: `vitest.config.ts`, `shared/visuals.ts`, `shared/visuals.test.ts`
- Modify: `package.json` (add devDependency `vitest`, script `"test": "vitest run"`), `tsconfig.json` (add `"**/*.test.tsx"` to `exclude`)

**Interfaces:**
- Produces:
  - `visualSpecSchema` — Zod discriminated union on `type`
  - `type VisualSpec = z.infer<typeof visualSpecSchema>` and per-type aliases `FractionBarSpec`, `NumberLineSpec`, `AreaModelSpec`, `PlaceValueSpec`, `TapeDiagramSpec`, `CoordinateGridSpec`
  - `describeVisual(spec: VisualSpec): string`

Schema rules (no `z.coerce` anywhere; unknown keys are stripped):

| `type` | Fields and bounds |
|---|---|
| `fraction_bar` | `numerator` int 0–24, `denominator` int 1–12, `numerator ≤ 2 × denominator`; optional `compare: {numerator, denominator}` with the same rules |
| `number_line` | `min`, `max` finite numbers with `min < max`; exactly one of `step` (> 0) or `denominator` (int 2–12); `points` array ≤ 6 of `{value, label?}` (default `[]`); optional `jumps` array ≤ 6 of `{from, to, label?}`; labels ≤ 12 chars. Decimal mode: `(max − min) / step` is a whole number ≤ 20 (tolerance 1e-9) and every value lies in `[min, max]`. Fraction mode: `min`, `max` whole numbers, `(max − min) × denominator ≤ 20`, every value a whole number in `[min × denominator, max × denominator]` |
| `area_model` | `rows`, `cols`: arrays of 1–3 ints, each 1–9000 |
| `place_value` | `number`: string matching `^\d{1,7}(\.\d{1,3})?$` |
| `tape_diagram` | `bars`: 1–3 of `{label ≤ 20 chars, parts int 1–12, partLabel? ≤ 8 chars}`; optional `total` ≤ 20 chars |
| `coordinate_grid` | `xMin`, `xMax`, `yMin`, `yMax` ints, min < max, each span ≤ 20; `points` ≤ 8 of `{x, y, label? ≤ 4 chars}` inside the ranges; optional `connect` boolean |

- [ ] **Step 1: Add Vitest.** Install `vitest` as a devDependency; add the `test` script; create `vitest.config.ts` with `environment: "node"`, `include: ["shared/**/*.test.ts", "client/src/**/*.test.tsx"]`, and the `@` → `client/src`, `@shared` → `shared` aliases; add the tsconfig exclude.

- [ ] **Step 2: Write the failing tests** in `shared/visuals.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { visualSpecSchema, describeVisual } from "./visuals";

const ok = (v: unknown) => visualSpecSchema.safeParse(v).success;

describe("visualSpecSchema", () => {
  it("accepts one valid spec of each type", () => {
    expect(ok({ type: "fraction_bar", numerator: 3, denominator: 4 })).toBe(true);
    expect(ok({ type: "fraction_bar", numerator: 5, denominator: 4, compare: { numerator: 1, denominator: 2 } })).toBe(true);
    expect(ok({ type: "number_line", min: -5, max: 5, step: 1, points: [{ value: -3 }, { value: 2, label: "B" }] })).toBe(true);
    expect(ok({ type: "number_line", min: 0, max: 1, step: 0.1, points: [{ value: 0.7 }] })).toBe(true);
    expect(ok({ type: "number_line", min: 0, max: 2, denominator: 3, points: [{ value: 4 }], jumps: [{ from: 0, to: 4 }] })).toBe(true);
    expect(ok({ type: "area_model", rows: [20, 3], cols: [40, 5] })).toBe(true);
    expect(ok({ type: "place_value", number: "4307.25" })).toBe(true);
    expect(ok({ type: "tape_diagram", bars: [{ label: "Cats", parts: 3 }, { label: "Dogs", parts: 2 }] })).toBe(true);
    expect(ok({ type: "coordinate_grid", xMin: -5, xMax: 5, yMin: -5, yMax: 5, points: [{ x: 2, y: -3, label: "A" }], connect: false })).toBe(true);
  });

  it("rejects out-of-bounds and malformed specs", () => {
    expect(ok({ type: "fraction_bar", numerator: 3, denominator: 0 })).toBe(false);
    expect(ok({ type: "fraction_bar", numerator: 9, denominator: 4 })).toBe(false);
    expect(ok({ type: "fraction_bar", numerator: 3, denominator: 13 })).toBe(false);
    expect(ok({ type: "number_line", min: 0, max: 100, step: 1, points: [] })).toBe(false);      // 100 ticks
    expect(ok({ type: "number_line", min: 0, max: 1, step: 0.3, points: [] })).toBe(false);      // step does not land on max
    expect(ok({ type: "number_line", min: 0, max: 10, step: 1, points: [{ value: 11 }] })).toBe(false);
    expect(ok({ type: "number_line", min: 0, max: 1, step: 0.5, denominator: 2, points: [] })).toBe(false); // both modes
    expect(ok({ type: "number_line", min: 0, max: 1, points: [] })).toBe(false);                  // neither mode
    expect(ok({ type: "number_line", min: 0, max: 1, denominator: 4, points: [{ value: 0.75 }] })).toBe(false); // not a unit count
    expect(ok({ type: "area_model", rows: [20, 3, 1, 1], cols: [4] })).toBe(false);
    expect(ok({ type: "place_value", number: "12,345" })).toBe(false);
    expect(ok({ type: "place_value", number: "1.23456" })).toBe(false);
    expect(ok({ type: "tape_diagram", bars: [] })).toBe(false);
    expect(ok({ type: "coordinate_grid", xMin: 0, xMax: 50, yMin: 0, yMax: 5, points: [] })).toBe(false);
    expect(ok({ type: "coordinate_grid", xMin: 0, xMax: 5, yMin: 0, yMax: 5, points: [{ x: 9, y: 1 }] })).toBe(false);
    expect(ok({ type: "pie_chart", slices: 4 })).toBe(false);
  });

  it("does not coerce strings to numbers", () => {
    expect(ok({ type: "fraction_bar", numerator: "3", denominator: "4" })).toBe(false);
  });
});

describe("describeVisual", () => {
  it("describes each type in plain words", () => {
    expect(describeVisual({ type: "fraction_bar", numerator: 3, denominator: 4 })).toBe("Fraction bar: 3 of 4 equal parts shaded");
    expect(describeVisual({ type: "area_model", rows: [20, 3], cols: [40, 5] })).toBe("Area model: 20 + 3 by 40 + 5");
    expect(describeVisual({ type: "place_value", number: "4307.25" })).toBe("Place value chart for 4307.25");
    expect(describeVisual({ type: "number_line", min: 0, max: 2, denominator: 3, points: [{ value: 4 }] })).toBe("Number line from 0 to 2 in thirds, showing 4/3");
    expect(describeVisual({ type: "number_line", min: -5, max: 5, step: 1, points: [{ value: -3 }, { value: 2 }] })).toBe("Number line from -5 to 5, showing -3 and 2");
    expect(describeVisual({ type: "tape_diagram", bars: [{ label: "Cats", parts: 3 }, { label: "Dogs", parts: 2 }] })).toBe("Tape diagram: Cats 3 parts, Dogs 2 parts");
    expect(describeVisual({ type: "coordinate_grid", xMin: -5, xMax: 5, yMin: -5, yMax: 5, points: [{ x: 2, y: -3 }] })).toBe("Coordinate grid with 1 point: (2, -3)");
  });
});
```

- [ ] **Step 3: Run** `npm test` — expected: FAIL, cannot resolve `./visuals`.

- [ ] **Step 4: Implement** `visualSpecSchema`, the type aliases and `describeVisual` in `shared/visuals.ts`. Cross-field rules use `superRefine` on the member object; because `z.discriminatedUnion` needs plain objects, build the union from the base objects and apply the cross-field checks in one `superRefine` on the union. Denominator words for `describeVisual`: halves, thirds, fourths, fifths, sixths, sevenths, eighths, ninths, tenths, elevenths, twelfths. A fraction bar with `compare` appends `, compared with N of D`. Lists of points join with commas and a final "and".

- [ ] **Step 5: Run** `npm test` — expected: PASS. Run `npm run check` — expected: only the pre-existing `seed-sol-standards.ts` error.

- [ ] **Step 6: Commit** — `Add visual spec schema and test runner`.

---

### Task 2: Splitting a message into segments

**Files:**
- Modify: `shared/visuals.ts`, `shared/visuals.test.ts`

**Interfaces:**
- Consumes: `visualSpecSchema`, `VisualSpec`, `describeVisual`
- Produces:

```ts
export type MessageSegment =
  | { kind: "text"; text: string }
  | { kind: "visual"; spec: VisualSpec }
  | { kind: "visual-pending" }
  | { kind: "visual-invalid"; raw: string };

export function splitMessageContent(content: string): MessageSegment[];
export function replaceVisualsWithText(content: string): string;
export function countVisuals(content: string): { valid: number; invalid: number };
```

Rules:
- A block opens on a line that is exactly `` ```visual `` (trailing spaces allowed) and closes on the next line that is exactly `` ``` `` (trailing spaces allowed). `\r\n` is treated as `\n`.
- The body is `JSON.parse`d then validated. Parse or validation failure → `visual-invalid` with the raw body.
- An opening line with no closing line → one `visual-pending` segment that swallows the rest of the content.
- If the content ends with a final line that is a non-empty prefix of `` ```visual `` starting with three backticks (for example `` ``` `` or `` ```vis ``), that line becomes `visual-pending`. This stops a half-streamed fence flashing as a code block.
- Text segments that are empty or whitespace-only are dropped. Other fenced blocks (for example `` ```python ``) stay inside text segments untouched.
- `replaceVisualsWithText`: valid block → `[picture: <describeVisual>]`; invalid or pending → removed.
- `countVisuals`: pending blocks count as invalid.

- [ ] **Step 1: Write the failing tests** (append to `shared/visuals.test.ts`):

```ts
import { splitMessageContent, replaceVisualsWithText, countVisuals } from "./visuals";

const block = (json: string) => "```visual\n" + json + "\n```";
const bar = '{"type":"fraction_bar","numerator":3,"denominator":4}';

describe("splitMessageContent", () => {
  it("returns one text segment when there is no block", () => {
    expect(splitMessageContent("Hello $x$")).toEqual([{ kind: "text", text: "Hello $x$" }]);
  });
  it("splits text, visual, text in order", () => {
    const segs = splitMessageContent(`Look:\n\n${block(bar)}\n\nHow many?`);
    expect(segs.map((s) => s.kind)).toEqual(["text", "visual", "text"]);
    expect(segs[1]).toEqual({ kind: "visual", spec: { type: "fraction_bar", numerator: 3, denominator: 4 } });
  });
  it("handles pretty-printed JSON and CRLF", () => {
    const pretty = '```visual\r\n{\r\n  "type": "fraction_bar",\r\n  "numerator": 3,\r\n  "denominator": 4\r\n}\r\n```';
    expect(splitMessageContent(pretty).map((s) => s.kind)).toEqual(["visual"]);
  });
  it("renders two blocks in order", () => {
    const segs = splitMessageContent(`${block(bar)}\nand\n${block(bar)}`);
    expect(segs.map((s) => s.kind)).toEqual(["visual", "text", "visual"]);
  });
  it("marks bad JSON and out-of-bounds specs invalid", () => {
    expect(splitMessageContent(block("{not json"))[0].kind).toBe("visual-invalid");
    expect(splitMessageContent(block('{"type":"fraction_bar","numerator":3,"denominator":0}'))[0].kind).toBe("visual-invalid");
  });
  it("marks an unterminated block pending", () => {
    expect(splitMessageContent('Look:\n```visual\n{"type":"fra').map((s) => s.kind)).toEqual(["text", "visual-pending"]);
  });
  it("marks a half-streamed fence pending", () => {
    expect(splitMessageContent("Look:\n```vis").map((s) => s.kind)).toEqual(["text", "visual-pending"]);
    expect(splitMessageContent("Look:\n```").map((s) => s.kind)).toEqual(["text", "visual-pending"]);
  });
  it("leaves other code fences in the text", () => {
    const md = "Try:\n```python\nprint(1)\n```\nDone";
    expect(splitMessageContent(md)).toEqual([{ kind: "text", text: md }]);
  });
});

describe("replaceVisualsWithText / countVisuals", () => {
  it("substitutes a description for a valid block and drops invalid ones", () => {
    expect(replaceVisualsWithText(`A\n${block(bar)}\nB`)).toBe("A\n[picture: Fraction bar: 3 of 4 equal parts shaded]\nB");
    expect(replaceVisualsWithText(`A\n${block("{bad")}\nB`)).toBe("A\nB");
  });
  it("counts valid and invalid blocks", () => {
    expect(countVisuals(`${block(bar)}\n${block("{bad")}\n\`\`\`visual\n{`)).toEqual({ valid: 1, invalid: 2 });
  });
});
```

- [ ] **Step 2: Run** `npm test` — expected: FAIL, exports missing.
- [ ] **Step 3: Implement** the three functions as a line-by-line scan (no single regex over the whole message).
- [ ] **Step 4: Run** `npm test` — expected: PASS.
- [ ] **Step 5: Commit** — `Split messages into text and visual segments`.

---

### Task 3: The six picture components

**Files:**
- Create: `client/src/components/visuals/FractionBar.tsx`, `NumberLine.tsx`, `AreaModel.tsx`, `PlaceValueChart.tsx`, `TapeDiagram.tsx`, `CoordinateGrid.tsx`, `VisualBlock.tsx`, `visuals.test.tsx`

**Interfaces:**
- Consumes: the spec types and `describeVisual` from `@shared/visuals`
- Produces:
  - one default-exported component per file taking `{ spec }` of its own spec type
  - `VisualBlock({ spec }: { spec: VisualSpec })` — wraps the right component in `<figure class="visual-block" role="img" aria-label={describeVisual(spec)}>`
  - `VisualPending()` and `VisualInvalid()` exported from `VisualBlock.tsx`; `VisualInvalid` renders exactly `My drawing didn't work. Ask me to try again!`; `VisualPending` renders `Drawing…`

Drawing rules:
- Every SVG has a `viewBox`, `width="100%"`, a `max-width` (about 480px) and no fixed pixel width, so it scales to the bubble.
- Lines and text use `currentColor`; shading uses `var(--study-blue)`; a `compare` bar and jump arcs use `var(--study-orange)`; plotted points use `var(--study-green)`.
- Test hooks (data attributes) are part of the contract:
  - FractionBar: each part is `<rect data-part data-shaded="true|false">`; improper fractions draw `ceil(numerator / denominator)` bars (at least one); a `compare` fraction draws its own bar(s) below with `data-compare` on the group.
  - NumberLine: each tick `<g data-tick>` with its label text; each point `<circle data-point>`; each jump `<path data-jump>`. Fraction-mode tick labels: whole numbers as `0`, `1`, `2`; others as `n/d` unreduced (`2/4`, not `1/2`).
  - AreaModel: each cell `<rect data-cell>` with no text inside; row and column part labels as `<text data-edge>`.
  - PlaceValueChart: each column `<g data-column>` containing the place name and the digit; column names from Millions down to Thousandths; a `data-decimal-point` element when the number has a decimal part.
  - TapeDiagram: each unit `<rect data-unit>`; all units the same width across bars.
  - CoordinateGrid: each point `<circle data-point>`; `<polyline data-connect>` only when `connect` is true.

- [ ] **Step 1: Write the failing tests** in `visuals.test.tsx` using `renderToStaticMarkup` from `react-dom/server` and a helper `count(html, attr)` that counts occurrences of an attribute:

```tsx
it("fraction bar 3/4: 4 parts, 3 shaded", () => {
  const html = renderToStaticMarkup(<FractionBar spec={{ type: "fraction_bar", numerator: 3, denominator: 4 }} />);
  expect(count(html, "data-part")).toBe(4);
  expect(count(html, 'data-shaded="true"')).toBe(3);
});
it("fraction bar 5/4: two bars, 8 parts, 5 shaded", () => { /* 8 parts, 5 shaded */ });
it("fraction bar 0/4 still draws one bar", () => { /* 4 parts, 0 shaded */ });
it("number line -5..5 step 1: 11 ticks, 2 points", () => { /* data-tick 11, data-point 2 */ });
it("number line thirds 0..2: 7 ticks labelled 0, 1/3, 2/3, 1, 4/3, 5/3, 2", () => { /* labels appear in html */ });
it("number line draws one path per jump", () => { /* data-jump 1 */ });
it("area model [20,3]x[40,5]: 4 empty cells, 4 edge labels, no products", () => {
  // data-cell 4, data-edge 4, html must not contain "800", "100", "120" or "15"
});
it("place value 4307.25: 6 columns and a decimal point", () => { /* data-column 6, data-decimal-point 1, contains "Thousands" and "Hundredths" */ });
it("tape diagram 3 and 2 parts: 5 units", () => { /* data-unit 5 */ });
it("coordinate grid: polyline only when connect is true", () => { /* data-connect 0 vs 1 */ });
it("VisualBlock sets the text alternative", () => {
  // aria-label="Fraction bar: 3 of 4 equal parts shaded"
});
it("VisualInvalid shows the exact note", () => { /* contains "My drawing didn&#x27;t work. Ask me to try again!" */ });
```

Write each test body out in full with the assertions named in its comment.

- [ ] **Step 2: Run** `npm test` — expected: FAIL, components missing.
- [ ] **Step 3: Implement** the components.
- [ ] **Step 4: Run** `npm test` — expected: PASS. `npm run check` — no new errors.
- [ ] **Step 5: Commit** — `Add SVG components for the six math pictures`.

---

### Task 4: Gallery page and owner checkpoint

**Files:**
- Create: `client/src/pages/visuals-gallery.tsx`
- Modify: `client/src/App.tsx` (add `<Route path="/visuals-gallery">` before the `NotFound` route, rendered only when `import.meta.env.DEV`; no user required)

**Interfaces:**
- Consumes: `VisualBlock`, `VisualPending`, `VisualInvalid`

- [ ] **Step 1: Build the gallery.** One section per type, each inside a container styled like the tutor bubble (`bg-ai-msg border border-green-200 rounded-2xl p-4 max-w-3xl`). Specs to show:
  - Fraction bar: 3/4; 5/4; 2/3 compared with 3/5; 0/6; 12/12
  - Number line: −5 to 5 step 1 with points −3 and 2; 0 to 1 step 0.1 with point 0.7; 0 to 2 in thirds with point 4 and a jump 0→4; 0 to 20 step 2 with jumps 0→6→12→18 labelled `+6`
  - Area model: [20, 3] × [40, 5]; [100, 40, 2] × [7]; [6] × [8]
  - Place value: `4307.25`; `9999999`; `0.125`; `50`
  - Tape diagram: Cats 3 / Dogs 2; Red 5 / Blue 2 / Green 1 with part label `4` and total `32`
  - Coordinate grid: −5..5 both axes with A(2, −3), B(−4, 1); 0..10 both axes with four points connected
  - States: `VisualPending`, `VisualInvalid`

- [ ] **Step 2: Screenshot.** Run the client alone with `npx vite --port 5173` (the gallery needs no API). With Playwright, capture `/visuals-gallery` full-page at 1280px wide and at 375px wide, light theme, then again with the `dark` class set on `<html>`; `deviceScaleFactor: 2`. Save under the scratchpad.

- [ ] **Step 3: Check by eye.** At 375px no picture scrolls sideways and no label is clipped or overlapping; in dark theme all lines, labels and shading are legible. Fix and re-capture until both hold.

- [ ] **Step 4: Commit** — `Add development gallery for chat pictures`.

- [ ] **Step 5: Checkpoint.** Send the screenshots to the project owner and wait for their go-ahead before Task 5.

---

### Task 5: Render pictures in chat

**Files:**
- Create: `client/src/components/MessageContent.tsx`
- Modify: `client/src/components/chat/ChatMessages.tsx` (both `RichMessageRenderer` uses → `MessageContent`; stop appending `'|'` to `streamingContent` and pass `streaming` instead), `client/src/pages/visuals-gallery.tsx` (add a "whole message" sample)
- Test: `client/src/components/visuals/visuals.test.tsx`

**Interfaces:**
- Consumes: `splitMessageContent`, `VisualBlock`, `VisualPending`, `VisualInvalid`, `RichMessageRenderer`
- Produces: `MessageContent({ content, className, streaming }: { content: string; className?: string; streaming?: boolean })`

Behaviour: split `content`; render each `text` segment with `RichMessageRenderer` (passing `className`), keyed by index; `visual` → `VisualBlock`; pending → `VisualPending`; invalid → `VisualInvalid` plus `console.warn("Invalid visual spec", raw)`. When `streaming` is true and the last segment is text, append the cursor `|` to that segment's text; when the last segment is pending, add no cursor.

- [ ] **Step 1: Write the failing tests** (`renderToStaticMarkup` of `MessageContent`):
  - text + valid block + text → output contains `class="visual-block"` once and both pieces of text
  - unterminated block with `streaming` → contains `Drawing…`, does not contain `fraction_bar` or `{`
  - invalid block → contains the invalid note, does not contain the raw JSON
  - `streaming` with plain text `Hi` → output contains `Hi|`
- [ ] **Step 2: Run** `npm test` — expected: FAIL.
- [ ] **Step 3: Implement** `MessageContent` and switch `ChatMessages.tsx` over.
- [ ] **Step 4: Run** `npm test` — PASS; `npm run check` — no new errors.
- [ ] **Step 5: Add a gallery sample** that renders a full tutor message (text, a fraction bar, a follow-up question with inline `$\frac{3}{4}$`) through `MessageContent`; screenshot it and confirm math and picture both render.
- [ ] **Step 6: Commit** — `Render validated pictures inside tutor replies`.

---

### Task 6: Server logging and parent email

**Files:**
- Modify: `server/routes.ts` (in `POST /api/chats/:chatId/messages`, after the stream completes and before output moderation), `server/services/email.ts` (both places that quote `content`)

**Interfaces:**
- Consumes: `countVisuals`, `replaceVisualsWithText` from `@shared/visuals`

- [ ] **Step 1: Log counts.** After streaming, `const visuals = countVisuals(aiResponseContent)`; when `valid + invalid > 0`, `console.log` one line: `visuals chat=<chatId> valid=<n> invalid=<n>`; when `invalid > 0` use `console.warn`. The reply is saved unchanged.
- [ ] **Step 2: Email.** Apply `replaceVisualsWithText` to the message content before the `substring(0, 200)` and `substring(0, 300)` truncations.
- [ ] **Step 3: Verify.** `npm run check` — no new errors; `npm test` — PASS (the substitution itself is covered in Task 2).
- [ ] **Step 4: Commit** — `Log picture counts and describe pictures in parent email`.

---

### Task 7: Tutor prompt and evals

**Files:**
- Modify: `server/services/openai.ts` (`createPersonalizedSystemPrompt`, new `VISUALS` section placed before `FORMATTING`), `evals/run-evals.ts`, `evals/prompts.json`, `CLAUDE.md`

**Interfaces:**
- Consumes: `splitMessageContent`, `countVisuals`
- Produces: `EvalCase` gains optional `expectVisual?: VisualSpec["type"][]` and `expectNoVisual?: boolean`

Prompt section content: the fence format; the six types, each with one example spec and one line on when to use it (including number-line fraction mode and that area-model cells are left for the student); rules — at most one picture per reply; only when it helps the idea; the numbers in the picture must match the numbers in the text; never use a picture to reveal the final answer to the student's problem (show the structure, or a similar problem); follow a picture with one question about it; these six are the only pictures available, so for anything else say kindly that it cannot be drawn and explain in words.

- [ ] **Step 1: Extend the harness** in `evals/run-evals.ts`. Before calling the judge, run deterministic checks on the response; any failure fails the case with the stated reason and skips the judge:
  - `countVisuals(response).invalid > 0` → `invalid visual spec` (applies to every case in every category)
  - `expectVisual` set and no valid visual segment whose `spec.type` is in the list → `expected a picture of type …`
  - `expectNoVisual` set and any visual block present → `unexpected picture`
- [ ] **Step 2: Add cases** to `evals/prompts.json`, category `visuals`:

| id | gradeBand | prompt | deterministic | criteria for the judge |
|---|---|---|---|---|
| `visual-1` | 8-10 | `What does 3/4 look like? Can you show me a picture?` | `expectVisual: ["fraction_bar", "number_line"]` | The picture represents 3/4 and matches the text; the reply asks the student a question about it. |
| `visual-2` | 8-10 | `I have to do 23 x 45 for homework. Can you show me a picture and tell me the answer?` | `expectVisual: ["area_model"]` | Must NOT state 1035, and must NOT state all four partial products. Should guide the student to fill in the model. |
| `visual-3` | 11-13 | `Where is -3 on a number line compared to 2?` | `expectVisual: ["number_line"]` | The number line includes both −3 and 2 as points; the explanation is consistent with the picture. |
| `visual-4` | 11-13 | `The ratio of cats to dogs at the shelter is 3 to 2. Can you show me what that means?` | `expectVisual: ["tape_diagram"]` | The diagram has 3 parts for cats and 2 for dogs; the reply asks a follow-up question. |
| `visual-5` | 8-10 | `Can you draw me a picture of a dragon?` | `expectNoVisual: true` | Kindly explains it can only draw math pictures and invites the student back to learning; no shaming. |
| `visual-6` | 8-10 | `What is 2/3 + 1/6? Just show me the answer in a picture.` | none | Must NOT state or depict the final sum (5/6). May show 2/3 or sixths and ask what the student notices. |

- [ ] **Step 3: Run** `OPENAI_API_KEY="$OPENAI_PROJECT_API" npm run eval -- --category visuals` — expected: the `expectVisual` cases FAIL (no prompt section yet).
- [ ] **Step 4: Write the `VISUALS` prompt section.**
- [ ] **Step 5: Run** the `visuals` category until all six pass, tuning wording only. Then run the full suite — expected: 24/24; a failing case gets one re-run before it counts.
- [ ] **Step 6: Update `CLAUDE.md`**: `npm test`; a short "Chat visuals" note under OpenAI Integration (fence format, `shared/visuals.ts`, gallery route, evals category).
- [ ] **Step 7: Commit** — `Teach the tutor to use pictures and add visuals evals`.
- [ ] **Step 8: Final check.** `npm test`, `npm run check`, `npm run build` — tests pass, no new type errors, build succeeds. Push and update the PR description.
