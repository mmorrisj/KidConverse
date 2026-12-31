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
    expect(ok({ type: "long_division", dividend: 84, divisor: 4 })).toBe(true);
    expect(ok({ type: "long_division", dividend: 7425, divisor: 6, throughStep: 2 })).toBe(true);
    expect(ok({ type: "long_division", dividend: 985, divisor: 24, throughStep: 0 })).toBe(true);
    expect(ok({ type: "timeline", min: 1600, max: 1800, events: [{ year: 1607, label: "Jamestown" }] })).toBe(true);
    expect(ok({ type: "timeline", min: -800, max: 500, events: [{ year: -753, label: "Rome founded" }, { year: 476, label: "Rome falls" }] })).toBe(true);
    expect(ok({ type: "cycle_diagram", title: "Water cycle", stages: ["Evaporation", "Condensation", "Precipitation"] })).toBe(true);
    expect(ok({ type: "cycle_diagram", stages: ["Egg", "Caterpillar", "Chrysalis", "Butterfly"] })).toBe(true);
    expect(ok({ type: "flow_chain", title: "Food chain", items: ["Grass", "Grasshopper", "Frog", "Hawk"] })).toBe(true);
    expect(ok({ type: "flow_chain", items: ["Cause", "Effect"] })).toBe(true);
  });

  // One long event name must not cost the student the whole picture: labels
  // are display text, not answers, so they are shortened instead of rejected.
  // Math pictures stay strict about their labels.
  it("shortens long timeline labels instead of rejecting the picture", () => {
    const parse = (label: string) =>
      visualSpecSchema.safeParse({ type: "timeline", min: 1860, max: 1880, events: [{ year: 1877, label }] });

    const slightlyLong = parse("Federal troops leave the South"); // 30 chars
    expect(slightlyLong.success).toBe(true);
    if (slightlyLong.success && slightlyLong.data.type === "timeline") {
      expect(slightlyLong.data.events[0].label).toBe("Federal troops leave the South");
    }

    const tooLong = parse("The federal government withdraws the last of its troops from the South");
    expect(tooLong.success).toBe(true);
    if (tooLong.success && tooLong.data.type === "timeline") {
      const label = tooLong.data.events[0].label;
      expect(label.length).toBeLessThanOrEqual(40);
      expect(label.endsWith("…")).toBe(true);
    }

    expect(parse("").success).toBe(false); // empty is still not a label
    // Number-line labels stay strict: a long one is wrong, not shortened.
    expect(ok({ type: "number_line", min: 0, max: 5, step: 1, points: [{ value: 2, label: "a very long label" }] })).toBe(false);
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
    expect(ok({ type: "long_division", dividend: 3, divisor: 4 })).toBe(false);          // dividend below divisor
    expect(ok({ type: "long_division", dividend: 123456, divisor: 4 })).toBe(false);     // dividend too long
    expect(ok({ type: "long_division", dividend: 84, divisor: 1 })).toBe(false);
    expect(ok({ type: "long_division", dividend: 84, divisor: 4, throughStep: 6 })).toBe(false);
    expect(ok({ type: "long_division", dividend: 84.5, divisor: 4 })).toBe(false);
    expect(ok({ type: "timeline", min: 1800, max: 1600, events: [{ year: 1700, label: "Event" }] })).toBe(false); // min above max
    expect(ok({ type: "timeline", min: 1600, max: 1800, events: [{ year: 1500, label: "Too early" }] })).toBe(false); // event off the line
    expect(ok({ type: "timeline", min: 1600, max: 1800, events: [] })).toBe(false);
    expect(ok({ type: "timeline", min: 1600, max: 1800, events: [{ year: 1607.5, label: "Jamestown" }] })).toBe(false);
    expect(ok({ type: "cycle_diagram", stages: ["One", "Two"] })).toBe(false); // too few stages
    expect(ok({ type: "cycle_diagram", stages: ["A really very long stage name", "Two", "Three"] })).toBe(false);
    expect(ok({ type: "flow_chain", items: ["Alone"] })).toBe(false); // a chain needs two
    expect(ok({ type: "flow_chain", items: ["A", "B", "C", "D", "E", "F", "G"] })).toBe(false); // too many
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
    expect(describeVisual({ type: "long_division", dividend: 84, divisor: 4 })).toBe("Long division of 84 by 4, worked out step by step");
    expect(describeVisual({ type: "long_division", dividend: 84, divisor: 4, throughStep: 0 })).toBe("Long division of 84 by 4, set up and ready to start");
    expect(describeVisual({ type: "long_division", dividend: 84, divisor: 4, throughStep: 1 })).toBe("Long division of 84 by 4, first 1 step shown");
    expect(
      describeVisual({ type: "timeline", min: 1600, max: 1800, events: [{ year: 1776, label: "Independence" }, { year: 1607, label: "Jamestown" }] }),
    ).toBe("Timeline from 1600 to 1800: Jamestown (1607) and Independence (1776)");
    expect(
      describeVisual({ type: "timeline", min: -800, max: 500, events: [{ year: -753, label: "Rome founded" }] }),
    ).toBe("Timeline from 800 BC to 500: Rome founded (753 BC)");
    expect(
      describeVisual({ type: "cycle_diagram", title: "Water cycle", stages: ["Evaporation", "Condensation", "Precipitation"] }),
    ).toBe("Cycle (Water cycle) with 3 stages: Evaporation, then Condensation, then Precipitation, and back around");
    expect(describeVisual({ type: "flow_chain", items: ["Grass", "Grasshopper", "Hawk"] })).toBe(
      "Chain: Grass, then Grasshopper, then Hawk",
    );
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
    expect(splitMessageContent('Look:\n```visual\n{"type":"fra', { streaming: true }).map((s) => s.kind)).toEqual(["text", "visual-pending"]);
  });
  it("marks a half-streamed fence pending", () => {
    expect(splitMessageContent("Look:\n```vis", { streaming: true }).map((s) => s.kind)).toEqual(["text", "visual-pending"]);
    expect(splitMessageContent("Look:\n```", { streaming: true }).map((s) => s.kind)).toEqual(["text", "visual-pending"]);
  });
  it("leaves other code fences in the text", () => {
    const md = "Try:\n```python\nprint(1)\n```\nDone";
    expect(splitMessageContent(md)).toEqual([{ kind: "text", text: md }]);
  });
});

describe("replaceVisualsWithText / countVisuals", () => {
  it("substitutes a description for a valid block and drops invalid ones", () => {
    expect(replaceVisualsWithText(`A\n${block(bar)}\nB`)).toBe("A\n[picture: Fraction bar: 3 of 4 equal parts shaded]\nB");
    expect(replaceVisualsWithText(`A\n${block("{bad")}\nB`)).toBe("A\n[picture]\nB");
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

describe("review fixes: finished messages never stay pending", () => {
  const kinds = (c: string, streaming = false) => splitMessageContent(c, { streaming }).map((s) => s.kind);

  it("accepts a closing fence glued to the JSON line", () => {
    const segs = splitMessageContent("A\n```visual\n" + bar + "```\nWhat do you notice?");
    expect(segs.map((s) => s.kind)).toEqual(["text", "visual", "text"]);
    expect(segs[2]).toEqual({ kind: "text", text: "What do you notice?" });
  });
  it("recovers the picture and the following text when the closing fence is missing", () => {
    const segs = splitMessageContent("A\n```visual\n" + bar + "\n\nWhat do you notice?");
    expect(segs.map((s) => s.kind)).toEqual(["text", "visual", "text"]);
    expect(segs[2]).toEqual({ kind: "text", text: "What do you notice?" });
  });
  it("marks a truncated block invalid, not pending, once the message is finished", () => {
    expect(kinds('A\n```visual\n{"type":"fra')).toEqual(["text", "visual-invalid"]);
    expect(kinds('A\n```visual\n{"type":"fra', true)).toEqual(["text", "visual-pending"]);
  });
  it("keeps the text after an unparseable unclosed block", () => {
    const segs = splitMessageContent("A\n```visual\n{oops\n\nStill here");
    expect(segs.map((s) => s.kind)).toEqual(["text", "visual-invalid", "text"]);
    expect(segs[2]).toEqual({ kind: "text", text: "Still here" });
  });
  it("does not show a finished message's stray fence as a pending picture", () => {
    expect(kinds("Done\n```")).toEqual(["text"]);
  });
});

describe("review fixes: mis-fenced picture blocks never show as JSON", () => {
  const kinds = (c: string, streaming = false) => splitMessageContent(c, { streaming }).map((s) => s.kind);

  it("accepts an indented fence", () => {
    expect(kinds("1. Look:\n   ```visual\n   " + bar + "\n   ```")).toEqual(["text", "visual"]);
  });
  it("accepts JSON on the fence line", () => {
    expect(kinds("```visual " + bar + "\n```")).toEqual(["visual"]);
  });
  it("accepts a fence that follows text on the same line", () => {
    const segs = splitMessageContent("Look: ```visual\n" + bar + "\n```");
    expect(segs.map((s) => s.kind)).toEqual(["text", "visual"]);
    expect(segs[0]).toEqual({ kind: "text", text: "Look:" });
  });
  it("accepts a different letter case", () => {
    expect(kinds("```Visual\n" + bar + "\n```")).toEqual(["visual"]);
  });
  it("treats a json or bare fence holding a picture spec as a picture", () => {
    expect(kinds("```json\n" + bar + "\n```")).toEqual(["visual"]);
    expect(kinds("```\n" + bar + "\n```")).toEqual(["visual"]);
    expect(kinds('```json\n{"type":"fraction_bar","numerator":3,"denominator":0}\n```')).toEqual(["visual-invalid"]);
  });
  it("leaves ordinary json code blocks alone", () => {
    const md = '```json\n{"name": "Sam"}\n```';
    expect(splitMessageContent(md)).toEqual([{ kind: "text", text: md }]);
  });
  it("shows a placeholder while a json-fenced object is still streaming", () => {
    expect(kinds('Look:\n```json\n{"type":"fra', true)).toEqual(["text", "visual-pending"]);
  });
  it("counts mis-fenced invalid pictures", () => {
    expect(countVisuals('```json\n{"type":"fraction_bar","numerator":3,"denominator":0}\n```')).toEqual({ valid: 0, invalid: 1 });
  });
});

describe("review fixes: schema rejects what cannot be drawn legibly", () => {
  it("rejects labels that do not fit", () => {
    expect(ok({ type: "tape_diagram", bars: [{ label: "Chocolate cupcakes", parts: 3 }] })).toBe(false);
    expect(ok({ type: "tape_diagram", bars: [{ label: "Cats", parts: 3, partLabel: "5 apples" }] })).toBe(false);
    expect(ok({ type: "tape_diagram", bars: [{ label: "Cats", parts: 3 }], total: "30 students in all" })).toBe(false);
    expect(ok({ type: "number_line", min: 0, max: 10, step: 1, points: [{ value: 0, label: "start here!!" }] })).toBe(false);
    expect(ok({ type: "coordinate_grid", xMin: 0, xMax: 5, yMin: 0, yMax: 5, points: [{ x: 1, y: 1, label: "ABCD" }] })).toBe(false);
  });
  it("rejects empty labels", () => {
    expect(ok({ type: "number_line", min: 0, max: 10, step: 1, points: [{ value: 0, label: "" }] })).toBe(false);
    expect(ok({ type: "tape_diagram", bars: [{ label: "", parts: 3 }] })).toBe(false);
  });
  it("rejects a step that produces no ticks or unreadable labels", () => {
    expect(ok({ type: "number_line", min: 0, max: 1, step: 10000000000, points: [] })).toBe(false);
    expect(ok({ type: "number_line", min: 0, max: 0.000001, step: 0.0000001, points: [] })).toBe(false);
  });
  it("rejects coordinate grids far from the origin", () => {
    expect(ok({ type: "coordinate_grid", xMin: 1000000, xMax: 1000010, yMin: 0, yMax: 5, points: [] })).toBe(false);
  });
});
