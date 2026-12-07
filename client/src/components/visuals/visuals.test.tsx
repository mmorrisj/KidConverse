import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import FractionBar from "./FractionBar";
import NumberLine from "./NumberLine";
import AreaModel from "./AreaModel";
import PlaceValueChart from "./PlaceValueChart";
import TapeDiagram from "./TapeDiagram";
import CoordinateGrid from "./CoordinateGrid";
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

describe("VisualBlock", () => {
  it("sets the text alternative", () => {
    const html = renderToStaticMarkup(<VisualBlock spec={{ type: "fraction_bar", numerator: 3, denominator: 4 }} />);
    expect(html).toContain('class="visual-block"');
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
