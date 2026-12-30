import { expect, test } from "@playwright/test";
import { createStudent, sidebar } from "./helpers";

test("the picker asks who you are before opening an account, and Switch User comes back", async ({ page, request }) => {
  const student = await createStudent(request, "Pick");

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Who's learning today?" })).toBeVisible();

  // Saying no leaves you on the picker.
  await page.getByRole("button", { name: student.name }).click();
  await expect(page.getByText(`Are you ${student.name}?`)).toBeVisible();
  await page.getByRole("button", { name: "No, go back" }).click();
  await expect(page.getByRole("heading", { name: "Who's learning today?" })).toBeVisible();

  // Saying yes opens that student's chat.
  await page.getByRole("button", { name: student.name }).click();
  await page.getByRole("button", { name: "Yes, that's me!" }).click();
  await expect(page.getByText(`Hi ${student.name}.`)).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Message" })).toBeVisible();

  await (await sidebar(page)).getByRole("button", { name: "Switch User" }).click();
  await expect(page.getByRole("heading", { name: "Who's learning today?" })).toBeVisible();
});
