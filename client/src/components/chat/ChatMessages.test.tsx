// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Message, User } from "@shared/schema";
import ChatMessages from "./ChatMessages";

const user = { id: "u1", name: "Sam Lee", grade: "6" } as User;

function html(props: { chatId: string | null; messages?: Partial<Message>[]; streamingContent?: string; isStreaming?: boolean }) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  if (props.chatId) client.setQueryData(["/api/chats", props.chatId, "messages"], props.messages ?? []);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <ChatMessages
        chatId={props.chatId}
        currentUser={user}
        streamingContent={props.streamingContent}
        isStreaming={props.isStreaming}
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
});
