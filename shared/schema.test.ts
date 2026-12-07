import { describe, expect, it } from "vitest";
import { insertUserSchema, MAX_STUDENT_AGE } from "./schema";

const student = { name: "Riley", email: "riley@example.com", parentEmail: "", grade: "8" };

describe("insertUserSchema age limit", () => {
  it("accepts a 14-year-old in grade 8", () => {
    expect(insertUserSchema.safeParse({ ...student, age: 14 }).success).toBe(true);
  });

  it("rejects a student older than the limit", () => {
    expect(insertUserSchema.safeParse({ ...student, age: MAX_STUDENT_AGE + 1 }).success).toBe(false);
  });
});
