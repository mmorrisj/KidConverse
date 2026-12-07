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
  // Axes sit on zero when zero is in range, otherwise on the lower edge.
  const axisX = spec.xMin <= 0 && spec.xMax >= 0 ? 0 : spec.xMin;
  const axisY = spec.yMin <= 0 && spec.yMax >= 0 ? 0 : spec.yMin;
  const labelEvery = Math.max(xSpan, ySpan) > 10 ? 2 : 1;
  const range = (min: number, max: number) => Array.from({ length: max - min + 1 }, (_, i) => min + i);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={svgStyle(Math.min(420, width))}>
      {range(spec.xMin, spec.xMax).map((x) => (
        <line key={`x${x}`} x1={px(x)} y1={py(spec.yMin)} x2={px(x)} y2={py(spec.yMax)} stroke="currentColor" strokeOpacity={0.2} />
      ))}
      {range(spec.yMin, spec.yMax).map((y) => (
        <line key={`y${y}`} x1={px(spec.xMin)} y1={py(y)} x2={px(spec.xMax)} y2={py(y)} stroke="currentColor" strokeOpacity={0.2} />
      ))}
      <line x1={px(spec.xMin)} y1={py(axisY)} x2={px(spec.xMax)} y2={py(axisY)} stroke="currentColor" strokeWidth={2} />
      <line x1={px(axisX)} y1={py(spec.yMin)} x2={px(axisX)} y2={py(spec.yMax)} stroke="currentColor" strokeWidth={2} />
      {range(spec.xMin, spec.xMax)
        .filter((x) => x !== axisX && x % labelEvery === 0)
        .map((x) => (
          <text key={`lx${x}`} {...LABEL} x={px(x)} y={py(axisY) + 15} fontSize={11}>
            {x}
          </text>
        ))}
      {range(spec.yMin, spec.yMax)
        .filter((y) => y !== axisY && y % labelEvery === 0)
        .map((y) => (
          <text key={`ly${y}`} {...LABEL} textAnchor="end" x={px(axisX) - 6} y={py(y) + 4} fontSize={11}>
            {y}
          </text>
        ))}
      <text {...LABEL} textAnchor="end" x={px(axisX) - 6} y={py(axisY) + 15} fontSize={11}>
        {axisX === axisY ? axisX : ""}
      </text>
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
            <text {...LABEL} textAnchor="start" x={px(point.x) + 8} y={py(point.y) - 8} fontSize={14} fontWeight={700}>
              {point.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
