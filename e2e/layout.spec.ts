import { expect, test } from "@playwright/test";
import { createStudent, isPhone, openAs, sidebar } from "./helpers";

const SCREENS = [
  { path: "/", heading: null },
  { path: "/sol-assessment", heading: "SOL practice" },
  { path: "/flashcards", heading: "Flashcards" },
  { path: "/profile", heading: "Edit Profile" },
];

test("no screen is wider than the device", async ({ page, request }) => {
  const student = await createStudent(request, "Wide");
  await openAs(page, student);

  for (const screen of SCREENS) {
    await page.goto(screen.path);
    if (screen.heading) await expect(page.getByRole("heading", { name: screen.heading })).toBeVisible();
    else await expect(page.getByRole("textbox", { name: "Message" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${screen.path} overflows sideways`).toBeLessThanOrEqual(0);
  }
});

test("the slide-over menu opens and closes on a small screen", async ({ page, request }) => {
  test.skip(!isPhone(page), "the sidebar is always open on wide screens");
  const student = await createStudent(request, "Menu");
  await openAs(page, student);

  const menu = await sidebar(page);
  await expect(menu.getByRole("link", { name: "SOL practice" })).toBeVisible();
  await menu.getByRole("button", { name: "Close menu" }).click();
  await expect(menu).toBeHidden();
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
});
