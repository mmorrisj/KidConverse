import { visualSpecSchema, type VisualSpec } from "@shared/visuals";
import { VisualBlock, VisualInvalid, VisualPending } from "@/components/visuals/VisualBlock";
import { MessageContent } from "@/components/MessageContent";

const SAMPLE_MESSAGE = [
  "Great question! Let's look at <strong>three fourths</strong>, which we write as $\\frac{3}{4}$.",
  "",
  "```visual",
  '{"type": "fraction_bar", "numerator": 3, "denominator": 4}',
  "```",
  "",
  "The bar is cut into equal parts. How many parts are shaded?",
].join("\n");

// Development-only page: every picture type with a spread of specs, for
// checking the drawings by eye. Specs go through the real schema so the
// gallery cannot show something chat would reject.
const SECTIONS: { title: string; specs: unknown[] }[] = [
  {
    title: "Fraction bar",
    specs: [
      { type: "fraction_bar", numerator: 3, denominator: 4 },
      { type: "fraction_bar", numerator: 5, denominator: 4 },
      { type: "fraction_bar", numerator: 2, denominator: 3, compare: { numerator: 3, denominator: 5 } },
      { type: "fraction_bar", numerator: 0, denominator: 6 },
      { type: "fraction_bar", numerator: 12, denominator: 12 },
    ],
  },
  {
    title: "Number line",
    specs: [
      { type: "number_line", min: -5, max: 5, step: 1, points: [{ value: -3 }, { value: 2 }] },
      { type: "number_line", min: 0, max: 1, step: 0.1, points: [{ value: 0.7 }] },
      { type: "number_line", min: 0, max: 2, denominator: 3, points: [{ value: 4 }], jumps: [{ from: 0, to: 4 }] },
      {
        type: "number_line", min: 0, max: 20, step: 2, points: [],
        jumps: [{ from: 0, to: 6, label: "+6" }, { from: 6, to: 12, label: "+6" }, { from: 12, to: 18, label: "+6" }],
      },
      { type: "number_line", min: 0, max: 5, step: 0.25, points: [{ value: 3.75 }] },
      { type: "number_line", min: 0, max: 10, step: 1, points: [{ value: 0, label: "start" }, { value: 1, label: "next" }, { value: 10, label: "the end" }] },
    ],
  },
  {
    title: "Area model",
    specs: [
      { type: "area_model", rows: [20, 3], cols: [40, 5] },
      { type: "area_model", rows: [7], cols: [100, 40, 2] },
      { type: "area_model", rows: [6], cols: [8] },
    ],
  },
  {
    title: "Place value chart",
    specs: [
      { type: "place_value", number: "4307.25" },
      { type: "place_value", number: "9999999" },
      { type: "place_value", number: "0.125" },
      { type: "place_value", number: "50" },
    ],
  },
  {
    title: "Tape diagram",
    specs: [
      { type: "tape_diagram", bars: [{ label: "Cats", parts: 3 }, { label: "Dogs", parts: 2 }] },
      {
        type: "tape_diagram",
        bars: [
          { label: "Red", parts: 5, partLabel: "4" },
          { label: "Blue", parts: 2, partLabel: "4" },
          { label: "Green", parts: 1, partLabel: "4" },
        ],
        total: "32",
      },
      { type: "tape_diagram", bars: [{ label: "Strawberries", parts: 12, partLabel: "2.5" }, { label: "Kiwis", parts: 7, partLabel: "2.5" }], total: "47.5 pounds" },
    ],
  },
  {
    title: "Coordinate grid",
    specs: [
      { type: "coordinate_grid", xMin: -5, xMax: 5, yMin: -5, yMax: 5, points: [{ x: 2, y: -3, label: "A" }, { x: -4, y: 1, label: "B" }] },
      {
        type: "coordinate_grid", xMin: 0, xMax: 10, yMin: 0, yMax: 10, connect: true,
        points: [{ x: 1, y: 2 }, { x: 4, y: 5 }, { x: 7, y: 6 }, { x: 9, y: 9 }],
      },
      { type: "coordinate_grid", xMin: -5, xMax: 5, yMin: 1, yMax: 6, points: [{ x: 2, y: 1, label: "P" }, { x: 5, y: 4, label: "Q" }] },
      { type: "coordinate_grid", xMin: 2, xMax: 8, yMin: 3, yMax: 9, points: [{ x: 4, y: 5 }] },
    ],
  },
  {
    title: "Long division",
    specs: [
      { type: "long_division", dividend: 84, divisor: 4 },
      { type: "long_division", dividend: 84, divisor: 4, throughStep: 0 },
      { type: "long_division", dividend: 84, divisor: 4, throughStep: 1 },
      { type: "long_division", dividend: 126, divisor: 3 },
      { type: "long_division", dividend: 7425, divisor: 6 },
      { type: "long_division", dividend: 985, divisor: 24 },
      { type: "long_division", dividend: 50, divisor: 7 },
    ],
  },
  {
    title: "Timeline",
    specs: [
      {
        type: "timeline", min: 1600, max: 1800,
        events: [
          { year: 1607, label: "Jamestown" },
          { year: 1620, label: "Plymouth" },
          { year: 1776, label: "Independence" },
        ],
      },
      {
        type: "timeline", min: -800, max: 500,
        events: [
          { year: -753, label: "Rome founded" },
          { year: -44, label: "Caesar dies" },
          { year: 476, label: "Rome falls" },
        ],
      },
      {
        type: "timeline", min: 1760, max: 1790,
        events: [
          { year: 1765, label: "Stamp Act" },
          { year: 1770, label: "Boston Massacre" },
          { year: 1773, label: "Tea Party" },
          { year: 1775, label: "Lexington" },
          { year: 1776, label: "Declaration" },
          { year: 1783, label: "Treaty of Paris" },
        ],
      },
      { type: "timeline", min: 1900, max: 2000, events: [{ year: 1969, label: "Moon landing" }] },
      {
        type: "timeline", min: 1960, max: 1975,
        events: [
          { year: 1969, label: "Apollo 11 launches" },
          { year: 1969, label: "Eagle lands" },
          { year: 1969, label: "First moonwalk" },
          { year: 1969, label: "Splashdown" },
        ],
      },
    ],
  },
  {
    title: "Cycle diagram",
    specs: [
      { type: "cycle_diagram", title: "Water cycle", stages: ["Evaporation", "Condensation", "Precipitation", "Collection"] },
      { type: "cycle_diagram", title: "Butterfly life", stages: ["Egg", "Caterpillar", "Chrysalis", "Butterfly"] },
      { type: "cycle_diagram", stages: ["Igneous", "Sediment", "Sedimentary", "Metamorphic", "Magma"] },
      { type: "cycle_diagram", title: "Seasons", stages: ["Spring", "Summer", "Fall", "Winter", "Spring again", "Summer again", "Fall again", "Winter again"] },
      { type: "cycle_diagram", stages: ["Seed", "Sprout", "Plant"] },
    ],
  },
  {
    title: "Chain diagram",
    specs: [
      { type: "flow_chain", title: "Food chain", items: ["Grass", "Grasshopper", "Frog", "Hawk"] },
      { type: "flow_chain", items: ["Sun", "Producer", "Consumer", "Decomposer"] },
      { type: "flow_chain", title: "Cause and effect", items: ["Taxes", "Protests", "Revolution"] },
      { type: "flow_chain", items: ["Question", "Hypothesis", "Experiment", "Observation", "Conclusion"] },
    ],
  },
];

function Bubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 max-w-[720px] text-[15.5px] leading-7">
      {children}
    </div>
  );
}

export default function VisualsGallery() {
  return (
    <div className="h-dvh overflow-y-auto bg-background p-4 sm:p-8">
      <h1 className="text-2xl font-bold mb-6">Chat pictures gallery</h1>
      {SECTIONS.map((section) => (
        <section key={section.title} className="mb-8">
          <h2 className="text-lg font-semibold mb-3">{section.title}</h2>
          {section.specs.map((raw, i) => {
            const parsed = visualSpecSchema.safeParse(raw);
            return (
              <Bubble key={i}>
                {parsed.success ? <VisualBlock spec={parsed.data as VisualSpec} /> : <VisualInvalid />}
              </Bubble>
            );
          })}
        </section>
      ))}
      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-3">Whole tutor message</h2>
        <Bubble>
          <MessageContent content={SAMPLE_MESSAGE} className="text-gray-800 text-base leading-relaxed" />
        </Bubble>
        <Bubble>
          <MessageContent
            streaming
            content={'Let me draw that for you.\n\n```visual\n{"type": "number_li'}
            className="text-gray-800 text-base leading-relaxed"
          />
        </Bubble>
      </section>
      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-3">States</h2>
        <Bubble>
          <VisualPending />
        </Bubble>
        <Bubble>
          <VisualInvalid />
        </Bubble>
      </section>
    </div>
  );
}
