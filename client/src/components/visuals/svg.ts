import type { CSSProperties } from "react";

// Shared look for every picture: scales to the chat bubble, inherits the text
// colour for lines and labels, and uses the theme colours for emphasis.
export const BLUE = "var(--study-blue)";
export const GREEN = "var(--study-green)";
export const ORANGE = "var(--study-orange)";

export function svgStyle(maxWidth: number): CSSProperties {
  return { maxWidth, height: "auto", display: "block" };
}

export const LABEL = {
  fill: "currentColor",
  fontFamily: "inherit",
  textAnchor: "middle" as const,
};

// Avoids float noise such as 0.30000000000000004 in labels.
export function formatNumber(value: number): string {
  return String(parseFloat(value.toFixed(6)));
}
