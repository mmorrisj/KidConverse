import { expect, test, type APIRequestContext } from "@playwright/test";
import { createStudent, openAs, PARENT_PIN, sidebar, type Student } from "./helpers";

async function createChat(request: APIRequestContext, student: Student, title: string) {
  const response = await request.post("/api/chats", { data: { title, userId: student.id } });
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as { id: string; title: string };
}

// Every test here ends on the right PIN, which clears the wrong-try count (see parent.spec.ts).

test("a chat is renamed with the parent PIN", async ({ page, request }) => {
  const student = await createStudent(request, "Name");
  await createChat(request, student, "Old homework name");
  await openAs(page, student);

  await (await sidebar(page)).getByRole("button", { name: "Options for Old homework name" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();

  const dialog = page.getByRole("dialog", { name: "Rename chat" });
  await expect(dialog.getByLabel("Chat name")).toHaveValue("Old homework name");
  await dialog.getByLabel("Chat name").fill("Fractions practice");

  // No PIN, then a wrong one: nothing changes.
  await dialog.getByRole("button", { name: "Save name" }).click();
  await expect(dialog.getByText("Ask a grown-up to type the parent PIN.")).toBeVisible();
  await dialog.getByLabel("Parent PIN").fill("0000");
  await dialog.getByRole("button", { name: "Save name" }).click();
  await expect(dialog.getByText("That PIN is not right. Ask a grown-up to try again.")).toBeVisible();

  await dialog.getByLabel("Parent PIN").fill(PARENT_PIN);
  await dialog.getByRole("button", { name: "Save name" }).click();
  await expect(dialog).toBeHidden();

  const menu = await sidebar(page);
  await expect(menu.getByRole("button", { name: "Fractions practice", exact: true })).toBeVisible();
  await expect(menu.getByRole("button", { name: "Old homework name", exact: true })).toHaveCount(0);
});

test("a chat is deleted with the parent PIN, and the open chat closes", async ({ page, request }) => {
  const student = await createStudent(request, "Gone");
  const doomed = await createChat(request, student, "Chat to delete");
  await createChat(request, student, "Chat to keep");
  await openAs(page, student);

  // Open the chat that is about to be deleted.
  await (await sidebar(page)).getByRole("button", { name: "Chat to delete", exact: true }).click();
  await expect(page.getByText(`Hi ${student.name}.`)).toHaveCount(0);

  await (await sidebar(page)).getByRole("button", { name: "Options for Chat to delete" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();

  const dialog = page.getByRole("dialog", { name: "Delete this chat?" });
  await expect(dialog).toContainText("Chat to delete");

  // Cancel changes nothing.
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect((await sidebar(page)).getByRole("button", { name: "Chat to delete", exact: true })).toBeVisible();

  await (await sidebar(page)).getByRole("button", { name: "Options for Chat to delete" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await dialog.getByLabel("Parent PIN").fill(PARENT_PIN);
  await dialog.getByRole("button", { name: "Delete chat" }).click();
  await expect(dialog).toBeHidden();

  // Back on the greeting, with only the other chat left.
  await expect(page.getByText(`Hi ${student.name}.`)).toBeVisible();
  const menu = await sidebar(page);
  await expect(menu.getByRole("button", { name: "Chat to keep", exact: true })).toBeVisible();
  await expect(menu.getByRole("button", { name: "Chat to delete", exact: true })).toHaveCount(0);
  expect((await request.get(`/api/chats/${doomed.id}`)).status()).toBe(404);
});

test("the server refuses to rename or delete a chat without the PIN", async ({ request }) => {
  const student = await createStudent(request, "Lock");
  const chat = await createChat(request, student, "Protected chat");

  expect((await request.delete(`/api/chats/${chat.id}`)).status()).toBe(403);
  expect((await request.patch(`/api/chats/${chat.id}`, { data: { title: "Hacked" } })).status()).toBe(403);
  expect((await (await request.get(`/api/chats/${chat.id}`)).json()).title).toBe("Protected chat");

  // An empty name is refused even with the PIN. This right PIN also clears the wrong tries above.
  const blank = await request.patch(`/api/chats/${chat.id}`, { data: { title: "   ", parentPin: PARENT_PIN } });
  expect(blank.status()).toBe(400);
});
