import { formatYear, type TimelineSpec } from "@shared/visuals";
import { GREEN, LABEL, svgStyle } from "./svg";

const WIDTH = 480;
const PAD = 30;
const NAME_CHAR_W = 7;
const YEAR_CHAR_W = 6.5;
const ROW_H = 20;

// Lays labels out so that neighbours never overprint: each label (in x order)
// goes on the first row with room for it, and a new row opens whenever every
// existing one is still occupied, so tight clusters stack instead of piling up.
const ROW_GAP = 6;
function dodge<T extends { px: number; half: number }>(entries: T[]): (T & { lx: number; row: number })[] {
  const rowEnds: number[] = [];
  return entries.map((entry) => {
    const lx = Math.min(Math.max(entry.px, entry.half), WIDTH - entry.half);
    let row = rowEnds.findIndex((end) => lx - entry.half >= end + ROW_GAP);
    if (row === -1) row = rowEnds.push(-Infinity) - 1;
    rowEnds[row] = lx + entry.half;
    return { ...entry, lx, row };
  });
}
function rowCount(entries: { row: number }[]): number {
  return entries.reduce((max, e) => Math.max(max, e.row + 1), 1);
}

export default function Timeline({ spec }: { spec: TimelineSpec }) {
  const events = [...spec.events].sort((a, b) => a.year - b.year);
  const x = (year: number) => PAD + ((year - spec.min) / (spec.max - spec.min)) * (WIDTH - 2 * PAD);

  // Event names above the line.
  const names = dodge(
    events.map((e) => ({ ...e, px: x(e.year), half: (e.label.length * NAME_CHAR_W + 8) / 2 })),
  );
  const nameRows = rowCount(names);

  // Years below the line: the endpoints plus each event's year, skipping an
  // endpoint year that an event already shows.
  const eventYears = new Set(events.map((e) => e.year));
  const years = dodge(
    [
      ...(eventYears.has(spec.min) ? [] : [{ year: spec.min, px: PAD }]),
      ...Array.from(eventYears, (year) => ({ year, px: x(year) })),
      ...(eventYears.has(spec.max) ? [] : [{ year: spec.max, px: WIDTH - PAD }]),
    ].map((entry) => ({
      ...entry,
      text: formatYear(entry.year),
      half: (formatYear(entry.year).length * YEAR_CHAR_W + 6) / 2,
    })),
  );
  const yearRows = rowCount(years);

  // Row 0 sits closest to the line; row 1 is further away.
  const lineY = 8 + nameRows * ROW_H + 6;
  const nameY = (row: number) => lineY - 12 - row * ROW_H;
  const yearY = (row: number) => lineY + 22 + row * 16;
  const height = lineY + 10 + yearRows * 16 + 6;

  // One line per year, up to its highest label. It stops short of every label
  // in between, so it never runs through words.
  const connectors = Array.from(eventYears, (year) => {
    const px = x(year);
    const top = Math.max(...names.filter((n) => n.year === year).map((n) => n.row));
    const inTheWay = names
      .filter((n) => n.row < top && Math.abs(n.lx - px) < n.half)
      .sort((a, b) => a.row - b.row);
    const pieces: { y1: number; y2: number }[] = [];
    let from = lineY - 6;
    for (const label of inTheWay) {
      const under = nameY(label.row) + 4;
      if (under < from) pieces.push({ y1: from, y2: under });
      from = Math.min(from, nameY(label.row) - 12);
    }
    const end = nameY(top) + 4;
    if (end < from) pieces.push({ y1: from, y2: end });
    return { px, pieces };
  });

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
      {connectors.map(({ px, pieces }) => (
        <g key={px}>
          {pieces.map((piece) => (
            <line key={piece.y1} data-connector="true" x1={px} y1={piece.y1} x2={px} y2={piece.y2} stroke="currentColor" strokeWidth={1} opacity={0.5} />
          ))}
          <circle data-event="true" cx={px} cy={lineY} r={6} fill={GREEN} stroke="currentColor" strokeWidth={1} />
        </g>
      ))}
      {names.map((n, i) => (
        <text data-name="true" key={i} {...LABEL} x={n.lx} y={nameY(n.row)} fontSize={13} fontWeight={600}>
          {n.label}
        </text>
      ))}
      {years.map((y, i) => (
        <text data-year="true" key={i} {...LABEL} x={y.lx} y={yearY(y.row)} fontSize={12}>
          {y.text}
        </text>
      ))}
    </svg>
  );
}
