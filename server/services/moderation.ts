import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface ModerationResult {
  flagged: boolean;
  categories: string[];
}

/**
 * Content safety check via OpenAI's Moderation API (free to call).
 * Used on both student input and AI output. A moderation outage fails open
 * so the tutor stays available - the system prompt remains the second layer.
 */
export function moderateText(text: string): Promise<ModerationResult> {
  return moderate(text.slice(0, 10000));
}

/** The same check for a student's message that comes with a photo: both are looked at. */
export function moderateTextAndPhoto(text: string, photoDataUrl: string): Promise<ModerationResult> {
  return moderate(moderationInput(text, photoDataUrl));
}

export function moderationInput(text: string, photoDataUrl: string): OpenAI.ModerationMultiModalInput[] {
  const photo = { type: "image_url" as const, image_url: { url: photoDataUrl } };
  const words = text.trim().slice(0, 10000);
  return words ? [{ type: "text" as const, text: words }, photo] : [photo];
}

async function moderate(input: string | OpenAI.ModerationMultiModalInput[]): Promise<ModerationResult> {
  try {
    const result = await openai.moderations.create(
      {
        model: "omni-moderation-latest",
        input,
      },
      // Replies wait for this check, so a stalled call must not hang the chat.
      { timeout: 10_000, maxRetries: 1 },
    );

    const entry = result.results[0];
    if (!entry?.flagged) {
      return { flagged: false, categories: [] };
    }

    const categories = Object.entries(entry.categories)
      .filter(([, value]) => value === true)
      .map(([name]) => name);

    return { flagged: true, categories };
  } catch (error) {
    console.error("Moderation API error (failing open):", error);
    return { flagged: false, categories: [] };
  }
}

export const KID_FRIENDLY_REDIRECT =
  "That's not something I can help with - I'm here for schoolwork and learning! " +
  "If something is bothering you, please talk to a parent, teacher, or another trusted adult. " +
  "Now, what subject should we work on together?";
