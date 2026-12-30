import { expect, test } from "@playwright/test";

// What "Add to Home Screen" on an iPad needs: full-screen mode, a name and an icon.
test("the page can be added to a home screen", async ({ page, request }) => {
  await page.goto("/");

  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "StudyBuddy");

  const touchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  const iconResponse = await request.get(touchIcon!);
  expect(iconResponse.headers()["content-type"]).toBe("image/png");

  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifestResponse = await request.get(manifestHref!);
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = await manifestResponse.json();
  expect(manifest.name).toBe("StudyBuddy");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/");

  // Every icon the manifest names is really there.
  for (const icon of manifest.icons) {
    const response = await request.get(icon.src);
    expect(response.ok(), icon.src).toBeTruthy();
    expect(response.headers()["content-type"]).toBe(icon.type);
  }
});
