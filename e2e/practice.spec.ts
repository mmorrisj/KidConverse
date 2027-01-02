import { expect, test, type Page } from "@playwright/test";
import { createStudent, openAs } from "./helpers";

const question = (id: string) => ({
  id, solId: "4.NS.1", itemType: "MCQ", difficulty: "medium", dok: 2, stem: `Question ${id}`,
  payload: { options: ["three", "four", "five", "six"] },
});

/** Stands in for the AI: numbered questions whose right answer is always "four". */
async function fakePractice(page: Page, review: unknown[] = []) {
  let made = 0;
  await page.route("**/api/sol/generate-item", (route) => route.fulfill({ json: question(`n${++made}`) }));
  await page.route("**/api/sol/review-queue/*", (route) => route.fulfill({ json: review }));
  await page.route("**/api/sol/submit-attempt", (route) => {
    const right = route.request().postDataJSON().response === "B";
    return route.fulfill({
      json: { id: "a", is_correct: right, score: right ? 1 : 0, max_score: 1, feedback: "Count on.", correct_answer: "B" },
    });
  });
}

async function answer(page: Page, option: string) {
  await page.getByRole("radio", { name: option }).click();
  await page.getByRole("button", { name: "Submit Answer" }).click();
}

async function startTopic(page: Page) {
  await page.getByRole("group", { name: "Subject" }).getByRole("button", { name: /math/i }).click();
  await page.getByRole("button", { name: /New ?4\./ }).first().click();
  await expect(page.getByText("1 of 5")).toBeVisible();
}

test("a miss shows the right answer, and a set can be ended early", async ({ page, request }) => {
  await fakePractice(page);
  await openAs(page, await createStudent(request, "Prac"), "/sol-assessment");
  await startTopic(page);
  // The official wording can give away an answer, so only the short title shows.
  await expect(page.getByText("Place value to nine digits")).toBeVisible();
  await expect(page.getByText("The student will")).toBeHidden();

  await answer(page, "three");
  await expect(page.getByText("Right answer:").locator("..")).toContainText("four");
  await page.getByRole("button", { name: "Next Question (2 of 5)" }).click();
  await expect(page.getByText("Question n2")).toBeVisible();
  await answer(page, "four");
  await expect(page.getByText("Correct", { exact: true })).toBeVisible();
  await expect(page.getByText("Right answer:")).toBeHidden();

  await page.getByRole("button", { name: "End practice" }).click();
  await expect(page.getByText("How you did")).toBeInViewport();
  await expect(page.getByText("50%")).toBeVisible();
});

test("retrying a missed question does not shrink the next set", async ({ page, request }) => {
  await fakePractice(page, [{ item: question("old"), lastAttemptAt: "2026-12-01", solId: "4.NS.1" }]);
  await openAs(page, await createStudent(request, "Rev"), "/sol-assessment");

  await page.getByRole("button", { name: "Try It Again Now" }).click();
  await expect(page.getByText("Question old")).toBeVisible();
  await answer(page, "four");
  await page.getByRole("button", { name: "Try Another Set" }).click();
  await startTopic(page);
});

test("the helper is told the short topic and the choices, not the official text", async ({ page, request }) => {
  await fakePractice(page);
  let context = "";
  await page.route("**/api/chats/*/messages", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    context = route.request().postDataJSON().context;
    const aiMessage = { id: "h", role: "assistant", content: "What does each digit stand for?" };
    return route.fulfill({ contentType: "text/event-stream", body: `data: ${JSON.stringify({ type: "complete", aiMessage })}\n\n` });
  });
  await openAs(page, await createStudent(request, "Help"), "/sol-assessment");
  await startTopic(page);

  await page.getByRole("button", { name: "Need help with this?" }).click();
  await page.getByRole("button", { name: "Give me a quick lesson" }).click();
  await expect(page.getByText("What does each digit stand for?")).toBeVisible();
  expect(context).toContain("Topic: Place value to nine digits");
  expect(context).toContain("three\nfour");
  expect(context).not.toContain("The student will");
});
