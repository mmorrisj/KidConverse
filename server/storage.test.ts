import { describe, expect, it, vi } from "vitest";
import { MemStorage } from "./storage";

describe("MemStorage.updateUser", () => {
  it("changes the profile and keeps id and email", async () => {
    const storage = new MemStorage();
    const user = await storage.createUser({ name: "Sam", email: "sam@example.com", parentEmail: null, grade: "5" });

    const updated = await storage.updateUser(user.id, { name: "Samuel", parentEmail: "p@example.com", grade: "6" });

    expect(updated).toMatchObject({ id: user.id, email: "sam@example.com", name: "Samuel", parentEmail: "p@example.com", grade: "6" });
    expect(await storage.getUser(user.id)).toEqual(updated);
  });

  it("returns undefined for an unknown user", async () => {
    const storage = new MemStorage();
    expect(await storage.updateUser("missing", { name: "A", parentEmail: null, grade: "4" })).toBeUndefined();
  });
});

describe("MemStorage assessment item bank", () => {
  it("finds items by standard id", async () => {
    const storage = new MemStorage();
    const make = (solId: string) =>
      storage.createAssessmentItem({ solId, itemType: "MCQ", difficulty: "medium", dok: 2, stem: "Q?", payload: {} });
    const a = await make("USI.6");
    await make("USI.7");
    const b = await make("USI.6");

    const found = await storage.getAssessmentItemsBySol("USI.6");
    expect(found.map((i) => i.id).sort()).toEqual([a.id, b.id].sort());
    expect(await storage.getAssessmentItemsBySol("VS.1")).toEqual([]);
  });
});

describe("MemStorage SOL standards", () => {
  it("loads the current standards file", async () => {
    const storage = new MemStorage();
    await vi.waitFor(async () => {
      expect((await storage.getSolStandards()).length).toBeGreaterThan(200);
    });
    const grade8Math = await storage.getSolStandards("mathematics", "8");
    expect(grade8Math).toHaveLength(16);
    expect(grade8Math[0]).toMatchObject({ subject: "mathematics", grade: "8" });
    expect(grade8Math[0].strand).not.toBe("");
  });
});
