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

describe("splitMessageContent with other code fences", () => {
  it("does not treat the closing fence of another code block as a pending picture", () => {
    const md = "Try:\n```python\nprint(1)\n```";
    expect(splitMessageContent(md)).toEqual([{ kind: "text", text: md }]);
  });
});
