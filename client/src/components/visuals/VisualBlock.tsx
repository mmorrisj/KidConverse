import { describeVisual, type VisualSpec } from "@shared/visuals";
import FractionBar from "./FractionBar";
import NumberLine from "./NumberLine";
import AreaModel from "./AreaModel";
import PlaceValueChart from "./PlaceValueChart";
import TapeDiagram from "./TapeDiagram";
import CoordinateGrid from "./CoordinateGrid";
import LongDivision from "./LongDivision";
import Timeline from "./Timeline";
import CycleDiagram from "./CycleDiagram";
import FlowChain from "./FlowChain";

function Picture({ spec }: { spec: VisualSpec }) {
  switch (spec.type) {
    case "fraction_bar":
      return <FractionBar spec={spec} />;
    case "number_line":
      return <NumberLine spec={spec} />;
    case "area_model":
      return <AreaModel spec={spec} />;
    case "place_value":
      return <PlaceValueChart spec={spec} />;
    case "tape_diagram":
      return <TapeDiagram spec={spec} />;
    case "coordinate_grid":
      return <CoordinateGrid spec={spec} />;
    case "long_division":
      return <LongDivision spec={spec} />;
    case "timeline":
      return <Timeline spec={spec} />;
    case "cycle_diagram":
      return <CycleDiagram spec={spec} />;
    case "flow_chain":
      return <FlowChain spec={spec} />;
  }
}

// Draws a picture from a spec that has already passed visualSpecSchema.
export function VisualBlock({ spec }: { spec: VisualSpec }) {
  return (
    <figure className="visual-block text-gray-800 dark:text-gray-100" role="img" aria-label={describeVisual(spec)}>
      <Picture spec={spec} />
    </figure>
  );
}

export function VisualPending() {
  return <p className="visual-note text-gray-800 dark:text-gray-100 animate-pulse">Drawing…</p>;
}

export function VisualInvalid() {
  return <p className="visual-note text-gray-800 dark:text-gray-100">My drawing didn't work. Ask me to try again!</p>;
}
