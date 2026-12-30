import { expect, test } from "@playwright/test";
import { createStudent, openAs, sidebar } from "./helpers";

test("a student can study a flashcard deck", async ({ page, request }) => {
  const student = await createStudent(request, "Card");
  await openAs(page, student);

  await (await sidebar(page)).getByRole("link", { name: "Flashcards" }).click();
  await expect(page.getByRole("heading", { name: "Flashcards" })).toBeVisible();

  await page.getByRole("button", { name: "Study now" }).first().click();
  await expect(page.getByText("New card")).toBeVisible();

  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: "I got it!" }).click();

  // On to the next card, with the answer hidden again.
  await expect(page.getByRole("button", { name: "Show answer" })).toBeVisible();
});
