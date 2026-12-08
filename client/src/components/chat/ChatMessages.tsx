import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import type { Message, User } from "@shared/schema";
import { MessageContent } from '../MessageContent';

interface ChatMessagesProps {
  chatId: string | null;
  currentUser: User;
  streamingContent?: string;
  isStreaming?: boolean;
  /** A message the student has just sent that the server has not confirmed yet. */
  pendingMessage?: PendingMessage | null;
}

export interface PendingMessage {
  content: string;
  hasImage: boolean;
}

const time = (date: Date | string) =>
  new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** The tutor's mark, shown beside each of its replies. */
function TutorMark() {
  return (
    <div
      aria-hidden
      className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground"
    >
      S
    </div>
  );
}

function Greeting({ name }: { name: string }) {
  return (
    <div className="flex h-full items-center justify-center px-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Hi {name.trim().split(/\s+/)[0]}.</h1>
        <p className="mt-2 text-lg text-muted-foreground">What are you working on?</p>
      </div>
    </div>
  );
}

export default function ChatMessages({ 
  chatId,
  currentUser,
  streamingContent = '', 
  isStreaming = false,
  pendingMessage = null,
}: ChatMessagesProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: messages = [], isLoading } = useQuery<Message[]>({
    queryKey: ['/api/chats', chatId, 'messages'],
    enabled: !!chatId,
  });

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    messagesEndRef.current?.scrollIntoView({ behavior, block: "end" });
  };

  useEffect(() => {
    scrollToBottom(streamingContent ? "smooth" : "instant");
  }, [messages, streamingContent, pendingMessage]);

  if (!chatId && !pendingMessage) return <Greeting name={currentUser.name} />;

  if (isLoading && !pendingMessage) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Loading messages" />
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto scroll-smooth">
      <div className="mx-auto w-full max-w-[720px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {messages.map((message) =>
          message.role === "user" ? (
            <div key={message.id} className="flex justify-end" title={time(message.createdAt)}>
              <div className="max-w-[80%] rounded-2xl rounded-br-md bg-secondary px-4 py-2.5">
                {message.imageUrl && (
                  <img
                    src={`${window.location.origin}${message.imageUrl}`}
                    alt="Homework photo"
                    className="mb-2 h-auto max-h-[300px] max-w-full rounded-lg border border-border"
                  />
                )}
                <p className="whitespace-pre-wrap break-words text-[15.5px] leading-7">{message.content}</p>
              </div>
            </div>
          ) : (
            <div key={message.id} className="flex gap-3" title={time(message.createdAt)}>
              <TutorMark />
              <div className="min-w-0 flex-1">
                <MessageContent content={message.content} className="text-[15.5px] leading-7" />
              </div>
            </div>
          ),
        )}

        {pendingMessage && (
          <div className="flex justify-end">
            <div className="max-w-[80%] rounded-2xl rounded-br-md bg-secondary px-4 py-2.5">
              {pendingMessage.hasImage && <p className="text-sm text-muted-foreground">Photo attached</p>}
              <p className="whitespace-pre-wrap break-words text-[15.5px] leading-7">{pendingMessage.content}</p>
            </div>
          </div>
        )}

        {isStreaming && streamingContent && (
          <div className="flex gap-3">
            <TutorMark />
            <div className="min-w-0 flex-1">
              <MessageContent streaming content={streamingContent} className="text-[15.5px] leading-7" />
            </div>
          </div>
        )}

        {(isStreaming || pendingMessage) && !streamingContent && (
          <div className="flex items-center gap-3 text-muted-foreground" role="status">
            <TutorMark />
            <span className="flex gap-1" aria-hidden>
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: "0.1s" }} />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: "0.2s" }} />
            </span>
            <span className="text-sm">StudyBuddy is thinking...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
