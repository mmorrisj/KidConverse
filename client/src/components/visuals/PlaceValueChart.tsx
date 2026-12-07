import type { PlaceValueSpec } from "@shared/visuals";
import { BLUE, LABEL, svgStyle } from "./svg";

const WHOLE = ["Millions", "Hundred Thousands", "Ten Thousands", "Thousands", "Hundreds", "Tens", "Ones"];
const DECIMAL = ["Tenths", "Hundredths", "Thousandths"];
const COL_W = 64;
const HEAD_H = 34;
const DIGIT_H = 46;

export default function PlaceValueChart({ spec }: { spec: PlaceValueSpec }) {
  const [whole, decimal = ""] = spec.number.split(".");
  const columns = [
    ...whole.split("").map((digit, i) => ({ digit, name: WHOLE[WHOLE.length - whole.length + i] })),
    ...decimal.split("").map((digit, i) => ({ digit, name: DECIMAL[i] })),
  ];
  const width = columns.length * COL_W + 2;

  return (
    <svg viewBox={`0 0 ${width} ${HEAD_H + DIGIT_H + 2}`} width="100%" style={svgStyle(Math.max(200, columns.length * 76))}>
      {columns.map((column, i) => {
        const words = column.name.split(" ");
        return (
          <g key={i} data-column="true">
            <rect x={1 + i * COL_W} y={1} width={COL_W} height={HEAD_H} fill={BLUE} fillOpacity={0.18} stroke="currentColor" />
            <text {...LABEL} x={1 + i * COL_W + COL_W / 2} y={words.length > 1 ? 15 : 22} fontSize={11} fontWeight={600}>
              {words.map((word, w) => (
                <tspan key={w} x={1 + i * COL_W + COL_W / 2} dy={w === 0 ? 0 : 12}>
                  {word}
                </tspan>
              ))}
            </text>
            <rect x={1 + i * COL_W} y={1 + HEAD_H} width={COL_W} height={DIGIT_H} fill="none" stroke="currentColor" />
            <text {...LABEL} x={1 + i * COL_W + COL_W / 2} y={HEAD_H + 34} fontSize={28} fontWeight={700}>
              {column.digit}
            </text>
          </g>
        );
      })}
      {decimal && (
        <circle data-decimal-point="true" cx={1 + whole.length * COL_W} cy={HEAD_H + DIGIT_H - 8} r={5} fill="currentColor" />
      )}
    </svg>
  );
}
