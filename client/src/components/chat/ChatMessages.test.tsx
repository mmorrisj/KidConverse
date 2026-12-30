// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Message, User } from "@shared/schema";
import ChatMessages from "./ChatMessages";

const user = { id: "u1", name: "Sam Lee", grade: "6" } as User;

function html(props: { chatId: string | null; messages?: Partial<Message>[]; streamingContent?: string; isStreaming?: boolean; pendingMessage?: { content: string; hasImage: boolean; imageSrc?: string | null } | null }) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  if (props.chatId) client.setQueryData(["/api/chats", props.chatId, "messages"], props.messages ?? []);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <ChatMessages
        chatId={props.chatId}
        currentUser={user}
        streamingContent={props.streamingContent}
        isStreaming={props.isStreaming}
        pendingMessage={props.pendingMessage}
      />
    </QueryClientProvider>,
  );
}

describe("ChatMessages", () => {
  it("greets the student by first name before a chat starts", () => {
    expect(html({ chatId: null })).toContain("Hi Sam.");
  });

  it("shows that the tutor is thinking until the first words arrive", () => {
    const waiting = html({ chatId: "c1", isStreaming: true, streamingContent: "" });
    expect(waiting).toContain("StudyBuddy is thinking");
    expect(waiting).not.toContain("Hi Sam.");
  });

  it("replaces the thinking note with the reply once it starts", () => {
    const replying = html({ chatId: "c1", isStreaming: true, streamingContent: "Let us look" });
    expect(replying).toContain("Let us look");
    expect(replying).not.toContain("StudyBuddy is thinking");
  });

  it("does not jump back to the greeting when a reply has just finished", () => {
    expect(html({ chatId: "c1", isStreaming: false })).not.toContain("Hi Sam.");
  });

  it("shows the student's message as soon as it is sent, before a chat exists", () => {
    const sent = html({ chatId: null, pendingMessage: { content: "What is a prime number?", hasImage: false } });
    expect(sent).toContain("What is a prime number?");
    expect(sent).toContain("StudyBuddy is thinking");
    expect(sent).not.toContain("Hi Sam.");
  });

  it("shows the sent message after the earlier ones in an open chat", () => {
    const sent = html({
      chatId: "c1",
      messages: [{ id: "m1", role: "user", content: "first question", createdAt: new Date() }],
      pendingMessage: { content: "second question", hasImage: true },
    });
    expect(sent.indexOf("first question")).toBeLessThan(sent.indexOf("second question"));
    expect(sent).toContain("Photo attached");
  });

  it("shows the photo itself in a message that has just been sent", () => {
    const sent = html({
      chatId: "c1",
      pendingMessage: { content: "Can you check this?", hasImage: true, imageSrc: "blob:http://localhost/abc" },
    });
    expect(sent).toContain('<img src="blob:http://localhost/abc" alt="Homework photo"');
    expect(sent).not.toContain("Photo attached");
  });

  it("shows when each message was sent, without needing to hover", () => {
    const today = new Date();
    today.setHours(15, 5, 0, 0);
    const lastYear = new Date(today.getFullYear() - 1, 2, 9, 9, 30);
    const shown = html({
      chatId: "c1",
      messages: [
        { id: "m1", role: "user", content: "old question", createdAt: lastYear },
        { id: "m2", role: "assistant", content: "new answer", createdAt: today },
      ],
    });
    const times = [...shown.matchAll(/<time[^>]*dateTime="([^"]+)"[^>]*>([^<]+)<\/time>/g)];
    expect(times.map((t) => t[1])).toEqual([lastYear.toISOString(), today.toISOString()]);
    // An older message says which day; one from today gives only the time.
    expect(times[0][2]).toMatch(/9/);
    expect(times[0][2]).toMatch(/Mar/);
    expect(times[1][2]).not.toMatch(/[A-Za-z]{3} \d/);
    expect(times[1][2]).toMatch(/3:05|15:05/);
  });
  it("shows the student's message on a navy bubble", () => {
    const host = document.createElement("div");
    host.innerHTML = html({
      chatId: "c1",
      messages: [{ id: "m1", role: "user", content: "my question", createdAt: new Date() }],
      pendingMessage: { content: "my follow-up", hasImage: false },
    });
    const bubbles = [...host.querySelectorAll(".bg-primary.text-primary-foreground")];
    expect(bubbles.map((b) => b.textContent).join("|")).toContain("my question");
    expect(bubbles.map((b) => b.textContent).join("|")).toContain("my follow-up");
  });
});
