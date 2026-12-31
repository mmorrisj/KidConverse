import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { solTitle } from "./solTitles";

const standards: { id: string; subject: string; grade: string }[] = JSON.parse(readFileSync("SOL/standards-2026.json", "utf-8"));

describe("solTitle", () => {
  it("has a short title for every standard", () => {
    for (const { id } of standards) {
      expect(solTitle(id), id).not.toBe(`Topic ${id}`);
      expect(solTitle(id).length, id).toBeLessThanOrEqual(45);
    }
  });

  it("does not use a title twice on one student's topic list", () => {
    const seen = new Set<string>();
    for (const { id, subject, grade } of standards) {
      const key = `${grade} ${subject} ${solTitle(id)}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
    }
  });

  it("falls back to the id, never the description", () => {
    expect(solTitle("NEW.1")).toBe("Topic NEW.1");
  });
});
