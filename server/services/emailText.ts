import { replaceVisualsWithText } from "@shared/visuals";

// Text of a chat message as quoted in the parent email. Only the tutor writes
// picture blocks, so only tutor messages are rewritten; whatever the child
// typed reaches the parent exactly as typed.
export function messageTextForEmail(message: { role: string; content: string }): string {
  return message.role === "assistant" ? replaceVisualsWithText(message.content) : message.content;
}
