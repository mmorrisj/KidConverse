import type { FractionBarSpec } from "@shared/visuals";
import { BLUE, ORANGE, LABEL, svgStyle } from "./svg";

const BAR_W = 360;
const BAR_H = 40;
const ROW_GAP = 8;
const GROUP_GAP = 20;
const LABEL_W = 60;

function barCount(numerator: number, denominator: number): number {
  return Math.max(1, Math.ceil(numerator / denominator));
}

function Bars({ numerator, denominator, y, color }: { numerator: number; denominator: number; y: number; color: string }) {
  const bars = barCount(numerator, denominator);
  const partW = BAR_W / denominator;
  const height = bars * BAR_H + (bars - 1) * ROW_GAP;
  return (
    <>
      {Array.from({ length: bars }, (_, bar) =>
        Array.from({ length: denominator }, (_, part) => {
          const shaded = bar * denominator + part < numerator;
          return (
            <rect
              key={`${bar}-${part}`}
              data-part="true"
              data-shaded={shaded ? "true" : "false"}
              x={1 + part * partW}
              y={y + bar * (BAR_H + ROW_GAP)}
              width={partW}
              height={BAR_H}
              fill={shaded ? color : "none"}
              fillOpacity={0.75}
              stroke="currentColor"
              strokeWidth={1.5}
            />
          );
        }),
      )}
      <text {...LABEL} x={BAR_W + LABEL_W / 2 + 4} y={y + height / 2 + 6} fontSize={18} fontWeight={600}>
        {numerator}/{denominator}
      </text>
    </>
  );
}

export default function FractionBar({ spec }: { spec: FractionBarSpec }) {
  const mainH = barCount(spec.numerator, spec.denominator) * (BAR_H + ROW_GAP) - ROW_GAP;
  const compareH = spec.compare
    ? barCount(spec.compare.numerator, spec.compare.denominator) * (BAR_H + ROW_GAP) - ROW_GAP
    : 0;
  const height = mainH + (spec.compare ? GROUP_GAP + compareH : 0) + 2;
  return (
    <svg viewBox={`0 0 ${BAR_W + LABEL_W + 6} ${height}`} width="100%" style={svgStyle(440)}>
      <g>
        <Bars numerator={spec.numerator} denominator={spec.denominator} y={1} color={BLUE} />
      </g>
      {spec.compare && (
        <g data-compare="true">
          <Bars
            numerator={spec.compare.numerator}
            denominator={spec.compare.denominator}
            y={1 + mainH + GROUP_GAP}
            color={ORANGE}
          />
        </g>
      )}
    </svg>
  );
}
