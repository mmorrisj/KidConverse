import { describe, expect, it } from "vitest";
import { messagesForTutor } from "./history";

describe("messagesForTutor", () => {
  it("leaves out flagged student messages and keeps the rest in order", () => {
    const messages = [
      { id: 1, role: "user", flagged: false },
      { id: 2, role: "user", flagged: true },
      { id: 3, role: "assistant", flagged: true },
      { id: 4, role: "user", flagged: false },
    ];
    expect(messagesForTutor(messages).map((m) => m.id)).toEqual([1, 3, 4]);
  });
});
