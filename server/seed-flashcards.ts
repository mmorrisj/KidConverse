/**
 * Seed the flashcard_decks and flashcards tables from data/flashcard-decks.json.
 *
 * The JSON is an array of { deck, cards } objects matching the flashcard
 * schemas. Existing rows with the same id are updated in place, so re-running
 * after editing the JSON is safe. Student progress rows are never touched.
 *
 * Usage (from the repo root, against the compose postgres on host port 5439):
 *   DATABASE_URL=postgresql://user:<POSTGRES_PASSWORD>@localhost:5439/studybuddy npx tsx server/seed-flashcards.ts
 */
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { db, pool } from "./db";
import {
  flashcardDecks,
  flashcards,
  type InsertFlashcardDeck,
  type InsertFlashcard,
} from "../shared/schema";

async function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const decks: Array<{ deck: InsertFlashcardDeck; cards: InsertFlashcard[] }> = JSON.parse(
    readFileSync(join(root, "data", "flashcard-decks.json"), "utf-8"),
  );

  const cardIds = new Set<string>();
  for (const { deck, cards } of decks) {
    if (!deck.id || !deck.title || !deck.subject || !deck.gradeBand) {
      console.error("Deck is missing required fields:", deck);
      process.exit(1);
    }
    for (const card of cards) {
      if (!card.id || card.deckId !== deck.id || !card.front || !card.back) {
        console.error("Card is missing required fields or has a wrong deckId:", card);
        process.exit(1);
      }
      if (cardIds.has(card.id)) {
        console.error(`Duplicate card id: ${card.id}`);
        process.exit(1);
      }
      cardIds.add(card.id);
    }
  }

  for (const { deck, cards } of decks) {
    await db
      .insert(flashcardDecks)
      .values(deck)
      .onConflictDoUpdate({
        target: flashcardDecks.id,
        set: {
          title: deck.title,
          subject: deck.subject,
          gradeBand: deck.gradeBand,
          description: deck.description,
          emoji: deck.emoji ?? "🗂️",
        },
      });
    for (const card of cards) {
      await db
        .insert(flashcards)
        .values(card)
        .onConflictDoUpdate({
          target: flashcards.id,
          set: {
            deckId: card.deckId,
            front: card.front,
            back: card.back,
            hint: card.hint ?? null,
            sortOrder: card.sortOrder ?? 0,
          },
        });
    }
    console.log(`Seeded deck "${deck.title}" with ${cards.length} cards`);
  }

  await pool.end();
}

main().catch((error) => {
  console.error("Seeding flashcards failed:", error);
  process.exit(1);
});
