import { formatYear, type TimelineSpec } from "@shared/visuals";
import { GREEN, LABEL, svgStyle } from "./svg";

const WIDTH = 480;
const PAD = 30;
const NAME_CHAR_W = 7;
const YEAR_CHAR_W = 6.5;
const ROW_H = 20;

// Puts labels on up to two rows so that neighbours don't overprint: a label
// drops to the second row when it would overlap the previous one in its row.
function dodge<T extends { px: number; half: number }>(entries: T[]): (T & { lx: number; row: number })[] {
  const rowEnds = [-Infinity, -Infinity];
  return entries.map((entry) => {
    const lx = Math.min(Math.max(entry.px, entry.half), WIDTH - entry.half);
    const row = lx - entry.half >= rowEnds[0] ? 0 : 1;
    rowEnds[row] = lx + entry.half;
    return { ...entry, lx, row };
  });
}

export default function Timeline({ spec }: { spec: TimelineSpec }) {
  const events = [...spec.events].sort((a, b) => a.year - b.year);
  const x = (year: number) => PAD + ((year - spec.min) / (spec.max - spec.min)) * (WIDTH - 2 * PAD);

  // Event names above the line.
  const names = dodge(
    events.map((e) => ({ ...e, px: x(e.year), half: (e.label.length * NAME_CHAR_W + 8) / 2 })),
  );
  const nameRows = names.some((n) => n.row === 1) ? 2 : 1;

  // Years below the line: the endpoints plus each event's year, skipping an
  // endpoint year that an event already shows.
  const eventYears = new Set(events.map((e) => e.year));
  const years = dodge(
    [
      ...(eventYears.has(spec.min) ? [] : [{ year: spec.min, px: PAD }]),
      ...events.map((e) => ({ year: e.year, px: x(e.year) })),
      ...(eventYears.has(spec.max) ? [] : [{ year: spec.max, px: WIDTH - PAD }]),
    ].map((entry) => ({
      ...entry,
      text: formatYear(entry.year),
      half: (formatYear(entry.year).length * YEAR_CHAR_W + 6) / 2,
    })),
  );
  const yearRows = years.some((y) => y.row === 1) ? 2 : 1;

  // Row 0 sits closest to the line; row 1 is further away.
  const lineY = 8 + nameRows * ROW_H + 6;
  const nameY = (row: number) => lineY - 12 - row * ROW_H;
  const yearY = (row: number) => lineY + 22 + row * 16;
  const height = lineY + 10 + yearRows * 16 + 6;

  return (
    <svg viewBox={`0 0 ${WIDTH} ${height}`} width="100%" style={svgStyle(WIDTH)}>
      <line
        x1={PAD - 12}
        y1={lineY}
        x2={WIDTH - PAD + 12}
        y2={lineY}
        stroke="currentColor"
        strokeWidth={2}
      />
      {[PAD, WIDTH - PAD].map((tx) => (
        <line key={tx} x1={tx} y1={lineY - 7} x2={tx} y2={lineY + 7} stroke="currentColor" strokeWidth={1.5} />
      ))}
      {names.map((n, i) => (
        <g key={i}>
          <line x1={n.px} y1={lineY - 6} x2={n.px} y2={nameY(n.row) + 4} stroke="currentColor" strokeWidth={1} opacity={0.5} />
          <circle data-event="true" cx={n.px} cy={lineY} r={6} fill={GREEN} stroke="currentColor" strokeWidth={1} />
          <text data-name="true" {...LABEL} x={n.lx} y={nameY(n.row)} fontSize={13} fontWeight={600}>
            {n.label}
          </text>
        </g>
      ))}
      {years.map((y, i) => (
        <text data-year="true" key={i} {...LABEL} x={y.lx} y={yearY(y.row)} fontSize={12}>
          {y.text}
        </text>
      ))}
    </svg>
  );
}
