/**
 * Builds the parent summary email. Pure functions, so what a parent is told
 * can be tested without a mail server.
 */
import type { Chat, Message, User } from "@shared/schema";
import { messageTextForEmail } from "./emailText";

const HOUR_MS = 60 * 60 * 1000;
// Used when there is no record of the last email. Slightly over a day, so a
// late run or a clock change leaves no gap.
const FALLBACK_MS = 25 * HOUR_MS;
export const MAX_MESSAGES_PER_CHAT = 10;
export const MAX_FLAGGED = 25;

/** The summary covers everything after the last one that was sent. */
export function summaryStart(lastSentAt: Date | undefined, now: Date): Date {
  return lastSentAt && lastSentAt < now ? lastSentAt : new Date(now.getTime() - FALLBACK_MS);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// The tags the tutor is told to use. Only these are removed, so "3 < 5" in a
// reply survives.
const TUTOR_TAG =
  /<\/?(?:strong|em|b|i|u|code|pre|ol|ul|li|p|br|div|span|h[1-6]|table|thead|tbody|tr|td|th|blockquote|a|sup|sub)(?:\s[^<>]*)?\/?>/gi;

/** A message as plain text. What the child typed is never changed. */
export function plainMessageText(message: { role: string; content: string }): string {
  const text = messageTextForEmail(message);
  if (message.role !== "assistant") return text;
  return text
    .replace(/<\/(?:p|li|div|h[1-6]|tr)>|<br\s*\/?>/gi, "\n")
    .replace(TUTOR_TAG, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

/** Escaped, shortened text ready to place in the email. */
function excerpt(text: string, limit: number): string {
  const chars = Array.from(text);
  const short = chars.length > limit ? `${chars.slice(0, limit).join("")}...` : text;
  return escapeHtml(short).replace(/\n/g, "<br>");
}

export interface ChatActivity {
  chat: Pick<Chat, "title">;
  /** Only the messages sent since the last summary, oldest first. */
  messages: Message[];
}

/** Chats with messages in (since, until], keeping only those messages. */
export function activityBetween(
  chats: { chat: Chat; messages: Message[] }[],
  since: Date,
  until: Date,
): ChatActivity[] {
  return chats
    .map(({ chat, messages }) => ({
      chat,
      messages: messages.filter((m) => {
        const at = new Date(m.createdAt).getTime();
        return at > since.getTime() && at <= until.getTime();
      }),
    }))
    .filter((activity) => activity.messages.length > 0);
}

/** The email body, or null when there is nothing to report. */
export function buildSummaryHtml(user: Pick<User, "name">, activity: ChatActivity[]): string | null {
  if (activity.length === 0) return null;
  const name = escapeHtml(user.name);

  const flagged = activity.flatMap(({ chat, messages }) =>
    messages.filter((m) => m.flagged).map((message) => ({ title: chat.title, message })),
  );

  let html = `
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #3b82f6, #1d4ed8); color: white; padding: 20px; border-radius: 10px; text-align: center; margin-bottom: 20px; }
          .chat-summary { background: #f8fafc; border-left: 4px solid #3b82f6; padding: 15px; margin: 15px 0; border-radius: 5px; }
          .chat-title { font-weight: bold; color: #1e40af; margin-bottom: 10px; }
          .message { margin: 10px 0; padding: 8px; border-radius: 5px; }
          .user-message { background: #dbeafe; text-align: right; }
          .ai-message { background: #dcfce7; }
          .alert { background: #fef2f2; border-left: 4px solid #dc2626; padding: 15px; margin: 15px 0; border-radius: 5px; }
          .alert-title { font-weight: bold; color: #b91c1c; margin-bottom: 10px; }
          .footer { text-align: center; margin-top: 30px; padding: 20px; background: #f1f5f9; border-radius: 10px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>📚 StudyBuddy Daily Summary</h1>
          <p>Here's what ${name} studied with StudyBuddy since the last summary.</p>
        </div>
  `;

  if (flagged.length > 0) {
    html += `
      <div class="alert">
        <div class="alert-title">⚠️ Content alert - worth a conversation</div>
        <p>Our safety filter stopped these. You may want to check in with ${name}.</p>
    `;
    for (const { title, message } of flagged.slice(0, MAX_FLAGGED)) {
      const reason = message.flagReason
        ? `<br><small>Flagged for: ${escapeHtml(message.flagReason)}</small>`
        : "";
      html +=
        message.role === "assistant"
          ? `
        <div class="message ai-message">
          <strong>In "${escapeHtml(title)}":</strong> A StudyBuddy reply was blocked and replaced with a safe one.${reason}
        </div>`
          : `
        <div class="message user-message">
          <strong>In "${escapeHtml(title)}", ${name} wrote:</strong> ${excerpt(message.content, 300)}${reason}
        </div>`;
    }
    const more = flagged.length - MAX_FLAGGED;
    if (more > 0) html += `<p>And ${more} more flagged message${more === 1 ? "" : "s"}.</p>`;
    html += `</div>`;
  }

  for (const { chat, messages } of activity) {
    html += `
      <div class="chat-summary">
        <div class="chat-title">${escapeHtml(chat.title)}</div>
    `;
    for (const message of messages.slice(0, MAX_MESSAGES_PER_CHAT)) {
      const fromStudent = message.role === "user";
      html += `
        <div class="message ${fromStudent ? "user-message" : "ai-message"}">
          <strong>${fromStudent ? name : "StudyBuddy"}:</strong> ${excerpt(plainMessageText(message), 200)}
        </div>
      `;
    }
    const more = messages.length - MAX_MESSAGES_PER_CHAT;
    if (more > 0) html += `<p><small>And ${more} more message${more === 1 ? "" : "s"} in this chat.</small></p>`;
    html += `</div>`;
  }

  return `${html}
        <div class="footer">
          <p>🌟 Ask ${name} what they discovered - kids love showing off what they know.</p>
          <p><small>You're receiving this because this address is on file for ${name}'s StudyBuddy AI account.</small></p>
        </div>
      </body>
    </html>
  `;
}
