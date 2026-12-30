import { expect, test } from "@playwright/test";
import { createStudent, openAs, PARENT_PIN, sidebar } from "./helpers";

// Each wrong PIN counts towards the household lockout (5 wrong tries), and a
// right one clears the count. Every test here ends on the right PIN.

test("the parent overview needs the PIN", async ({ page, request }) => {
  const student = await createStudent(request, "Kid");

  await page.goto("/");
  await page.getByRole("link", { name: "Parent overview" }).click();

  await page.getByLabel("Parent PIN").fill("0000");
  await page.getByRole("button", { name: "Show progress" }).click();
  await expect(page.getByText("That PIN is not right. Please try again.")).toBeVisible();
  await expect(page.getByText(student.name)).toHaveCount(0);

  await page.getByLabel("Parent PIN").fill(PARENT_PIN);
  await page.getByRole("button", { name: "Show progress" }).click();
  await expect(page.getByRole("heading", { name: "Parent overview" })).toBeVisible();
  await expect(page.getByText(student.name).first()).toBeVisible();
});

test("a profile edit is saved with the parent PIN", async ({ page, request }) => {
  const student = await createStudent(request, "Edit");
  const renamed = `${student.name}x`;
  await openAs(page, student, "/profile");

  await expect(page.getByRole("heading", { name: "Edit Profile" })).toBeVisible();
  await page.getByLabel("Your Name").fill(renamed);
  await page.getByLabel("Parent PIN").fill(PARENT_PIN);
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByText(`Hi ${renamed}.`)).toBeVisible();
  await expect(await sidebar(page)).toContainText(renamed);
});
