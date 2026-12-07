import { describe, expect, it } from "vitest";
import { insertUserSchema, MAX_STUDENT_AGE, updateUserSchema } from "./schema";

const student = { name: "Riley", email: "riley@example.com", parentEmail: "", grade: "8" };

describe("insertUserSchema age limit", () => {
  it("accepts a 14-year-old in grade 8", () => {
    expect(insertUserSchema.safeParse({ ...student, age: 14 }).success).toBe(true);
  });

  it("rejects a student older than the limit", () => {
    expect(insertUserSchema.safeParse({ ...student, age: MAX_STUDENT_AGE + 1 }).success).toBe(false);
  });
});

describe("updateUserSchema", () => {
  const changes = { name: "Riley", parentEmail: "parent@example.com", age: 12, grade: "6" };

  it("accepts name, parent email, age and grade", () => {
    expect(updateUserSchema.parse(changes)).toEqual(changes);
  });

  it("drops fields a profile edit may not change", () => {
    const parsed = updateUserSchema.parse({ ...changes, email: "new@example.com", id: "x" });
    expect(parsed).not.toHaveProperty("email");
    expect(parsed).not.toHaveProperty("id");
  });

  it("turns an empty parent email into null", () => {
    expect(updateUserSchema.parse({ ...changes, parentEmail: "" }).parentEmail).toBeNull();
  });

  it.each([
    { ...changes, name: "   " },
    { ...changes, grade: "9" },
    { ...changes, age: MAX_STUDENT_AGE + 1 },
    { ...changes, parentEmail: "not-an-email" },
  ])("rejects invalid changes %#", (bad) => {
    expect(updateUserSchema.safeParse(bad).success).toBe(false);
  });
});
