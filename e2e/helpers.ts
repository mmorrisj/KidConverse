import { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";

/** Matches PARENT_PIN in playwright.config.ts. */
export const PARENT_PIN = "4821";

export interface Student {
  id: string;
  name: string;
  grade: string;
}

let counter = 0;

/** Registers a student through the API, with a name no other test uses. */
export async function createStudent(request: APIRequestContext, prefix: string, grade = "4"): Promise<Student> {
  counter += 1;
  const name = `${prefix}${Date.now().toString(36).slice(-4)}${counter}`;
  const response = await request.post("/api/users/register", {
    data: { name, email: `${name.toLowerCase()}@example.com`, parentEmail: "", grade, parentPin: PARENT_PIN },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  return body.user ?? body;
}

/** Opens the app already signed in as the student, skipping the picker. */
export async function openAs(page: Page, student: Student, path = "/") {
  await page.addInitScript((id) => {
    localStorage.setItem("studybuddy-user-id", id);
    localStorage.setItem("studybuddy-last-active", String(Date.now()));
  }, student.id);
  await page.goto(path);
}

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1280) < 1024;

/**
 * The sidebar: fixed on wide screens, a slide-over that has to be opened on
 * narrow ones. Returns the element holding the links.
 */
export async function sidebar(page: Page): Promise<Locator> {
  if (!isPhone(page)) return page.locator("aside");
  const drawer = page.getByRole("dialog", { name: "Menu" });
  // A drawer that is sliding shut is still on screen, so go by its state, not by whether it can be seen.
  const open = page.locator('[role="dialog"][data-state="open"]').filter({ has: page.getByRole("navigation", { name: "Screens" }) });
  if ((await open.count()) === 0) {
    await expect(drawer).toBeHidden();
    await page.getByRole("button", { name: "Open menu" }).click();
  }
  await expect(open).toBeVisible();
  return drawer;
}
