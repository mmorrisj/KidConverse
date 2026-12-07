import type { AreaModelSpec } from "@shared/visuals";
import { BLUE, LABEL, svgStyle } from "./svg";

const LEFT = 56;
const TOP = 30;

// Bigger parts get bigger cells, but gently, so a "3" next to a "20" is still
// large enough to write a partial product in.
function sizes(parts: number[], min: number, extra: number): number[] {
  const largest = Math.max(...parts);
  return parts.map((p) => min + extra * Math.sqrt(p / largest));
}

export default function AreaModel({ spec }: { spec: AreaModelSpec }) {
  const widths = sizes(spec.cols, 60, 80);
  const heights = sizes(spec.rows, 44, 40);
  const xs = widths.map((_, i) => LEFT + widths.slice(0, i).reduce((a, b) => a + b, 0));
  const ys = heights.map((_, i) => TOP + heights.slice(0, i).reduce((a, b) => a + b, 0));
  const totalW = LEFT + widths.reduce((a, b) => a + b, 0) + 2;
  const totalH = TOP + heights.reduce((a, b) => a + b, 0) + 2;

  return (
    <svg viewBox={`0 0 ${totalW} ${totalH}`} width="100%" style={svgStyle(Math.min(480, totalW * 1.1))}>
      {spec.cols.map((value, c) => (
        <text key={`c${c}`} data-edge="true" {...LABEL} x={xs[c] + widths[c] / 2} y={TOP - 10} fontSize={16} fontWeight={600}>
          {value}
        </text>
      ))}
      {spec.rows.map((value, r) => (
        <text key={`r${r}`} data-edge="true" {...LABEL} x={LEFT / 2} y={ys[r] + heights[r] / 2 + 6} fontSize={16} fontWeight={600}>
          {value}
        </text>
      ))}
      {spec.rows.map((_, r) =>
        spec.cols.map((_, c) => (
          <rect
            key={`${r}-${c}`}
            data-cell="true"
            x={xs[c]}
            y={ys[r]}
            width={widths[c]}
            height={heights[r]}
            fill={BLUE}
            fillOpacity={0.12}
            stroke="currentColor"
            strokeWidth={1.5}
          />
        )),
      )}
    </svg>
  );
}
