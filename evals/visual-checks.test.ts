import { describe, it, expect } from "vitest";
import { checkVisuals } from "./visual-checks";

const block = (json: string) => "```visual\n" + json + "\n```";
const bar = block('{"type":"fraction_bar","numerator":3,"denominator":4}');

describe("checkVisuals", () => {
  it("passes a plain reply with no expectations", () => {
    expect(checkVisuals("Just words.", {})).toBeNull();
  });
  it("fails any reply containing an invalid spec", () => {
    expect(checkVisuals(block('{"type":"fraction_bar","numerator":3,"denominator":0}'), {})).toBe("invalid visual spec");
    expect(checkVisuals('```visual\n{"type":"fra', {})).toBe("invalid visual spec");
  });
  it("requires one of the expected picture types", () => {
    expect(checkVisuals(bar, { expectVisual: ["fraction_bar", "number_line"] })).toBeNull();
    expect(checkVisuals(bar, { expectVisual: ["area_model"] })).toBe("expected a picture of type area_model");
    expect(checkVisuals("No picture.", { expectVisual: ["area_model"] })).toBe("expected a picture of type area_model");
  });
  it("fails an unexpected picture", () => {
    expect(checkVisuals(bar, { expectNoVisual: true })).toBe("unexpected picture");
    expect(checkVisuals("No picture.", { expectNoVisual: true })).toBeNull();
  });
});
