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

test("a homework photo is uploaded, stored and shown in the message right away", async ({ page, request }) => {
  const student = await createStudent(request, "Snap");

  // The upload is real. Only the tutor's reply is held back, so the message stays in its just-sent state.
  let sentBody: { content?: string; imageUrl?: string } = {};
  await page.route("**/api/chats/*/messages", (route) => {
    if (route.request().method() !== "POST") return route.fulfill({ json: [] });
    sentBody = route.request().postDataJSON();
    return new Promise(() => {});
  });

  await openAs(page, student);
  await page.getByRole("button", { name: "Add a homework photo" }).click();
  // A 1x1 PNG.
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64",
  );
  await page.locator(".uppy-Dashboard-input").first().setInputFiles({ name: "homework.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: /Upload 1 file/ }).click();
  await expect(page.getByText("Homework photo attached")).toBeVisible();

  await page.getByRole("textbox", { name: "Message" }).fill("Can you check this?");
  await page.getByRole("button", { name: "Send" }).click();

  const photo = page.getByRole("main").getByRole("img", { name: "Homework photo", exact: true });
  await expect(photo).toBeVisible();
  await expect(photo).toHaveAttribute("src", /^blob:/);
  // It has really loaded, not just been given an address.
  expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  // The message carries the stored photo's address, and the photo can be read back from it.
  await expect.poll(() => sentBody.imageUrl).toMatch(/\/objects\/uploads\/[0-9a-f-]{36}$/);
  const stored = await request.get(new URL(sentBody.imageUrl!, "http://localhost:5099").pathname);
  expect(stored.ok()).toBeTruthy();
  // The browser turned it into a JPEG before sending.
  expect(stored.headers()["content-type"]).toBe("image/jpeg");
  expect(stored.headers()["x-content-type-options"]).toBe("nosniff");
});

test("the photo store turns away files that are not pictures", async ({ request }) => {
  const { uploadURL } = await (await request.post("/api/objects/upload")).json();

  const notAPhoto = await request.put(uploadURL, { data: "<svg onload=alert(1)>", headers: { "Content-Type": "image/svg+xml" } });
  expect(notAPhoto.status()).toBe(415);

  const unknownAddress = await request.put("/objects/uploads/123e4567-e89b-42d3-a456-426614174000", { data: "x" });
  expect(unknownAddress.status()).toBe(404);
  expect((await request.get(uploadURL)).status()).toBe(404);
});

test("the picture button asks the tutor for a picture of what is being talked about", async ({ page, request }) => {
  const student = await createStudent(request, "Draw");
  const sent: string[] = [];
  await page.route("**/api/chats/*/messages", async (route) => {
    if (route.request().method() !== "POST") return route.fulfill({ json: [] });
    const { content } = route.request().postDataJSON();
    sent.push(content);
    const chatId = new URL(route.request().url()).pathname.split("/")[3];
    const base = { chatId, imageUrl: null, flagged: false, flagReason: null, createdAt: new Date().toISOString() };
    const events = [
      { type: "userMessage", message: { ...base, id: `u${sent.length}`, role: "user", content } },
      { type: "complete", aiMessage: { ...base, id: `a${sent.length}`, role: "assistant", content: REPLY } },
    ];
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
    });
  });

  await openAs(page, student);
  const pictureButton = page.getByRole("button", { name: "Show me a picture", exact: true });

  // Nothing to draw yet: no chat and an empty box.
  await expect(pictureButton).toBeDisabled();

  // With a question typed, it sends the question and the request together.
  await page.getByRole("textbox", { name: "Message" }).fill("What is 3/4?");
  await pictureButton.click();
  await expect.poll(() => sent).toEqual(["What is 3/4?\n\nCan you show me a picture?"]);
  await expect(page.getByRole("textbox", { name: "Message" })).toHaveValue("");
  // The new chat is named after the question alone.
  const chats = await (await request.get(`/api/chats?userId=${student.id}`)).json();
  expect(chats.map((chat: { title: string }) => chat.title)).toEqual(["What is 3/4?"]);

  // Inside a chat it works on its own.
  await expect(pictureButton).toBeEnabled();
  await pictureButton.click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]).toBe("Can you show me a picture?");
});
