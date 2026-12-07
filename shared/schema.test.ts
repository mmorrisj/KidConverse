import { describe, expect, it } from "vitest";
import { insertUserSchema, updateUserSchema } from "./schema";

describe("insertUserSchema", () => {
  const student = { name: "Riley", email: "riley@example.com", parentEmail: "", grade: "8" };

  it("accepts a student with a grade and no age", () => {
    expect(insertUserSchema.safeParse(student).success).toBe(true);
  });

  it("does not keep an age if one is sent", () => {
    expect(insertUserSchema.parse({ ...student, age: 14 })).not.toHaveProperty("age");
  });

  it("rejects a grade outside K-8", () => {
    expect(insertUserSchema.safeParse({ ...student, grade: "9" }).success).toBe(false);
  });
});

describe("updateUserSchema", () => {
  const changes = { name: "Riley", parentEmail: "parent@example.com", grade: "6" };

  it("accepts name, parent email and grade", () => {
    expect(updateUserSchema.parse(changes)).toEqual(changes);
  });

  it("drops fields a profile edit may not change", () => {
    const parsed = updateUserSchema.parse({ ...changes, email: "new@example.com", id: "x", age: 12 });
    expect(parsed).toEqual(changes);
  });

  it("turns an empty parent email into null", () => {
    expect(updateUserSchema.parse({ ...changes, parentEmail: "" }).parentEmail).toBeNull();
  });

  it.each([
    { ...changes, name: "   " },
    { ...changes, grade: "9" },
    { ...changes, parentEmail: "not-an-email" },
  ])("rejects invalid changes %#", (bad) => {
    expect(updateUserSchema.safeParse(bad).success).toBe(false);
  });
});
