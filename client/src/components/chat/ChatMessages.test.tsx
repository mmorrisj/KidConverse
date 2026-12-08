// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Message, User } from "@shared/schema";
import ChatMessages from "./ChatMessages";

const user = { id: "u1", name: "Sam Lee", grade: "6" } as User;

function html(props: { chatId: string | null; messages?: Partial<Message>[]; streamingContent?: string; isStreaming?: boolean; pendingMessage?: { content: string; hasImage: boolean } | null }) {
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
});
