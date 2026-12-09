import type { FlowChainSpec } from "@shared/visuals";
import { BLUE, LABEL, svgStyle } from "./svg";

const CHAR_W = 7.5;
const BOX_H = 34;
const GAP = 30; // room for the arrow between boxes
const PAD = 6;

// Labeled boxes joined by arrows, left to right: food chains, energy flow,
// cause and effect.
export default function FlowChain({ spec }: { spec: FlowChainSpec }) {
  const titleH = spec.title ? 26 : 0;
  const widths = spec.items.map((item) => Math.max(item.length * CHAR_W + 18, 54));
  const xs: number[] = [];
  let x = PAD;
  for (const w of widths) {
    xs.push(x);
    x += w + GAP;
  }
  const width = x - GAP + PAD;
  const boxY = titleH + 8;
  const midY = boxY + BOX_H / 2;
  const height = boxY + BOX_H + 10;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={svgStyle(Math.min(width, 560))}>
      {spec.title && (
        <text {...LABEL} x={width / 2} y={18} fontSize={15} fontWeight={700}>
          {spec.title}
        </text>
      )}
      {spec.items.map((item, i) => (
        <g key={i}>
          <rect
            data-box="true"
            x={xs[i]}
            y={boxY}
            width={widths[i]}
            height={BOX_H}
            rx={8}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
          />
          <text {...LABEL} x={xs[i] + widths[i] / 2} y={midY + 5} fontSize={13} fontWeight={600}>
            {item}
          </text>
          {i < spec.items.length - 1 && (
            <g data-arrow="true">
              <line
                x1={xs[i] + widths[i] + 4}
                y1={midY}
                x2={xs[i + 1] - 10}
                y2={midY}
                stroke={BLUE}
                strokeWidth={2}
              />
              <polygon
                points={`${xs[i + 1] - 4},${midY} ${xs[i + 1] - 13},${midY - 5} ${xs[i + 1] - 13},${midY + 5}`}
                fill={BLUE}
              />
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}
