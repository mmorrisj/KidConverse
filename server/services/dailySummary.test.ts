import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Chat, Message } from "@shared/schema";

const mail = vi.hoisted(() => ({ sent: [] as { html: string; to: string }[], fail: false }));
vi.mock("nodemailer", () => ({
  default: {
    createTransport: () => ({
      sendMail: async (message: { html: string; to: string }) => {
        if (mail.fail) throw new Error("smtp down");
        mail.sent.push(message);
      },
    }),
  },
}));

import { isMissingTable, storage } from "../storage";
import { GmailEmailService } from "./email";
import { buildSummaryHtml, MAX_MESSAGES_PER_CHAT, plainMessageText } from "./dailySummary";
import { nextRunAt } from "./scheduler";

const message = (over: Partial<Message>): Message => ({
  id: "m", chatId: "c", content: "hi", role: "user", imageUrl: null,
  flagged: false, flagReason: null, createdAt: new Date(), ...over,
});

describe("what the parent email covers", () => {
  let userId: string;
  let chat: Chat;
  const sendAt = (time: string) => {
    vi.setSystemTime(time);
    return new GmailEmailService().sendDailyChatSummary(userId);
  };
  const sayAt = (time: string, content: string, flagged = false) => {
    vi.setSystemTime(time);
    return storage.createMessage({ chatId: chat.id, role: "user", content, flagged });
  };

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubEnv("GMAIL_USER", "app@example.com");
    vi.stubEnv("GMAIL_PASSWORD", "x");
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    mail.sent.length = 0;
    mail.fail = false;
    vi.setSystemTime("2026-12-01T19:00:00Z");
    userId = (await storage.createUser({ name: "Kid", grade: "4", email: null, parentEmail: "p@example.com" })).id;
    chat = await storage.createChat({ title: "Fractions", userId });
    await sendAt("2026-12-01T20:00:00Z");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("reports a flagged message sent after the day's summary went out", async () => {
    await sayAt("2026-12-01T21:30:00Z", "worrying message", true);
    await sendAt("2026-12-02T20:00:00Z");
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].to).toBe("p@example.com");
    expect(mail.sent[0].html).toContain("Content alert");
    expect(mail.sent[0].html).toContain("worrying message");
  });

  it("reports new messages in a chat started on an earlier day, once", async () => {
    await sayAt("2026-12-05T18:00:00Z", "back to fractions");
    await sendAt("2026-12-05T20:00:00Z");
    await sendAt("2026-12-06T20:00:00Z");
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].html).toContain("back to fractions");
  });

  it("covers a failed or missed day in the next email", async () => {
    await sayAt("2026-12-02T10:00:00Z", "said on day two");
    mail.fail = true;
    expect(await sendAt("2026-12-02T20:00:00Z")).toBe(false);
    mail.fail = false;
    await sendAt("2026-12-04T20:00:00Z");
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].html).toContain("said on day two");
  });

  it("skips a run and loses nothing when the record cannot be read", async () => {
    await sayAt("2026-12-02T10:00:00Z", "said days ago", true);
    const read = vi.spyOn(storage, "getLastSummaryAt").mockRejectedValueOnce(new Error("connection lost"));
    expect(await sendAt("2026-12-05T20:00:00Z")).toBe(false);
    read.mockRestore();
    await sendAt("2026-12-06T20:00:00Z");
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].html).toContain("said days ago");
  });

  it("falls back to about the last day when there is no record", async () => {
    vi.spyOn(storage, "getLastSummaryAt").mockResolvedValue(undefined);
    await sayAt("2026-12-01T21:00:00Z", "yesterday evening");
    await sendAt("2026-12-02T20:00:00Z");
    expect(mail.sent[0].html).toContain("yesterday evening");
  });
});

describe("the email body", () => {
  it("shows typed HTML as text, in names, titles and messages", () => {
    const evil = '<a href="http://evil.example">click</a>';
    const html = buildSummaryHtml({ name: evil }, [
      { chat: { title: evil }, messages: [message({ content: evil }), message({ content: evil, flagged: true, flagReason: evil })] },
    ])!;
    expect(html).not.toContain("<a href");
    expect(html).toContain("&lt;a href=&quot;http://evil.example&quot;&gt;click&lt;/a&gt;");
  });

  it("turns tutor HTML into plain text but keeps comparisons", () => {
    expect(plainMessageText({ role: "assistant", content: "<p>Is <strong>3 < 5</strong>?</p><ol><li>Yes</li><li>No</li></ol>" }))
      .toBe("Is 3 < 5?\nYes\nNo");
    expect(plainMessageText({ role: "user", content: "<b>hi</b>" })).toBe("<b>hi</b>");
  });

  it("says when a chat has more messages than are shown", () => {
    const messages = Array.from({ length: MAX_MESSAGES_PER_CHAT + 3 }, () => message({}));
    expect(buildSummaryHtml({ name: "Kid" }, [{ chat: { title: "t" }, messages }])).toContain("And 3 more messages");
  });

  it("does not claim the child wrote a blocked tutor reply", () => {
    const html = buildSummaryHtml({ name: "Kid" }, [
      { chat: { title: "t" }, messages: [message({ role: "assistant", flagged: true, content: "safe text" })] },
    ])!;
    expect(html).toContain("A StudyBuddy reply was blocked");
    expect(html).not.toContain("Kid wrote");
  });

  it("is empty when nothing happened", () => {
    expect(buildSummaryHtml({ name: "Kid" }, [])).toBeNull();
  });
});

describe("nextRunAt", () => {
  it("is today before 8 PM and tomorrow from 8 PM on", () => {
    expect(nextRunAt(new Date(2026, 11, 1, 19, 59))).toEqual(new Date(2026, 11, 1, 20));
    expect(nextRunAt(new Date(2026, 11, 1, 20, 0))).toEqual(new Date(2026, 11, 2, 20));
  });
  it("stays at 8 PM across a daylight saving change", () => {
    expect(nextRunAt(new Date(2026, 2, 7, 20, 0)).getHours()).toBe(20);
  });
});

describe("isMissingTable", () => {
  it("is true only for Postgres's undefined-table error", () => {
    expect(isMissingTable({ code: "42P01" })).toBe(true);
    expect(isMissingTable({ cause: { code: "42P01" } })).toBe(true);
    expect(isMissingTable({ code: "ECONNREFUSED" })).toBe(false);
    expect(isMissingTable(undefined)).toBe(false);
  });
});
