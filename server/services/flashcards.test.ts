import { describe, expect, it, vi } from "vitest";
import { storage } from "../storage";
import {
  getSessionCards,
  listDecksWithStats,
  recordReview,
  MASTERED_BOX,
} from "./flashcards";

const DAY_MS = 24 * 60 * 60 * 1000;

let deckCount = 0;
async function makeDeck(cardCount: number) {
  const deckId = `test-deck-${++deckCount}`;
  await storage.createFlashcardDeck({
    id: deckId,
    title: `Test Deck ${deckCount}`,
    subject: "testing",
    gradeBand: "3-8",
    description: "A deck made by the test suite.",
    emoji: "🧪",
  });
  const cards = [];
  for (let i = 0; i < cardCount; i++) {
    cards.push(
      await storage.createFlashcard({
        id: `${deckId}:card-${i}`,
        deckId,
        front: `Question ${i}`,
        back: `Answer ${i}`,
        hint: null,
        sortOrder: i,
      }),
    );
  }
  return { deckId, cards };
}

describe("recordReview", () => {
  it("moves a card up one box on a correct answer and schedules it later", async () => {
    const { cards } = await makeDeck(1);
    const userId = "user-up";

    const first = await recordReview(userId, cards[0].id, true);
    expect(first).toEqual({ box: 1, mastered: false });

    const second = await recordReview(userId, cards[0].id, true);
    expect(second).toEqual({ box: 2, mastered: false });

    const progress = await storage.getFlashcardProgress(userId, cards[0].id);
    expect(progress!.reviewCount).toBe(2);
    expect(progress!.dueAt.getTime()).toBeGreaterThan(Date.now() + 0.9 * DAY_MS);
  });

  it("sends a missed card back to box 1 and makes it due now", async () => {
    const { cards } = await makeDeck(1);
    const userId = "user-miss";

    for (let i = 0; i < 3; i++) await recordReview(userId, cards[0].id, true);
    const missed = await recordReview(userId, cards[0].id, false);
    expect(missed).toEqual({ box: 1, mastered: false });

    const progress = await storage.getFlashcardProgress(userId, cards[0].id);
    expect(progress!.lastResult).toBe(false);
    expect(progress!.dueAt.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it("caps the box at mastered and reports it", async () => {
    const { cards } = await makeDeck(1);
    const userId = "user-master";

    let result;
    for (let i = 0; i < MASTERED_BOX + 2; i++) {
      result = await recordReview(userId, cards[0].id, true);
    }
    expect(result).toEqual({ box: MASTERED_BOX, mastered: true });
  });

  it("returns null for an unknown card", async () => {
    expect(await recordReview("user-x", "no-such-card", true)).toBeNull();
  });
});

describe("getSessionCards", () => {
  it("puts due reviews before new cards and respects the limit", async () => {
    const { deckId, cards } = await makeDeck(5);
    const userId = "user-session";

    // Card 3 was missed earlier, so it is due now; cards 0-2 and 4 are new.
    await recordReview(userId, cards[3].id, false);

    const session = await getSessionCards(deckId, userId, 3);
    expect(session.map((c) => c.id)).toEqual([cards[3].id, cards[0].id, cards[1].id]);
    expect(session[0].box).toBe(1);
    expect(session[1].box).toBe(0);
  });

  it("leaves out cards that are not due yet", async () => {
    const { deckId, cards } = await makeDeck(2);
    const userId = "user-notdue";

    // Two correct answers push card 0 to box 2, due tomorrow.
    await recordReview(userId, cards[0].id, true);
    await recordReview(userId, cards[0].id, true);

    const session = await getSessionCards(deckId, userId, 10);
    expect(session.map((c) => c.id)).toEqual([cards[1].id]);
  });
});

describe("listDecksWithStats", () => {
  it("counts new, due and mastered cards per user", async () => {
    const { deckId, cards } = await makeDeck(4);
    const userId = "user-stats";

    for (let i = 0; i < MASTERED_BOX; i++) await recordReview(userId, cards[0].id, true); // mastered
    await recordReview(userId, cards[1].id, false); // due now

    const stats = (await listDecksWithStats(userId)).find((d) => d.id === deckId);
    expect(stats).toMatchObject({
      totalCards: 4,
      newCards: 2,
      dueCards: 1,
      masteredCards: 1,
    });

    // A different user still sees an untouched deck.
    const fresh = (await listDecksWithStats("someone-else")).find((d) => d.id === deckId);
    expect(fresh).toMatchObject({ totalCards: 4, newCards: 4, dueCards: 0, masteredCards: 0 });
  });
});

describe("built-in decks", () => {
  it("loads the seed file into memory storage", async () => {
    await vi.waitFor(async () => {
      const decks = await storage.getFlashcardDecks();
      expect(decks.map((d) => d.id)).toEqual(
        expect.arrayContaining(["us-states-capitals", "multiplication-facts"]),
      );
    });
    expect(await storage.getFlashcards("us-states-capitals")).toHaveLength(50);
  });
});
