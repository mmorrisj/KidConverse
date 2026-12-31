import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import FractionBar from "./FractionBar";
import NumberLine from "./NumberLine";
import AreaModel from "./AreaModel";
import PlaceValueChart from "./PlaceValueChart";
import TapeDiagram from "./TapeDiagram";
import CoordinateGrid from "./CoordinateGrid";
import LongDivision, { divisionSteps } from "./LongDivision";
import Timeline from "./Timeline";
import CycleDiagram from "./CycleDiagram";
import FlowChain from "./FlowChain";
import type { CycleDiagramSpec, FlowChainSpec, TimelineSpec } from "@shared/visuals";
import { VisualBlock, VisualInvalid, VisualPending } from "./VisualBlock";

const count = (html: string, needle: string) => html.split(needle).length - 1;
// Text content of every <text> element, in document order.
const texts = (html: string) =>
  Array.from(html.matchAll(/<text[^>]*>([^<]*)<\/text>/g)).map((m) => m[1]);

describe("FractionBar", () => {
  it("3/4: 4 parts, 3 shaded", () => {
    const html = renderToStaticMarkup(<FractionBar spec={{ type: "fraction_bar", numerator: 3, denominator: 4 }} />);
    expect(count(html, "data-part")).toBe(4);
    expect(count(html, 'data-shaded="true"')).toBe(3);
  });
  it("5/4: two bars, 8 parts, 5 shaded", () => {
    const html = renderToStaticMarkup(<FractionBar spec={{ type: "fraction_bar", numerator: 5, denominator: 4 }} />);
    expect(count(html, "data-part")).toBe(8);
    expect(count(html, 'data-shaded="true"')).toBe(5);
  });
  it("0/4 still draws one bar", () => {
    const html = renderToStaticMarkup(<FractionBar spec={{ type: "fraction_bar", numerator: 0, denominator: 4 }} />);
    expect(count(html, "data-part")).toBe(4);
    expect(count(html, 'data-shaded="true"')).toBe(0);
  });
  it("draws the compare fraction as its own bar", () => {
    const html = renderToStaticMarkup(
      <FractionBar spec={{ type: "fraction_bar", numerator: 2, denominator: 3, compare: { numerator: 3, denominator: 5 } }} />,
    );
    expect(count(html, "data-compare")).toBe(1);
    expect(count(html, "data-part")).toBe(8);
    expect(count(html, 'data-shaded="true"')).toBe(5);
  });
});

describe("NumberLine", () => {
  it("-5..5 step 1: 11 ticks, 2 points", () => {
    const html = renderToStaticMarkup(
      <NumberLine spec={{ type: "number_line", min: -5, max: 5, step: 1, points: [{ value: -3 }, { value: 2 }] }} />,
    );
    expect(count(html, "data-tick")).toBe(11);
    expect(count(html, "data-point")).toBe(2);
  });
  it("thirds 0..2: 7 ticks labelled as unreduced fractions", () => {
    const html = renderToStaticMarkup(
      <NumberLine spec={{ type: "number_line", min: 0, max: 2, denominator: 3, points: [{ value: 4 }] }} />,
    );
    expect(count(html, "data-tick")).toBe(7);
    expect(texts(html).slice(0, 7)).toEqual(["0", "1/3", "2/3", "1", "4/3", "5/3", "2"]);
  });
  it("decimal steps are labelled without float noise", () => {
    const html = renderToStaticMarkup(
      <NumberLine spec={{ type: "number_line", min: 0, max: 1, step: 0.1, points: [] }} />,
    );
    expect(texts(html).slice(0, 4)).toEqual(["0", "0.1", "0.2", "0.3"]);
  });
  it("draws one path per jump", () => {
    const html = renderToStaticMarkup(
      <NumberLine spec={{ type: "number_line", min: 0, max: 10, step: 1, points: [], jumps: [{ from: 0, to: 4, label: "+4" }] }} />,
    );
    expect(count(html, "data-jump")).toBe(1);
    expect(html).toContain("+4");
  });
});

describe("AreaModel", () => {
  it("[20,3] x [40,5]: 4 empty cells, 4 edge labels, no products", () => {
    const html = renderToStaticMarkup(<AreaModel spec={{ type: "area_model", rows: [20, 3], cols: [40, 5] }} />);
    expect(count(html, "data-cell")).toBe(4);
    expect(count(html, "data-edge")).toBe(4);
    expect(texts(html).sort()).toEqual(["20", "3", "40", "5"]);
  });
});

describe("PlaceValueChart", () => {
  it("4307.25: 6 columns and a decimal point", () => {
    const html = renderToStaticMarkup(<PlaceValueChart spec={{ type: "place_value", number: "4307.25" }} />);
    expect(count(html, "data-column")).toBe(6);
    expect(count(html, "data-decimal-point")).toBe(1);
    expect(html).toContain("Thousands");
    expect(html).toContain("Hundredths");
    expect(html).not.toContain("Millions");
  });
  it("whole number has no decimal point", () => {
    const html = renderToStaticMarkup(<PlaceValueChart spec={{ type: "place_value", number: "50" }} />);
    expect(count(html, "data-column")).toBe(2);
    expect(count(html, "data-decimal-point")).toBe(0);
  });
});

describe("TapeDiagram", () => {
  it("3 and 2 parts: 5 equal units", () => {
    const html = renderToStaticMarkup(
      <TapeDiagram spec={{ type: "tape_diagram", bars: [{ label: "Cats", parts: 3 }, { label: "Dogs", parts: 2 }] }} />,
    );
    expect(count(html, "data-unit")).toBe(5);
    const widths = new Set(Array.from(html.matchAll(/data-unit="true"[^>]*width="([^"]+)"/g)).map((m) => m[1]));
    expect(widths.size).toBe(1);
  });
});

describe("CoordinateGrid", () => {
  const base = { type: "coordinate_grid" as const, xMin: 0, xMax: 5, yMin: 0, yMax: 5, points: [{ x: 1, y: 1 }, { x: 4, y: 3 }] };
  it("plots each point", () => {
    expect(count(renderToStaticMarkup(<CoordinateGrid spec={base} />), "data-point")).toBe(2);
  });
  it("draws the polyline only when connect is true", () => {
    expect(count(renderToStaticMarkup(<CoordinateGrid spec={base} />), "data-connect")).toBe(0);
    expect(count(renderToStaticMarkup(<CoordinateGrid spec={{ ...base, connect: true }} />), "data-connect")).toBe(1);
  });
});

describe("Timeline", () => {
  it("draws a dot per event with names above and years below, endpoints included", () => {
    const spec: TimelineSpec = {
      type: "timeline",
      min: 1600,
      max: 1800,
      events: [
        { year: 1607, label: "Jamestown" },
        { year: 1776, label: "Independence" },
      ],
    };
    const html = renderToStaticMarkup(<Timeline spec={spec} />);
    expect(count(html, 'data-event="true"')).toBe(2);
    const t = texts(html);
    for (const expected of ["Jamestown", "Independence", "1600", "1607", "1776", "1800"]) {
      expect(t).toContain(expected);
    }
  });

  it("writes BC years in words and sorts events by year", () => {
    const spec: TimelineSpec = {
      type: "timeline",
      min: -800,
      max: 500,
      events: [
        { year: 476, label: "Rome falls" },
        { year: -753, label: "Rome founded" },
      ],
    };
    const t = texts(renderToStaticMarkup(<Timeline spec={spec} />));
    expect(t).toContain("800 BC");
    expect(t).toContain("753 BC");
    expect(t.indexOf("Rome founded")).toBeLessThan(t.indexOf("Rome falls"));
  });

  it("stacks clustered event names on extra rows instead of overprinting", () => {
    const spec: TimelineSpec = {
      type: "timeline",
      min: 1600,
      max: 1700,
      events: [
        { year: 1607, label: "Jamestown founded" },
        { year: 1609, label: "Starving Time" },
        { year: 1619, label: "Assembly meets" },
        { year: 1624, label: "Royal colony" },
        { year: 1699, label: "Capital moves" },
      ],
    };
    const html = renderToStaticMarkup(<Timeline spec={spec} />);
    const labels = [...html.matchAll(/<text([^>]*data-name="true"[^>]*)>([^<]*)<\/text>/g)].map((m) => ({
      x: Number(/ x="([-\d.]+)"/.exec(m[1])![1]),
      y: Number(/ y="([-\d.]+)"/.exec(m[1])![1]),
      // Mirrors the component's width estimate: 7px per character plus padding.
      half: (m[2].length * 7 + 8) / 2,
    }));
    expect(labels).toHaveLength(5);
    for (const a of labels) {
      for (const b of labels) {
        if (a === b) continue;
        const sameRow = a.y === b.y;
        const apart = Math.abs(a.x - b.x) >= a.half + b.half;
        expect(sameRow && !apart).toBe(false);
      }
    }
  });

  const RECONSTRUCTION: TimelineSpec = {
    type: "timeline",
    min: 1860,
    max: 1880,
    events: [
      { year: 1865, label: "13th Amendment" },
      { year: 1868, label: "14th Amendment" },
      { year: 1870, label: "15th Amendment" },
      { year: 1877, label: "Compromise of 1877" },
    ],
  };
  const APOLLO: TimelineSpec = {
    type: "timeline",
    min: 1960,
    max: 1975,
    events: ["Apollo 11 launches", "Eagle lands", "First moonwalk", "Splashdown"].map((label) => ({ year: 1969, label })),
  };

  it("never runs a connecting line through a label", () => {
    for (const spec of [RECONSTRUCTION, APOLLO]) {
      const html = renderToStaticMarkup(<Timeline spec={spec} />);
      const num = (attrs: string, name: string) => Number(new RegExp(` ${name}="([-\\d.]+)"`).exec(attrs)![1]);
      const lines = [...html.matchAll(/<line([^>]*data-connector="true"[^>]*)>/g)].map((m) => m[1]);
      const labels = [...html.matchAll(/<text([^>]*data-name="true"[^>]*)>([^<]*)<\/text>/g)];
      expect(lines.length).toBeGreaterThan(0);
      expect(labels).toHaveLength(4);
      for (const line of lines) {
        const [px, bottom, top] = [num(line, "x1"), num(line, "y1"), num(line, "y2")];
        expect(top).toBeLessThan(bottom);
        for (const [, attrs, label] of labels) {
          const beside = Math.abs(num(attrs, "x") - px) >= (label.length * 7) / 2;
          const y = num(attrs, "y");
          expect(beside || top >= y || bottom <= y - 10, `${label} at ${px}`).toBe(true);
        }
      }
    }
  });

  it("shows a year shared by four events once, with one dot", () => {
    const html = renderToStaticMarkup(<Timeline spec={APOLLO} />);
    expect(texts(html).filter((x) => x === "1969")).toHaveLength(1);
    expect(count(html, 'data-event="true"')).toBe(1);
    expect(texts(html)).toContain("Splashdown");
  });

  it("does not repeat an endpoint year that an event already shows", () => {
    const spec: TimelineSpec = {
      type: "timeline",
      min: 1607,
      max: 1800,
      events: [{ year: 1607, label: "Jamestown" }],
    };
    const t = texts(renderToStaticMarkup(<Timeline spec={spec} />));
    expect(t.filter((x) => x === "1607")).toHaveLength(1);
  });
});

describe("CycleDiagram", () => {
  const spec: CycleDiagramSpec = {
    type: "cycle_diagram",
    title: "Water cycle",
    stages: ["Evaporation", "Condensation", "Precipitation", "Collection"],
  };

  it("draws a dot and an arrow per stage, labels and title shown", () => {
    const html = renderToStaticMarkup(<CycleDiagram spec={spec} />);
    expect(count(html, 'data-stage="true"')).toBe(4);
    expect(count(html, 'data-arrow="true"')).toBe(4); // the loop closes
    const t = texts(html);
    for (const expected of ["Water cycle", "Evaporation", "Condensation", "Precipitation", "Collection"]) {
      expect(t).toContain(expected);
    }
  });

  it("works without a title and with the minimum three stages", () => {
    const html = renderToStaticMarkup(
      <CycleDiagram spec={{ type: "cycle_diagram", stages: ["Seed", "Sprout", "Plant"] }} />,
    );
    expect(count(html, 'data-stage="true"')).toBe(3);
    expect(count(html, 'data-arrow="true"')).toBe(3);
  });
});

describe("FlowChain", () => {
  const spec: FlowChainSpec = {
    type: "flow_chain",
    title: "Food chain",
    items: ["Grass", "Grasshopper", "Frog", "Hawk"],
  };

  it("draws a box per item and one fewer arrows, in order", () => {
    const html = renderToStaticMarkup(<FlowChain spec={spec} />);
    expect(count(html, 'data-box="true"')).toBe(4);
    expect(count(html, 'data-arrow="true"')).toBe(3); // one-way, no loop back
    const t = texts(html);
    expect(t.indexOf("Grass")).toBeLessThan(t.indexOf("Grasshopper"));
    expect(t.indexOf("Frog")).toBeLessThan(t.indexOf("Hawk"));
    expect(t).toContain("Food chain");
  });
});

describe("VisualBlock", () => {
  it("sets the text alternative", () => {
    const html = renderToStaticMarkup(<VisualBlock spec={{ type: "fraction_bar", numerator: 3, denominator: 4 }} />);
    expect(html).toContain('class="visual-block ');
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Fraction bar: 3 of 4 equal parts shaded"');
  });
  it("VisualInvalid shows the exact note", () => {
    expect(renderToStaticMarkup(<VisualInvalid />)).toContain("My drawing didn&#x27;t work. Ask me to try again!");
  });
  it("VisualPending shows the placeholder", () => {
    expect(renderToStaticMarkup(<VisualPending />)).toContain("Drawing…");
  });
});

describe("review fixes", () => {
  const attrs = (html: string, re: RegExp) => Array.from(html.matchAll(re)).map((m) => m[1]);

  it("coordinate grid with 0 out of range on y labels the bottom edge and draws no x-axis there", () => {
    const html = renderToStaticMarkup(
      <CoordinateGrid spec={{ type: "coordinate_grid", xMin: -5, xMax: 5, yMin: 1, yMax: 6, points: [{ x: 2, y: 1 }] }} />,
    );
    expect(attrs(html, /data-ylabel="true"[^>]*>([^<]*)</g)).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(count(html, 'data-axis="x"')).toBe(0);
    expect(count(html, 'data-axis="y"')).toBe(1);
  });
  it("coordinate grid away from the origin labels both edges from their first value", () => {
    const html = renderToStaticMarkup(
      <CoordinateGrid spec={{ type: "coordinate_grid", xMin: 2, xMax: 8, yMin: 0, yMax: 6, points: [] }} />,
    );
    expect(attrs(html, /data-xlabel="true"[^>]*>([^<]*)</g)[0]).toBe("2");
    expect(attrs(html, /data-ylabel="true"[^>]*>([^<]*)</g)[0]).toBe("0");
    expect(count(html, 'data-axis="y"')).toBe(0);
  });
  it("coordinate grid through the origin shows one 0 and both axes", () => {
    const html = renderToStaticMarkup(
      <CoordinateGrid spec={{ type: "coordinate_grid", xMin: -2, xMax: 2, yMin: -2, yMax: 2, points: [] }} />,
    );
    expect(texts(html).filter((t) => t === "0").length).toBe(1);
    expect(count(html, "data-axis")).toBe(2);
  });
  it("number line puts labels of neighbouring points on different rows", () => {
    const html = renderToStaticMarkup(
      <NumberLine spec={{ type: "number_line", min: 0, max: 10, step: 1, points: [{ value: 0, label: "start" }, { value: 1, label: "next" }] }} />,
    );
    const ys = attrs(html, /data-plabel="true"[^>]*\sy="([^"]+)"/g);
    expect(ys.length).toBe(2);
    expect(ys[0]).not.toBe(ys[1]);
  });
  it("number line keeps an edge label inside the picture", () => {
    const html = renderToStaticMarkup(
      <NumberLine spec={{ type: "number_line", min: 0, max: 10, step: 1, points: [{ value: 0, label: "startxyz" }] }} />,
    );
    const x = Number(attrs(html, /data-plabel="true"[^>]*\sx="([^"]+)"/g)[0]);
    expect(x).toBeGreaterThanOrEqual(8 * 4.5);
  });
  it("tape diagram widens its gutters for long labels", () => {
    const html = renderToStaticMarkup(
      <TapeDiagram spec={{ type: "tape_diagram", bars: [{ label: "Strawberries", parts: 12 }], total: "30 students" }} />,
    );
    const [, , w] = /viewBox="0 0 ([\d.]+)/.exec(html) ? ["", "", Number(/viewBox="0 0 ([\d.]+)/.exec(html)![1])] : ["", "", 0];
    const firstUnitX = Number(attrs(html, /data-unit="true"[^>]*\sx="([^"]+)"/g)[0]);
    expect(firstUnitX).toBeGreaterThanOrEqual(12 * 8.5);
    expect(w - (firstUnitX + 12 * 25)).toBeGreaterThanOrEqual(11 * 8);
  });
});

describe("divisionSteps", () => {
  it("84 ÷ 4: two cycles ending clean", () => {
    expect(divisionSteps(84, 4)).toEqual([
      { col: 0, quotientDigit: 2, product: 8, before: 8, after: 0 },
      { col: 1, quotientDigit: 1, product: 4, before: 4, after: 0 },
    ]);
  });
  it("126 ÷ 3: first quotient digit lands on the second column", () => {
    const steps = divisionSteps(126, 3);
    expect(steps.map((s) => [s.col, s.quotientDigit])).toEqual([[1, 4], [2, 2]]);
  });
  it("50 ÷ 7: carries a remainder", () => {
    const steps = divisionSteps(50, 7);
    expect(steps[steps.length - 1].after).toBe(1);
    expect(steps.map((s) => s.quotientDigit).join("")).toBe("7");
  });
  it("7425 ÷ 6: a zero inside the quotient is kept", () => {
    expect(divisionSteps(7425, 6).map((s) => s.quotientDigit).join("")).toBe("1237");
    expect(divisionSteps(6300, 6).map((s) => s.quotientDigit).join("")).toBe("1050");
  });
});

describe("LongDivision", () => {
  it("84 ÷ 4 shows both quotient digits and a green zero remainder", () => {
    const html = renderToStaticMarkup(<LongDivision spec={{ type: "long_division", dividend: 84, divisor: 4 }} />);
    expect(count(html, 'data-quotient="true"')).toBe(2);
    expect(count(html, 'data-dividend="true"')).toBe(2);
    expect(count(html, 'data-remainder="true"')).toBe(1);
    expect(count(html, 'data-bracket="true"')).toBe(1);
  });
  it("throughStep 0 draws only the setup", () => {
    const html = renderToStaticMarkup(
      <LongDivision spec={{ type: "long_division", dividend: 84, divisor: 4, throughStep: 0 }} />,
    );
    expect(count(html, 'data-quotient="true"')).toBe(0);
    expect(count(html, 'data-work-row="true"')).toBe(0);
    expect(count(html, 'data-dividend="true"')).toBe(2);
  });
  it("throughStep 1 stops before the bring-down", () => {
    const html = renderToStaticMarkup(
      <LongDivision spec={{ type: "long_division", dividend: 84, divisor: 4, throughStep: 1 }} />,
    );
    expect(count(html, 'data-quotient="true"')).toBe(1);
    expect(count(html, 'data-work-row="true"')).toBe(1); // the subtraction only
    expect(count(html, 'data-remainder="true"')).toBe(0);
  });
  it("a throughStep past the end behaves like the full picture", () => {
    const full = renderToStaticMarkup(<LongDivision spec={{ type: "long_division", dividend: 126, divisor: 3 }} />);
    const clamped = renderToStaticMarkup(
      <LongDivision spec={{ type: "long_division", dividend: 126, divisor: 3, throughStep: 5 }} />,
    );
    expect(clamped).toBe(full);
  });
});
