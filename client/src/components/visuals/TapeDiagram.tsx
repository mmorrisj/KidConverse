import type { TapeDiagramSpec } from "@shared/visuals";
import { BLUE, GREEN, ORANGE, LABEL, svgStyle } from "./svg";

const BARS_W = 300;
const BAR_H = 36;
const GAP = 12;
const CHAR_W = 8.5;
const COLORS = [BLUE, ORANGE, GREEN];

export default function TapeDiagram({ spec }: { spec: TapeDiagramSpec }) {
  const mostParts = Math.max(...spec.bars.map((b) => b.parts));
  const unit = Math.min(44, BARS_W / mostParts);
  const height = spec.bars.length * (BAR_H + GAP) - GAP + 2;
  // Gutters grow with the labels so nothing is cut off at either side.
  const LABEL_W = Math.max(...spec.bars.map((b) => b.label.length)) * CHAR_W + 16;
  const right = LABEL_W + mostParts * unit;
  const width = right + (spec.total ? 28 + spec.total.length * CHAR_W : 0) + 4;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={svgStyle(Math.min(480, width * 1.1))}>
      {spec.bars.map((bar, b) => {
        const y = 1 + b * (BAR_H + GAP);
        return (
          <g key={b}>
            <text {...LABEL} textAnchor="end" x={LABEL_W - 10} y={y + BAR_H / 2 + 5} fontSize={14} fontWeight={600}>
              {bar.label}
            </text>
            {Array.from({ length: bar.parts }, (_, p) => (
              <g key={p}>
                <rect
                  data-unit="true"
                  width={unit}
                  height={BAR_H}
                  x={LABEL_W + p * unit}
                  y={y}
                  fill={COLORS[b % COLORS.length]}
                  fillOpacity={0.45}
                  stroke="currentColor"
                  strokeWidth={1.5}
                />
                {bar.partLabel && (
                  <text {...LABEL} x={LABEL_W + p * unit + unit / 2} y={y + BAR_H / 2 + 4} fontSize={unit < 34 ? 10 : 13}>
                    {bar.partLabel}
                  </text>
                )}
              </g>
            ))}
          </g>
        );
      })}
      {spec.total && (
        <g>
          <path
            d={`M ${right + 8} 2 h 8 V ${height - 2} h -8`}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
          />
          <text {...LABEL} textAnchor="start" x={right + 24} y={height / 2 + 5} fontSize={14} fontWeight={600}>
            {spec.total}
          </text>
        </g>
      )}
    </svg>
  );
}
