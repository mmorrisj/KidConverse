import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, json, real, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  parentEmail: text("parent_email"), // daily summaries and safety alerts go here when set
  age: integer("age").notNull(),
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

// Grade 8 students are 13 or 14.
export const MAX_STUDENT_AGE = 14;

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
}).extend({
  age: z.number().min(5).max(MAX_STUDENT_AGE),
  grade: z.enum(["K", "1", "2", "3", "4", "5", "6", "7", "8"]),
  parentEmail: z.string().email().optional().or(z.literal("")).transform(v => v || null).nullable(),
});

// What a profile edit may change. Email stays fixed: it identifies the account.
export const updateUserSchema = insertUserSchema.pick({
  name: true,
  parentEmail: true,
  age: true,
  grade: true,
}).extend({
  name: z.string().trim().min(1, "Name is required").max(50),
});

export const insertChatSchema = createInsertSchema(chats).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type UpdateUser = z.infer<typeof updateUserSchema>;
export type User = typeof users.$inferSelect;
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
