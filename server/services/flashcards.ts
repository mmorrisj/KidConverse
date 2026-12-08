/**
 * Flashcard study service - Leitner-box spaced repetition.
 *
 * Each user/card pair has a box 1-5. A correct answer moves the card up a
 * box, a miss sends it back to box 1. Higher boxes come due less often, so
 * study sessions naturally focus on the cards a student misses.
 *
 * All persistence goes through the IStorage abstraction so the in-memory
 * mode (no DATABASE_URL) works the same as Postgres.
 */
import { storage } from "../storage";
import type { Flashcard } from "@shared/schema";

// Days until a card in this box comes due again (index = box number).
const BOX_INTERVAL_DAYS = [0, 0, 1, 3, 7, 14];
export const MASTERED_BOX = 5;

export interface DeckStats {
  id: string;
  title: string;
  subject: string;
  gradeBand: string;
  description: string;
  emoji: string;
  totalCards: number;
  newCards: number;
  dueCards: number;
  masteredCards: number;
}

export async function listDecksWithStats(userId: string): Promise<DeckStats[]> {
  const decks = await storage.getFlashcardDecks();
  const allCards = await storage.getFlashcards();
  const progress = await storage.getFlashcardProgressByUser(userId);
  const progressByCard = new Map(progress.map((p) => [p.cardId, p]));
  const now = Date.now();

  return decks.map((deck) => {
    let totalCards = 0;
    let newCards = 0;
    let dueCards = 0;
    let masteredCards = 0;
    for (const card of allCards) {
      if (card.deckId !== deck.id) continue;
      totalCards++;
      const p = progressByCard.get(card.id);
      if (!p) {
        newCards++;
      } else {
        if (p.box >= MASTERED_BOX) masteredCards++;
        if (p.dueAt.getTime() <= now) dueCards++;
      }
    }
    return {
      id: deck.id,
      title: deck.title,
      subject: deck.subject,
      gradeBand: deck.gradeBand,
      description: deck.description,
      emoji: deck.emoji,
      totalCards,
      newCards,
      dueCards,
      masteredCards,
    };
  });
}

export interface SessionCard extends Flashcard {
  box: number; // 0 = never seen
}

/**
 * Cards for one study session: everything due for review first (oldest due
 * first), then unseen cards in deck order, capped at `limit`.
 */
export async function getSessionCards(
  deckId: string,
  userId: string,
  limit: number,
): Promise<SessionCard[]> {
  const deckCards = await storage.getFlashcards(deckId);
  const progress = await storage.getFlashcardProgressByUser(userId);
  const seen = new Map(progress.map((p) => [p.cardId, p]));
  const now = Date.now();

  const due = deckCards
    .filter((c) => {
      const p = seen.get(c.id);
      return p !== undefined && p.dueAt.getTime() <= now;
    })
    .sort((a, b) => seen.get(a.id)!.dueAt.getTime() - seen.get(b.id)!.dueAt.getTime())
    .map((c) => ({ ...c, box: seen.get(c.id)!.box }));
  const fresh = deckCards.filter((c) => !seen.has(c.id)).map((c) => ({ ...c, box: 0 }));

  return [...due, ...fresh].slice(0, limit);
}

export async function recordReview(
  userId: string,
  cardId: string,
  correct: boolean,
): Promise<{ box: number; mastered: boolean } | null> {
  const card = await storage.getFlashcard(cardId);
  if (!card) return null;

  const existing = await storage.getFlashcardProgress(userId, cardId);
  const previousBox = existing?.box ?? 0;
  const box = correct ? Math.min(MASTERED_BOX, previousBox + 1) : 1;
  const dueAt = new Date(Date.now() + BOX_INTERVAL_DAYS[box] * 24 * 60 * 60 * 1000);

  await storage.upsertFlashcardProgress({
    userId,
    cardId,
    box,
    dueAt,
    lastResult: correct,
    reviewCount: (existing?.reviewCount ?? 0) + 1,
  });

  return { box, mastered: box >= MASTERED_BOX };
}
