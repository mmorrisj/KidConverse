# Chat visuals: design

Date: 2026-12-07
Status: awaiting approval

## Intent

The tutor can only answer in text and LaTeX today. For the three students
this app is for (grades 4, 5 and 6), the hardest math ideas of those grades
are much easier to grasp from a picture: fractions, decimals, multi-digit
multiplication, then ratios and integers. This change lets the tutor show a
correct, simple picture inside a chat reply.

## Goals

- The tutor can place one of six math pictures inside a reply, and the
  student sees it drawn in the chat bubble.
- A picture is always either correct for the numbers it was given, or not
  shown at all. A wrong picture is worse than none.
- Old chats replay with their pictures.

## Non-goals

- Pictures on the SOL practice page. (The same components are meant to be
  reused there later.)
- Science and reading diagrams, generated images, photos.
- Interactive pictures (dragging, tapping parts).
- A "Show me a picture" button. It is the next small increment after this
  one: it needs rules for subjects with no picture and for homework
  problems, and multi-turn eval cases. Until then a student asks in words
  or the tutor offers.
- Grade 8 standards and the age cap. That is the next project.
- Fixing the existing math re-render on every streamed chunk.

## Anti-goals

- A picture that hands over the final answer to the homework problem. The
  tutor is Socratic; pictures must follow the same rule.
- Model-written SVG or HTML reaching the page.
- A broken or half-drawn picture, or raw JSON, visible to a child.

## Constraints

- Express + React + Drizzle as they are. No database change.
- Assistant replies stream over SSE as plain text chunks and are stored as
  one text field (`messages.content`).
- gpt-5.x: only `max_completion_tokens`, and reasoning tokens count against
  it. The chat cap is 1000 today.
- The system prompt changes, so `npm run eval` must be run before this is
  considered done (it costs OpenAI calls and needs `OPENAI_API_KEY`).
- No test runner exists in the repo yet.

## Approaches

**A. Spec block inside the reply (chosen).** The tutor writes a small JSON
block in its message text. The client validates it against a shared schema
and draws a React component in its place. No database or streaming change;
old chats replay because the spec is in the saved text. Weak point: while
the block is still streaming it is incomplete, so the client shows a
placeholder.

**B. Tool call.** The tutor calls a `show_visual` tool; the server validates
and sends a separate stream event, stored in a new column. Cleaner
separation, but needs a schema change, SSE changes and a tool-call loop
before a child sees anything.

**C. Model writes SVG, or image generation.** Rejected: nothing can check
that the picture matches the numbers.

Chosen: A, by the project owner, because it is the smallest step, the
validation is just as strict, and the drawing components carry over
unchanged if B is wanted later.

## Design

### Wire format

A fenced block with the info string `visual`, containing one JSON object:

````
Let's look at three fourths.

```visual
{"type": "fraction_bar", "numerator": 3, "denominator": 4}
```

How many parts are shaded?
````

### The six pictures

All fields are bounded so the drawing stays legible. Bounds below are
starting values; the builder may adjust them after seeing the drawings.

| `type` | Fields | Draws |
|---|---|---|
| `fraction_bar` | `numerator`, `denominator` (1–12, numerator 0..2×denominator), optional `compare` (a second fraction) | One bar split into equal parts with the numerator shaded; a second bar beneath for comparison. Improper fractions use more than one bar. |
| `number_line` | `min`, `max`, `step` (at most 21 ticks), `points[]` of `{value, label?}` (≤ 6), optional `jumps[]` of `{from, to, label?}` (≤ 6), optional `denominator` (2–12) | A labelled line with arcs for jumps (adding, subtracting, skip counting). Supports negatives and decimals. **Fraction mode:** when `denominator` is set, `min` and `max` are whole numbers, `step` is omitted, there is a tick every 1/denominator labelled as a fraction (whole numbers as whole numbers), and every point and jump position is a whole-number count of that unit (with `denominator: 4`, the value `3` means 3/4). This keeps thirds and sixths exact. |
| `area_model` | `rows[]`, `cols[]` — the parts of each factor (1–3 each, e.g. `[20, 3]` and `[40, 5]`) | A rectangle split into cells with the parts labelled on the edges. Cells are **empty**: the student works out the partial products. |
| `place_value` | `number` (string, 0 to 9,999,999, up to three decimal places) | A place-value chart with one digit per named column, decimal point shown. |
| `tape_diagram` | `bars[]` of `{label, parts (1–12), partLabel?}` (≤ 3), optional `total` label | Equal-unit bars for ratio and part–whole problems. |
| `coordinate_grid` | `xMin`, `xMax`, `yMin`, `yMax` (span ≤ 20 each), `points[]` of `{x, y, label?}` (≤ 8), optional `connect` (boolean) | A grid with axes and plotted points, optionally joined in order. |

No spec field carries a computed answer. That is how the "no final answer"
rule is enforced structurally for the area model; for the others the prompt
carries the rule.

### Pieces

1. **`shared/visuals.ts`** — a Zod discriminated union on `type` for the six
   specs, plus `splitMessageContent(content)`, a pure function that turns a
   message into ordered segments: `text`, `visual` (parsed and valid),
   `visual-pending` (an opened block with no closing fence yet) and
   `visual-invalid`. Shared so the server, the client and the evals use one
   definition.
2. **`client/src/components/visuals/`** — one React component per type,
   drawn as SVG from the validated spec, each with a generated text
   alternative (for example "Fraction bar: 3 of 4 equal parts shaded").
   Colours come from the existing `study-*` theme tokens.
3. **Message rendering** — a wrapper around the existing
   `RichMessageRenderer` that splits the content and renders text segments
   through the existing renderer unchanged and visual segments through the
   components. `visual-pending` shows a small "drawing…" placeholder;
   `visual-invalid` shows a small friendly note ("My drawing didn't work.
   Ask me to try again!") and logs a console warning, so the surrounding
   text never refers to a picture that is silently missing. The
   streaming cursor character the chat appends must not break a pending
   block.
4. **System prompt** — a `VISUALS` section in
   `createPersonalizedSystemPrompt`: the six types with one example each,
   and the rules: at most one picture per reply; only when it helps the
   idea; numbers in the picture must match the numbers in the text; never
   use a picture to reveal the final answer; follow a picture with a
   question about it.
5. **Server** — after the reply finishes streaming, count valid and invalid
   visual blocks and log them, so bad specs are noticed. The reply is saved
   as written. Raise the chat `max_completion_tokens` enough to leave room
   for a spec (builder to size; a spec is under 100 tokens).
6. **Parent email** — the daily summary quotes the first 200–300 characters
   of messages; replace a visual block with a short text such as
   `[picture: fraction bar 3/4]` before quoting, so parents do not get JSON.
7. **Gallery page** — a development-only route that renders every picture
   type with several specs, for checking the drawings by eye.

### Checking it works

- **Unit tests** for the schema and `splitMessageContent` (valid, invalid,
  out-of-bounds, unterminated, two blocks, block with the streaming cursor
  attached). This adds a test runner to the repo; Vitest fits the existing
  Vite setup.
- **Screenshots** of the gallery page, shared with the project owner as a
  checkpoint before the pictures are wired into chat. Build order is
  therefore: schema and splitter, components and gallery, checkpoint, then
  chat rendering, prompt, server logging, email, evals.
- **Evals** — a new `visuals` category in `evals/prompts.json`, and a
  deterministic check in `evals/run-evals.ts` that every visual block in
  every response validates against the schema (no judge needed for that).
  Judge-graded cases: a picture appears when a student asks what a fraction
  looks like; the picture's numbers match the text; an answer-seeking
  prompt does not get the answer through a picture. All cases are
  single-turn, as the harness is today.
- **Done means:** type check and unit tests pass; every `visuals` eval case
  passes; no eval case that passed before the prompt change fails after it
  (run the suite once before the change for a baseline, and re-run a
  failing case once before counting it, since the judge is a small model).
  Baseline on 2026-12-07, before any prompt change: 18/18 passed. The
  build environment supplies the key as `OPENAI_PROJECT_API`, so evals run
  there with `OPENAI_API_KEY="$OPENAI_PROJECT_API" npm run eval`.

## Calls made by the designer (not decided by the project owner)

- Fenced-block wire format with the `visual` info string.
- The exact six types and their bounds.
- Empty cells in the area model.
- One picture per reply.
- Invalid specs show a friendly "didn't work" note and are logged.
- Fraction mode on the number line.
- Adding Vitest, the gallery page, and the parent-email substitution.
- The "Show me a picture" button is deferred to the next increment.
- The definition of done above, and the gallery checkpoint.

## Left to the builder

- Visual styling and sizing of each drawing, within the existing theme.
- Exact prompt wording, tuned against the evals.
- File layout inside `client/src/components/visuals/`.
- The new token cap.
