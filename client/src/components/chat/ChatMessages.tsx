import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { BookOpen } from "lucide-react";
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
  /** A copy of the photo held on this device, shown until the saved message takes over. */
  imageSrc?: string | null;
}

/** "3:05 PM" for today's messages, "Mar 9, 9:30 AM" for older ones. */
function sentAt(date: Date | string): string {
  const sent = new Date(date);
  const clock = sent.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (sent.toDateString() === new Date().toDateString()) return clock;
  const sameYear = sent.getFullYear() === new Date().getFullYear();
  const day = sent.toLocaleDateString([], { month: "short", day: "numeric", year: sameYear ? undefined : "numeric" });
  return `${day}, ${clock}`;
}

function SentTime({ date, className = "" }: { date: Date | string; className?: string }) {
  return (
    <time dateTime={new Date(date).toISOString()} className={`mt-1 block text-xs text-muted-foreground ${className}`}>
      {sentAt(date)}
    </time>
  );
}

/** The tutor's mark, shown beside each of its replies. */
function TutorMark() {
  return (
    <div aria-hidden className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center">
      <BookOpen className="h-5 w-5 text-primary" />
    </div>
  );
}

function Greeting({ name }: { name: string }) {
  return (
    <div className="flex h-full items-center justify-center px-6">
      <div className="text-center">
        <h1 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">Hi {name.trim().split(/\s+/)[0]}.</h1>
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
            <div key={message.id} className="flex flex-col items-end">
              <div className="max-w-[80%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-foreground">
                {message.imageUrl && (
                  <img
                    src={`${window.location.origin}${message.imageUrl}`}
                    alt="Homework photo"
                    className="mb-2 h-auto max-h-[300px] max-w-full rounded-lg border border-border"
                  />
                )}
                <p className="whitespace-pre-wrap break-words text-[15.5px] leading-7">{message.content}</p>
              </div>
              <SentTime date={message.createdAt} className="pr-1" />
            </div>
          ) : (
            <div key={message.id} className="flex gap-3">
              <TutorMark />
              <div className="min-w-0 flex-1">
                <MessageContent content={message.content} className="text-[15.5px] leading-7" />
                <SentTime date={message.createdAt} />
              </div>
            </div>
          ),
        )}

        {pendingMessage && (
          <div className="flex justify-end">
            <div className="max-w-[80%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-foreground">
              {pendingMessage.imageSrc ? (
                <img
                  src={pendingMessage.imageSrc}
                  alt="Homework photo"
                  className="mb-2 h-auto max-h-[300px] max-w-full rounded-lg border border-border"
                />
              ) : (
                pendingMessage.hasImage && <p className="text-sm text-primary-foreground/80">Photo attached</p>
              )}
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
