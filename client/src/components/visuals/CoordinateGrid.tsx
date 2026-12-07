import type { CoordinateGridSpec } from "@shared/visuals";
import { BLUE, GREEN, LABEL, svgStyle } from "./svg";

const PAD = 26;
const SIZE = 360;

export default function CoordinateGrid({ spec }: { spec: CoordinateGridSpec }) {
  const xSpan = spec.xMax - spec.xMin;
  const ySpan = spec.yMax - spec.yMin;
  const cell = SIZE / Math.max(xSpan, ySpan);
  const px = (x: number) => PAD + (x - spec.xMin) * cell;
  const py = (y: number) => PAD + (spec.yMax - y) * cell;
  const width = xSpan * cell + 2 * PAD;
  const height = ySpan * cell + 2 * PAD;
  // A heavy axis is drawn only where zero really is. When zero is out of
  // range the grid gets a plain border and its edge values are labelled, so a
  // point on the bottom row is never mistaken for a point on the x-axis.
  const xHasZero = spec.xMin <= 0 && spec.xMax >= 0;
  const yHasZero = spec.yMin <= 0 && spec.yMax >= 0;
  const origin = xHasZero && yHasZero;
  const xLabelY = (yHasZero ? py(0) : py(spec.yMin)) + 15;
  const yLabelX = (xHasZero ? px(0) : px(spec.xMin)) - 6;
  const labelEvery = Math.max(xSpan, ySpan) > 10 ? 2 : 1;
  const range = (min: number, max: number) => Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const labelled = (min: number, max: number) =>
    range(min, max).filter((v) => (v - min) % labelEvery === 0 && !(origin && v === 0));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={svgStyle(Math.min(420, width))}>
      {range(spec.xMin, spec.xMax).map((x) => (
        <line key={`x${x}`} x1={px(x)} y1={py(spec.yMin)} x2={px(x)} y2={py(spec.yMax)} stroke="currentColor" strokeOpacity={0.2} />
      ))}
      {range(spec.yMin, spec.yMax).map((y) => (
        <line key={`y${y}`} x1={px(spec.xMin)} y1={py(y)} x2={px(spec.xMax)} y2={py(y)} stroke="currentColor" strokeOpacity={0.2} />
      ))}
      <rect
        x={px(spec.xMin)}
        y={py(spec.yMax)}
        width={xSpan * cell}
        height={ySpan * cell}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.5}
      />
      {yHasZero && (
        <line data-axis="x" x1={px(spec.xMin)} y1={py(0)} x2={px(spec.xMax)} y2={py(0)} stroke="currentColor" strokeWidth={2} />
      )}
      {xHasZero && (
        <line data-axis="y" x1={px(0)} y1={py(spec.yMin)} x2={px(0)} y2={py(spec.yMax)} stroke="currentColor" strokeWidth={2} />
      )}
      {labelled(spec.xMin, spec.xMax).map((x) => (
        <text key={`lx${x}`} data-xlabel="true" {...LABEL} x={px(x)} y={xLabelY} fontSize={11}>
          {x}
        </text>
      ))}
      {labelled(spec.yMin, spec.yMax).map((y) => (
        <text key={`ly${y}`} data-ylabel="true" {...LABEL} textAnchor="end" x={yLabelX} y={py(y) + 4} fontSize={11}>
          {y}
        </text>
      ))}
      {origin && (
        <text {...LABEL} textAnchor="end" x={px(0) - 6} y={py(0) + 15} fontSize={11}>
          0
        </text>
      )}
      {spec.connect && spec.points.length > 1 && (
        <polyline
          data-connect="true"
          points={spec.points.map((p) => `${px(p.x)},${py(p.y)}`).join(" ")}
          fill="none"
          stroke={BLUE}
          strokeWidth={2.5}
        />
      )}
      {spec.points.map((point, i) => (
        <g key={i}>
          <circle data-point="true" cx={px(point.x)} cy={py(point.y)} r={5.5} fill={GREEN} stroke="currentColor" strokeWidth={1} />
          {point.label && (
            <text
              {...LABEL}
              textAnchor={px(point.x) > width - PAD - 34 ? "end" : "start"}
              x={px(point.x) + (px(point.x) > width - PAD - 34 ? -8 : 8)}
              y={py(point.y) - 8}
              fontSize={14}
              fontWeight={700}
            >
              {point.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
