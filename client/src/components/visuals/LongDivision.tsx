import type { LongDivisionSpec } from "@shared/visuals";
import { BLUE, GREEN, LABEL, svgStyle } from "./svg";

// The classic bracket layout, computed entirely from divisor and dividend so
// the drawing is always arithmetically right. Each digit sits in its own
// column, which keeps every work row aligned without a monospace font.

const COL_W = 30;
const ROW_H = 34;
const PAD = 8;

interface Step {
  col: number; // dividend digit column this cycle ends on
  quotientDigit: number;
  product: number; // quotientDigit * divisor
  before: number; // working number this cycle divides
  after: number; // remainder once the product is subtracted
}

export function divisionSteps(dividend: number, divisor: number): Step[] {
  const digits = String(dividend).split("").map(Number);
  const steps: Step[] = [];
  let remainder = 0;
  let started = false;

  for (let col = 0; col < digits.length; col++) {
    remainder = remainder * 10 + digits[col];
    const last = col === digits.length - 1;
    if (started || remainder >= divisor || last) {
      const quotientDigit = Math.floor(remainder / divisor);
      const product = quotientDigit * divisor;
      steps.push({ col, quotientDigit, product, before: remainder, after: remainder - product });
      remainder -= product;
      started = true;
    }
  }
  return steps;
}

// A work row: digits drawn right-aligned so the row ends under `endCol`.
interface WorkRow {
  text: string;
  endCol: number;
  rule: boolean; // draw the subtraction line underneath
  final: boolean; // the finished remainder, shown in green
}

function workRows(steps: Step[], through: number): WorkRow[] {
  const rows: WorkRow[] = [];
  for (let k = 0; k < through; k++) {
    const step = steps[k];
    rows.push({ text: `−${step.product}`, endCol: step.col, rule: true, final: false });
    const lastStep = k === steps.length - 1;
    if (lastStep) {
      rows.push({ text: String(step.after), endCol: step.col, rule: false, final: true });
    } else if (k < through - 1) {
      // Bring the next digit down only once that step is shown, so a paused
      // drawing ends right before the "bring down" move.
      const broughtDigit = String(steps[k + 1].before).slice(-1);
      rows.push({ text: `${step.after}${broughtDigit}`, endCol: steps[k + 1].col, rule: false, final: false });
    }
  }
  return rows;
}

export default function LongDivision({ spec }: { spec: LongDivisionSpec }) {
  const digits = String(spec.dividend).split("");
  const divisorDigits = String(spec.divisor).split("");
  const steps = divisionSteps(spec.dividend, spec.divisor);
  const through = Math.min(spec.throughStep ?? steps.length, steps.length);
  const rows = workRows(steps, through);

  // Columns: divisor digits, one for the bracket, then the dividend digits.
  const leftCols = divisorDigits.length;
  const bracketX = PAD + leftCols * COL_W + 6;
  const dividendX = bracketX + 14;
  const width = dividendX + digits.length * COL_W + PAD;
  const height = PAD + (2 + rows.length) * ROW_H + PAD;

  const colCenter = (col: number) => dividendX + col * COL_W + COL_W / 2;
  const rowBase = (row: number) => PAD + row * ROW_H + ROW_H - 9;

  // Right-aligned glyphs ending at `endCol`; the minus sign gets a half column.
  const glyphs = (text: string, endCol: number) => {
    const chars = text.split("");
    return chars.map((ch, i) => {
      const col = endCol - (chars.length - 1 - i);
      return { ch, x: ch === "−" ? colCenter(col) + COL_W * 0.2 : colCenter(col) };
    });
  };

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={svgStyle(width)}>
      {/* Quotient digits, one per finished step */}
      {steps.slice(0, through).map((step) => (
        <text key={step.col} {...LABEL} data-quotient="true" x={colCenter(step.col)} y={rowBase(0)} fontSize={22} fontWeight={700} fill={BLUE}>
          {step.quotientDigit}
        </text>
      ))}

      {/* Divisor, bracket and vinculum */}
      {divisorDigits.map((digit, i) => (
        <text key={i} {...LABEL} x={PAD + i * COL_W + COL_W / 2} y={rowBase(1)} fontSize={22} fontWeight={600}>
          {digit}
        </text>
      ))}
      <path
        data-bracket="true"
        d={`M ${bracketX + 10} ${PAD + ROW_H + 2} Q ${bracketX - 4} ${PAD + ROW_H + ROW_H / 2} ${bracketX + 10} ${PAD + 2 * ROW_H - 2}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
      />
      <line x1={bracketX + 10} y1={PAD + ROW_H + 2} x2={width - PAD} y2={PAD + ROW_H + 2} stroke="currentColor" strokeWidth={1.6} />

      {/* Dividend */}
      {digits.map((digit, i) => (
        <text key={i} {...LABEL} data-dividend="true" x={colCenter(i)} y={rowBase(1)} fontSize={22} fontWeight={600}>
          {digit}
        </text>
      ))}

      {/* Work rows */}
      {rows.map((row, r) => (
        <g key={r} data-work-row="true">
          {glyphs(row.text, row.endCol).map((glyph, i) => (
            <text
              key={i}
              {...LABEL}
              x={glyph.x}
              y={rowBase(2 + r)}
              fontSize={22}
              fontWeight={row.final ? 700 : 500}
              fill={row.final ? GREEN : "currentColor"}
              data-remainder={row.final ? "true" : undefined}
            >
              {glyph.ch}
            </text>
          ))}
          {row.rule && (
            <line
              x1={colCenter(row.endCol - String(row.text).replace("−", "").length) - COL_W / 2 + 4}
              y1={rowBase(2 + r) + 7}
              x2={colCenter(row.endCol) + COL_W / 2 - 4}
              y2={rowBase(2 + r) + 7}
              stroke="currentColor"
              strokeWidth={1.4}
            />
          )}
        </g>
      ))}
    </svg>
  );
}
