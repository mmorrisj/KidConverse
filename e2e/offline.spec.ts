import { expect, test } from "@playwright/test";
import { createStudent, openAs } from "./helpers";

test("a server hiccup keeps the student signed in and offers another try", async ({ page, request }) => {
  const student = await createStudent(request, "Hiccup");
  await page.route(`**/api/users/${student.id}`, (route) => route.abort());
  await openAs(page, student);
  await expect(page.getByRole("heading", { name: "StudyBuddy isn't answering" })).toBeVisible();
  await page.unroute(`**/api/users/${student.id}`);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(`Hi ${student.name}.`)).toBeVisible();
});

test("the picker does not say there are no students when it cannot load them", async ({ page }) => {
  await page.route("**/api/users", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText("StudyBuddy isn't answering")).toBeVisible();
  await expect(page.getByText("No students yet")).toHaveCount(0);
});

test("the student is told when a flashcard result is not saved", async ({ page, request }) => {
  const student = await createStudent(request, "Unsaved");
  await page.route("**/api/flashcards/review", (route) => route.abort());
  await openAs(page, student, "/flashcards");
  await page.getByRole("button", { name: "Study now" }).first().click();
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: "I got it!" }).click();
  await expect(page.getByText("That card wasn't saved", { exact: true })).toBeVisible({ timeout: 10_000 });
});
