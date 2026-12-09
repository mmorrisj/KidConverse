import type { CycleDiagramSpec } from "@shared/visuals";
import { BLUE, GREEN, LABEL, svgStyle } from "./svg";

const WIDTH = 480;
const R = 82; // ring the stages sit on

// Stages around a ring, stage 1 at the top, arrows clockwise, labels just
// outside the ring and anchored away from it so they never cross the arrows.
export default function CycleDiagram({ spec }: { spec: CycleDiagramSpec }) {
  const n = spec.stages.length;
  const titleH = spec.title ? 26 : 0;
  const cx = WIDTH / 2;
  const cy = titleH + R + 34;
  const height = cy + R + 34;

  const angle = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / n;
  const pos = (i: number, radius: number) => ({
    x: cx + radius * Math.cos(angle(i)),
    y: cy + radius * Math.sin(angle(i)),
  });

  // Arrow arcs run along the ring from just after one dot to just before the
  // next; the gap scales down when stages are close together.
  const step = (2 * Math.PI) / n;
  const gap = Math.min(0.28, step * 0.28);

  const arcs = spec.stages.map((_, i) => {
    const from = angle(i) + gap;
    const to = angle(i + 1) - gap;
    const x1 = cx + R * Math.cos(from);
    const y1 = cy + R * Math.sin(from);
    const x2 = cx + R * Math.cos(to);
    const y2 = cy + R * Math.sin(to);
    // Arrowhead points along the clockwise tangent at the arc's end.
    const t = to + Math.PI / 2;
    const tip = (da: number) => `${x2 - 9 * Math.cos(t + da)},${y2 - 9 * Math.sin(t + da)}`;
    return { d: `M ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2}`, head: `${x2},${y2} ${tip(0.45)} ${tip(-0.45)}` };
  });

  return (
    <svg viewBox={`0 0 ${WIDTH} ${height}`} width="100%" style={svgStyle(WIDTH)}>
      {spec.title && (
        <text {...LABEL} x={cx} y={18} fontSize={15} fontWeight={700}>
          {spec.title}
        </text>
      )}
      {arcs.map((arc, i) => (
        <g key={i}>
          <path data-arrow="true" d={arc.d} fill="none" stroke={BLUE} strokeWidth={2} />
          <polygon points={arc.head} fill={BLUE} />
        </g>
      ))}
      {spec.stages.map((stage, i) => {
        const dot = pos(i, R);
        const label = pos(i, R + 16);
        const c = Math.cos(angle(i));
        const anchor = c > 0.35 ? "start" : c < -0.35 ? "end" : "middle";
        const dy = Math.sin(angle(i)) > 0.35 ? 16 : Math.sin(angle(i)) < -0.35 ? -8 : 5;
        return (
          <g key={i}>
            <circle data-stage="true" cx={dot.x} cy={dot.y} r={6} fill={GREEN} stroke="currentColor" strokeWidth={1} />
            <text
              data-slabel="true"
              {...LABEL}
              textAnchor={anchor}
              x={label.x}
              y={label.y + dy}
              fontSize={13}
              fontWeight={600}
            >
              {stage}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
