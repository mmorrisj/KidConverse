import type { Message } from "@shared/schema";

/**
 * The messages the tutor may see. A student message that moderation flagged
 * is kept for parents and never sent to the AI, now or as history. (A flagged
 * tutor message holds the safe replacement text, so it can stay.)
 */
export function messagesForTutor<T extends Pick<Message, "role" | "flagged">>(messages: T[]): T[] {
  return messages.filter((m) => !(m.flagged && m.role === "user"));
}
