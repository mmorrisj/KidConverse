import { describe, expect, it } from "vitest";
import { voiceGuidance } from "./voice";

describe("voiceGuidance", () => {
  it.each(["K", "1", "4", "5"])("uses the younger voice for grade %s", (grade) => {
    expect(voiceGuidance(grade)).toContain("VOICE (grades K-5)");
  });

  it.each(["6", "7", "8"])("uses the older voice for grade %s", (grade) => {
    expect(voiceGuidance(grade)).toContain("VOICE (grades 6-8)");
  });
});
