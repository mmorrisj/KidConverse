import type { NumberLineSpec } from "@shared/visuals";
import { GREEN, ORANGE, LABEL, formatNumber, svgStyle } from "./svg";

const WIDTH = 480;
const PAD = 28;
const CHAR_W = 7;

export default function NumberLine({ spec }: { spec: NumberLineSpec }) {
  const d = spec.denominator;
  const jumps = spec.jumps ?? [];
  // Work in "units": tick index 0..intervals. In fraction mode a unit is 1/d.
  const intervals = d ? (spec.max - spec.min) * d : Math.round((spec.max - spec.min) / (spec.step as number));
  const toUnits = (value: number) => (d ? value - spec.min * d : (value - spec.min) / (spec.step as number));
  const x = (units: number) => PAD + (units / intervals) * (WIDTH - 2 * PAD);

  const tickLabel = (i: number) => {
    if (!d) return formatNumber(spec.min + i * (spec.step as number));
    const count = spec.min * d + i;
    return count % d === 0 ? String(count / d) : `${count}/${d}`;
  };
  const valueLabel = (value: number) =>
    d ? (value % d === 0 ? String(value / d) : `${value}/${d}`) : formatNumber(value);

  const labels = Array.from({ length: intervals + 1 }, (_, i) => tickLabel(i));
  const spacing = (WIDTH - 2 * PAD) / intervals;
  const widest = Math.max(...labels.map((l) => l.length)) * CHAR_W + 6;
  const every = Math.max(1, Math.ceil(widest / spacing));

  const arcTop = jumps.length ? 46 : 0;
  const lineY = 14 + arcTop;
  const height = lineY + (spec.points.length ? 62 : 36);

  return (
    <svg viewBox={`0 0 ${WIDTH} ${height}`} width="100%" style={svgStyle(480)}>
      <line x1={PAD - 14} y1={lineY} x2={WIDTH - PAD + 14} y2={lineY} stroke="currentColor" strokeWidth={2} />
      {labels.map((label, i) => {
        const labelled = i % every === 0 || i === intervals;
        // Skip the second-to-last label when it would crowd the final one.
        const crowdsLast = i !== intervals && i % every === 0 && intervals - i < every && every > 1;
        return (
          <g key={i} data-tick="true">
            <line
              x1={x(i)}
              y1={lineY - (labelled ? 8 : 5)}
              x2={x(i)}
              y2={lineY + (labelled ? 8 : 5)}
              stroke="currentColor"
              strokeWidth={1.5}
            />
            {labelled && !crowdsLast && (
              <text {...LABEL} x={x(i)} y={lineY + 24} fontSize={13}>
                {label}
              </text>
            )}
          </g>
        );
      })}
      {spec.points.map((point, i) => {
        const px = x(toUnits(point.value));
        return (
          <g key={i}>
            <circle data-point="true" cx={px} cy={lineY} r={6} fill={GREEN} stroke="currentColor" strokeWidth={1} />
            <text {...LABEL} x={px} y={lineY + 46} fontSize={14} fontWeight={700}>
              {point.label ?? valueLabel(point.value)}
            </text>
          </g>
        );
      })}
      {jumps.map((jump, i) => {
        const x1 = x(toUnits(jump.from));
        const x2 = x(toUnits(jump.to));
        const mid = (x1 + x2) / 2;
        const top = lineY - 10 - Math.min(52, 16 + Math.abs(x2 - x1) * 0.25);
        // Arrowhead along the curve's end tangent (control point -> end).
        const angle = Math.atan2(lineY - 10 - top, x2 - mid);
        const tip = (da: number) =>
          `${x2 - 9 * Math.cos(angle + da)},${lineY - 10 - 9 * Math.sin(angle + da)}`;
        return (
          <g key={i}>
            <path
              data-jump="true"
              d={`M ${x1} ${lineY - 10} Q ${mid} ${top} ${x2} ${lineY - 10}`}
              fill="none"
              stroke={ORANGE}
              strokeWidth={2}
            />
            <polygon points={`${x2},${lineY - 10} ${tip(0.4)} ${tip(-0.4)}`} fill={ORANGE} />
            {jump.label && (
              <text {...LABEL} x={mid} y={(top + lineY - 10) / 2 - 6} fontSize={13} fontWeight={600}>
                {jump.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
