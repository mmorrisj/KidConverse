import { describe, expect, it } from "vitest";
import { MemStorage } from "./storage";

describe("MemStorage.updateUser", () => {
  it("changes the profile and keeps id and email", async () => {
    const storage = new MemStorage();
    const user = await storage.createUser({ name: "Sam", email: "sam@example.com", parentEmail: null, age: 10, grade: "5" });

    const updated = await storage.updateUser(user.id, { name: "Samuel", parentEmail: "p@example.com", age: 11, grade: "6" });

    expect(updated).toMatchObject({ id: user.id, email: "sam@example.com", name: "Samuel", parentEmail: "p@example.com", age: 11, grade: "6" });
    expect(await storage.getUser(user.id)).toEqual(updated);
  });

  it("returns undefined for an unknown user", async () => {
    const storage = new MemStorage();
    expect(await storage.updateUser("missing", { name: "A", parentEmail: null, age: 9, grade: "4" })).toBeUndefined();
  });
});
