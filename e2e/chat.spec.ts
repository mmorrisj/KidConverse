import { expect, test } from "@playwright/test";
import { createStudent, openAs } from "./helpers";

// The tutor's reply is the one thing these tests fake: a real one needs an
// OpenAI key and costs money. Everything else (creating the chat, the page,
// the picture renderer) is the real app.
const REPLY = [
  "Good question! Where does 3/4 sit on this number line?",
  "",
  "```visual",
  JSON.stringify({ type: "number_line", min: 0, max: 1, denominator: 4, points: [{ value: 3 }] }),
  "```",
].join("\n");

test("a sent message appears at once and the tutor's reply streams in with its picture", async ({ page, request }) => {
  const student = await createStudent(request, "Chat");
  const question = "Where is 3/4 on a number line?";
  const now = new Date().toISOString();
  let saved: Record<string, unknown>[] = [];

  await page.route("**/api/chats/*/messages", async (route) => {
    const chatId = new URL(route.request().url()).pathname.split("/")[3];
    if (route.request().method() !== "POST") {
      return route.fulfill({ json: saved });
    }
    const base = { chatId, imageUrl: null, flagged: false, flagReason: null, createdAt: now };
    const userMessage = { ...base, id: "e2e-user", role: "user", content: question };
    const aiMessage = { ...base, id: "e2e-ai", role: "assistant", content: REPLY };
    saved = [userMessage, aiMessage];
    const half = Math.floor(REPLY.length / 2);
    const events = [
      { type: "userMessage", message: userMessage },
      { type: "aiChunk", chunk: REPLY.slice(0, half), content: REPLY.slice(0, half) },
      { type: "aiChunk", chunk: REPLY.slice(half), content: REPLY },
      { type: "complete", aiMessage },
    ];
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
    });
  });

  await openAs(page, student);
  await expect(page.getByText(`Hi ${student.name}.`)).toBeVisible();

  await page.getByRole("textbox", { name: "Message" }).fill(question);
  await page.getByRole("button", { name: "Send" }).click();

  // Exactly one copy in the conversation (the sidebar also shows it as the chat title).
  await expect(page.getByRole("main").getByText(question)).toHaveCount(1);
  await expect(page.getByRole("textbox", { name: "Message" })).toHaveValue("");
  await expect(page.getByText("Where does 3/4 sit on this number line?")).toBeVisible();
  await expect(page.getByRole("img", { name: /number line/i })).toBeVisible();
  // The spec is drawn, never shown as raw JSON.
  await expect(page.getByText('"type":"number_line"')).toHaveCount(0);
});

test("a failed send puts the student's words back in the box", async ({ page, request }) => {
  const student = await createStudent(request, "Fail");
  await page.route("**/api/chats/*/messages", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 500, json: { message: "Something went wrong" } })
      : route.fulfill({ json: [] }),
  );

  await openAs(page, student);
  await page.getByRole("textbox", { name: "Message" }).fill("What is 7 x 8?");
  await page.getByRole("button", { name: "Send" }).click();

  await expect(page.getByRole("textbox", { name: "Message" })).toHaveValue("What is 7 x 8?");
});
