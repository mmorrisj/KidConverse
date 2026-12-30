import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, json, real, boolean, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").unique(), // optional; kids don't need their own address
  parentEmail: text("parent_email"), // daily summaries and safety alerts go here when set
  grade: text("grade").notNull(),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

export const chats = pgTable("chats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  userId: varchar("user_id").notNull(),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});

export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  chatId: varchar("chat_id").notNull(),
  content: text("content").notNull(),
  role: text("role").notNull(), // 'user' or 'assistant'
  imageUrl: text("image_url"), // Optional image URL for messages with photos
  flagged: boolean("flagged").notNull().default(false), // failed content moderation; surfaced to parents
  flagReason: text("flag_reason"), // moderation categories, comma-separated
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

// When each student's parent summary last went out, so the next one covers
// everything since. A separate table (not a users column) so the app keeps
// working if db:push has not been run yet.
export const parentSummaries = pgTable("parent_summaries", {
  userId: varchar("user_id").primaryKey(),
  lastSentAt: timestamp("last_sent_at").notNull(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
}).extend({
  name: z.string().trim().min(1, "Name is required").max(50, "Use 50 letters or fewer for the name"),
  grade: z.enum(["K", "1", "2", "3", "4", "5", "6", "7", "8"]),
  email: z.string().email().optional().or(z.literal("")).transform(v => v || null).nullable(),
  parentEmail: z.string().email().optional().or(z.literal("")).transform(v => v || null).nullable(),
});

// What a profile edit may change. Email stays fixed: it identifies the account.
export const updateUserSchema = insertUserSchema.pick({
  name: true,
  parentEmail: true,
  grade: true,
});

export const insertChatSchema = createInsertSchema(chats).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  title: z.string().trim().min(1, "Give the chat a name.").max(200),
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type UpdateUser = z.infer<typeof updateUserSchema>;
export type User = typeof users.$inferSelect;
/** A chat's new name, as typed by a grown-up. */
export const renameChatSchema = z.object({
  title: z.string().trim().min(1, "Give the chat a name.").max(80, "Use 80 letters or fewer."),
});

export type InsertChat = z.infer<typeof insertChatSchema>;
export type Chat = typeof chats.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;

// SOL Assessment Tables
export const solStandards = pgTable("sol_standards", {
  id: text("id").primaryKey(),
  subject: text("subject").notNull(),
  grade: text("grade").notNull(),
  strand: text("strand").notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const assessmentItems = pgTable("assessment_items", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  solId: text("sol_id").notNull().references(() => solStandards.id),
  itemType: text("item_type").notNull(), // MCQ, FIB, CR
  difficulty: text("difficulty").notNull(), // easy, medium, hard
  dok: integer("dok").notNull(), // Depth of Knowledge 1-4
  stem: text("stem").notNull(),
  payload: json("payload").notNull(), // Full item JSON (choices for MCQ, answer_key for FIB, rubric for CR)
  createdAt: timestamp("created_at").defaultNow(),
});

export const assessmentAttempts = pgTable("assessment_attempts", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().references(() => users.id),
  itemId: text("item_id").notNull().references(() => assessmentItems.id),
  solId: text("sol_id").notNull(),
  userResponse: json("user_response").notNull(),
  isCorrect: boolean("is_correct").notNull(),
  score: real("score").notNull(),
  maxScore: real("max_score").notNull(),
  feedback: text("feedback"),
  durationSeconds: real("duration_seconds"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSolStandardSchema = createInsertSchema(solStandards).omit({
  createdAt: true,
});
export const insertAssessmentItemSchema = createInsertSchema(assessmentItems).omit({
  id: true,
  createdAt: true,
});
export const insertAssessmentAttemptSchema = createInsertSchema(assessmentAttempts).omit({
  id: true,
  createdAt: true,
});

export type SolStandard = typeof solStandards.$inferSelect;
export type AssessmentItem = typeof assessmentItems.$inferSelect;
export type AssessmentAttempt = typeof assessmentAttempts.$inferSelect;
export type InsertSolStandard = z.infer<typeof insertSolStandardSchema>;
export type InsertAssessmentItem = z.infer<typeof insertAssessmentItemSchema>;
export type InsertAssessmentAttempt = z.infer<typeof insertAssessmentAttemptSchema>;

// Flashcard Tables (memorization practice, e.g. states & capitals)
export const flashcardDecks = pgTable("flashcard_decks", {
  id: text("id").primaryKey(), // slug, e.g. "us-states-capitals"
  title: text("title").notNull(),
  subject: text("subject").notNull(), // e.g. "geography"
  gradeBand: text("grade_band").notNull(), // e.g. "3-7"
  description: text("description").notNull(),
  emoji: text("emoji").notNull().default("🗂️"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const flashcards = pgTable("flashcards", {
  id: text("id").primaryKey(), // "<deckId>:<slug>"
  deckId: text("deck_id").notNull().references(() => flashcardDecks.id),
  front: text("front").notNull(),
  back: text("back").notNull(),
  hint: text("hint"),
  sortOrder: integer("sort_order").notNull().default(0),
});

// Leitner-box spaced repetition state, one row per user per card once seen.
export const flashcardProgress = pgTable(
  "flashcard_progress",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: text("user_id").notNull().references(() => users.id),
    cardId: text("card_id").notNull().references(() => flashcards.id),
    box: integer("box").notNull().default(1), // 1 (learning) .. 5 (mastered)
    dueAt: timestamp("due_at").notNull().defaultNow(),
    lastResult: boolean("last_result"),
    reviewCount: integer("review_count").notNull().default(0),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => [unique().on(table.userId, table.cardId)],
);

export const insertFlashcardDeckSchema = createInsertSchema(flashcardDecks).omit({
  createdAt: true,
});
export const insertFlashcardSchema = createInsertSchema(flashcards);
export const insertFlashcardProgressSchema = createInsertSchema(flashcardProgress).omit({
  id: true,
  updatedAt: true,
});

export type FlashcardDeck = typeof flashcardDecks.$inferSelect;
export type Flashcard = typeof flashcards.$inferSelect;
export type FlashcardProgress = typeof flashcardProgress.$inferSelect;
export type InsertFlashcardDeck = z.infer<typeof insertFlashcardDeckSchema>;
export type InsertFlashcard = z.infer<typeof insertFlashcardSchema>;
export type InsertFlashcardProgress = z.infer<typeof insertFlashcardProgressSchema>;
