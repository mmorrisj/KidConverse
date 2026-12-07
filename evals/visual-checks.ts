import { splitMessageContent, type VisualSpec } from "../shared/visuals";

export interface VisualExpectations {
  /** The reply must contain a valid picture of one of these types. */
  expectVisual?: VisualSpec["type"][];
  /** The reply must contain no picture block at all. */
  expectNoVisual?: boolean;
}

// Deterministic checks that run before the LLM judge. Returns the failure
// reason, or null when the reply passes.
export function checkVisuals(response: string, expected: VisualExpectations): string | null {
  const segments = splitMessageContent(response);
  const pictures = segments.filter((s) => s.kind !== "text");

  if (pictures.some((s) => s.kind !== "visual")) return "invalid visual spec";
  if (expected.expectNoVisual && pictures.length > 0) return "unexpected picture";
  if (expected.expectVisual) {
    const wanted = expected.expectVisual;
    const found = pictures.some((s) => s.kind === "visual" && wanted.includes(s.spec.type));
    if (!found) return `expected a picture of type ${wanted.join(" or ")}`;
  }
  return null;
}
