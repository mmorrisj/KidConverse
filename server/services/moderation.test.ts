import { beforeAll, describe, expect, it } from "vitest";

// moderation.ts constructs its client at import time, which requires a key.
let moderationInput: (typeof import("./moderation"))["moderationInput"];

beforeAll(async () => {
  process.env.OPENAI_API_KEY ??= "test-key";
  ({ moderationInput } = await import("./moderation"));
});

describe("moderationInput", () => {
  const photo = "data:image/jpeg;base64,AAAA";

  it("sends the student's words and the photo to be checked together", () => {
    expect(moderationInput("Is this right?", photo)).toEqual([
      { type: "text", text: "Is this right?" },
      { type: "image_url", image_url: { url: photo } },
    ]);
  });

  it("checks a photo sent with no words", () => {
    expect(moderationInput("   ", photo)).toEqual([{ type: "image_url", image_url: { url: photo } }]);
  });
});
