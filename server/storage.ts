import { type User, type InsertUser, type UpdateUser, type Chat, type InsertChat, type Message, type InsertMessage, type SolStandard, type AssessmentItem, type AssessmentAttempt, type InsertSolStandard, type InsertAssessmentItem, type InsertAssessmentAttempt, type FlashcardDeck, type InsertFlashcardDeck, type Flashcard, type InsertFlashcard, type FlashcardProgress, type InsertFlashcardProgress } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  updateUser(id: string, changes: UpdateUser): Promise<User | undefined>;
  getLastSummaryAt(userId: string): Promise<Date | undefined>;
  setLastSummaryAt(userId: string, at: Date): Promise<void>;
  
  createChat(chat: InsertChat): Promise<Chat>;
  getChats(userId?: string): Promise<Chat[]>;
  getChatsByUserId(userId: string): Promise<Chat[]>;
  getChat(id: string): Promise<Chat | undefined>;
  updateChat(id: string, updates: Partial<Chat>): Promise<Chat | undefined>;
  deleteChat(id: string): Promise<boolean>;
  
  createMessage(message: InsertMessage): Promise<Message>;
  getMessages(chatId: string): Promise<Message[]>;
  getMessagesByChatId(chatId: string): Promise<Message[]>;
  deleteMessages(chatId: string): Promise<boolean>;
  
  // SOL Standards methods
  getSolStandards(subject?: string, grade?: string): Promise<SolStandard[]>;
  createSolStandard(standard: InsertSolStandard): Promise<SolStandard>;
  getSolStandardById(id: string): Promise<SolStandard | undefined>;
  
  // Assessment Items methods
  createAssessmentItem(item: InsertAssessmentItem): Promise<AssessmentItem>;
  getAssessmentItem(id: string): Promise<AssessmentItem | undefined>;
  getAssessmentItemsBySol(solId: string): Promise<AssessmentItem[]>;
  
  // Assessment Attempts methods
  createAssessmentAttempt(attempt: InsertAssessmentAttempt): Promise<AssessmentAttempt>;
  getAssessmentAttemptsByUser(userId: string): Promise<AssessmentAttempt[]>;
  getMasteryByUser(userId: string): Promise<Record<string, { ewma: number; count: number; lastAttempt: string }>>;

  // Flashcards methods
  getFlashcardDecks(): Promise<FlashcardDeck[]>;
  createFlashcardDeck(deck: InsertFlashcardDeck): Promise<FlashcardDeck>;
  getFlashcards(deckId?: string): Promise<Flashcard[]>;
  getFlashcard(id: string): Promise<Flashcard | undefined>;
  createFlashcard(card: InsertFlashcard): Promise<Flashcard>;
  getFlashcardProgress(userId: string, cardId: string): Promise<FlashcardProgress | undefined>;
  getFlashcardProgressByUser(userId: string): Promise<FlashcardProgress[]>;
  upsertFlashcardProgress(progress: InsertFlashcardProgress): Promise<FlashcardProgress>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private chats: Map<string, Chat>;
  private messages: Map<string, Message>;
  private solStandards: Map<string, SolStandard>;
  private assessmentItems: Map<string, AssessmentItem>;
  private assessmentAttempts: Map<string, AssessmentAttempt>;
  private flashcardDecks: Map<string, FlashcardDeck>;
  private flashcards: Map<string, Flashcard>;
  private lastSummaryAt = new Map<string, Date>();
  private flashcardProgress: Map<string, FlashcardProgress>; // key: `${userId}:${cardId}`

  constructor() {
    this.users = new Map();
    this.chats = new Map();
    this.messages = new Map();
    this.solStandards = new Map();
    this.assessmentItems = new Map();
    this.assessmentAttempts = new Map();
    this.flashcardDecks = new Map();
    this.flashcards = new Map();
    this.flashcardProgress = new Map();
    this.initializeSolStandards();
    this.initializeFlashcards();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.email === email,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const now = new Date();
    const user: User = {
      ...insertUser,
      id,
      createdAt: now,
      parentEmail: insertUser.parentEmail ?? null,
    };
    this.users.set(id, user);
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async updateUser(id: string, changes: UpdateUser): Promise<User | undefined> {
    const existing = this.users.get(id);
    if (!existing) return undefined;
    const updated: User = { ...existing, ...changes, parentEmail: changes.parentEmail ?? null };
    this.users.set(id, updated);
    return updated;
  }

  async getLastSummaryAt(userId: string): Promise<Date | undefined> {
    return this.lastSummaryAt.get(userId);
  }

  async setLastSummaryAt(userId: string, at: Date): Promise<void> {
    this.lastSummaryAt.set(userId, at);
  }

  async createChat(insertChat: InsertChat): Promise<Chat> {
    const id = randomUUID();
    const now = new Date();
    const chat: Chat = { 
      ...insertChat, 
      id, 
      createdAt: now,
      updatedAt: now,
      userId: insertChat.userId || ""
    };
    this.chats.set(id, chat);
    return chat;
  }

  async getChats(userId?: string): Promise<Chat[]> {
    return Array.from(this.chats.values())
      .filter(chat => !userId || chat.userId === userId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  async getChatsByUserId(userId: string): Promise<Chat[]> {
    return Array.from(this.chats.values())
      .filter(chat => chat.userId === userId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  async getChat(id: string): Promise<Chat | undefined> {
    return this.chats.get(id);
  }

  async updateChat(id: string, updates: Partial<Chat>): Promise<Chat | undefined> {
    const chat = this.chats.get(id);
    if (!chat) return undefined;
    
    const updatedChat = { 
      ...chat, 
      ...updates, 
      updatedAt: new Date() 
    };
    this.chats.set(id, updatedChat);
    return updatedChat;
  }

  async deleteChat(id: string): Promise<boolean> {
    const deleted = this.chats.delete(id);
    if (deleted) {
      // Also delete all messages for this chat
      await this.deleteMessages(id);
    }
    return deleted;
  }

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const id = randomUUID();
    const message: Message = {
      ...insertMessage,
      id,
      createdAt: new Date(),
      imageUrl: insertMessage.imageUrl || null,
      flagged: insertMessage.flagged ?? false,
      flagReason: insertMessage.flagReason ?? null
    };
    this.messages.set(id, message);
    return message;
  }

  async getMessages(chatId: string): Promise<Message[]> {
    return Array.from(this.messages.values())
      .filter(message => message.chatId === chatId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async getMessagesByChatId(chatId: string): Promise<Message[]> {
    return this.getMessages(chatId);
  }

  async deleteMessages(chatId: string): Promise<boolean> {
    const messagesToDelete = Array.from(this.messages.values())
      .filter(message => message.chatId === chatId);
    
    messagesToDelete.forEach(message => {
      this.messages.delete(message.id);
    });
    
    return true;
  }

  // Load the current SOL standards (the same file the database seed uses).
  private async initializeSolStandards(): Promise<void> {
    try {
      const fs = await import('fs/promises');
      const path = await import('path');
      const solFile = path.join(process.cwd(), 'SOL', 'standards-2026.json');
      const standards: InsertSolStandard[] = JSON.parse(await fs.readFile(solFile, 'utf-8'));

      for (const standard of standards) {
        this.solStandards.set(standard.id, { ...standard, createdAt: new Date() });
      }
    } catch (error) {
      console.warn('Failed to load SOL standards:', error);
    }
  }

  // Load the built-in flashcard decks (the same file the database seed uses).
  private async initializeFlashcards(): Promise<void> {
    try {
      const fs = await import('fs/promises');
      const path = await import('path');
      const file = path.join(process.cwd(), 'data', 'flashcard-decks.json');
      const decks: Array<{ deck: InsertFlashcardDeck; cards: InsertFlashcard[] }> =
        JSON.parse(await fs.readFile(file, 'utf-8'));

      for (const { deck, cards } of decks) {
        await this.createFlashcardDeck(deck);
        for (const card of cards) {
          await this.createFlashcard(card);
        }
      }
    } catch (error) {
      console.warn('Failed to load flashcard decks:', error);
    }
  }

  // Flashcards methods
  async getFlashcardDecks(): Promise<FlashcardDeck[]> {
    return Array.from(this.flashcardDecks.values()).sort((a, b) => a.title.localeCompare(b.title));
  }

  async createFlashcardDeck(deck: InsertFlashcardDeck): Promise<FlashcardDeck> {
    const newDeck: FlashcardDeck = {
      ...deck,
      emoji: deck.emoji ?? "🗂️",
      createdAt: new Date(),
    };
    this.flashcardDecks.set(newDeck.id, newDeck);
    return newDeck;
  }

  async getFlashcards(deckId?: string): Promise<Flashcard[]> {
    let cards = Array.from(this.flashcards.values());
    if (deckId) cards = cards.filter((c) => c.deckId === deckId);
    return cards.sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async getFlashcard(id: string): Promise<Flashcard | undefined> {
    return this.flashcards.get(id);
  }

  async createFlashcard(card: InsertFlashcard): Promise<Flashcard> {
    const newCard: Flashcard = {
      ...card,
      hint: card.hint ?? null,
      sortOrder: card.sortOrder ?? 0,
    };
    this.flashcards.set(newCard.id, newCard);
    return newCard;
  }

  async getFlashcardProgress(userId: string, cardId: string): Promise<FlashcardProgress | undefined> {
    return this.flashcardProgress.get(`${userId}:${cardId}`);
  }

  async getFlashcardProgressByUser(userId: string): Promise<FlashcardProgress[]> {
    return Array.from(this.flashcardProgress.values()).filter((p) => p.userId === userId);
  }

  async upsertFlashcardProgress(progress: InsertFlashcardProgress): Promise<FlashcardProgress> {
    const key = `${progress.userId}:${progress.cardId}`;
    const existing = this.flashcardProgress.get(key);
    const row: FlashcardProgress = {
      id: existing?.id ?? randomUUID(),
      userId: progress.userId,
      cardId: progress.cardId,
      box: progress.box ?? 1,
      dueAt: progress.dueAt ?? new Date(),
      lastResult: progress.lastResult ?? null,
      reviewCount: progress.reviewCount ?? 0,
      updatedAt: new Date(),
    };
    this.flashcardProgress.set(key, row);
    return row;
  }

  // SOL Standards methods
  async getSolStandards(subject?: string, grade?: string): Promise<SolStandard[]> {
    let standards = Array.from(this.solStandards.values());
    
    if (subject) {
      standards = standards.filter(s => s.subject.toLowerCase() === subject.toLowerCase());
    }
    
    if (grade) {
      standards = standards.filter(s => s.grade === grade);
    }
    
    return standards;
  }

  async createSolStandard(standard: InsertSolStandard): Promise<SolStandard> {
    const newStandard: SolStandard = {
      ...standard,
      createdAt: new Date(),
    };

    this.solStandards.set(newStandard.id, newStandard);
    return newStandard;
  }

  async getSolStandardById(id: string): Promise<SolStandard | undefined> {
    return this.solStandards.get(id);
  }

  // Assessment Items methods
  async createAssessmentItem(item: InsertAssessmentItem): Promise<AssessmentItem> {
    const newItem: AssessmentItem = {
      ...item,
      id: randomUUID(),
      createdAt: new Date(),
    };

    this.assessmentItems.set(newItem.id, newItem);
    return newItem;
  }

  async getAssessmentItem(id: string): Promise<AssessmentItem | undefined> {
    return this.assessmentItems.get(id);
  }

  async getAssessmentItemsBySol(solId: string): Promise<AssessmentItem[]> {
    return Array.from(this.assessmentItems.values()).filter((item) => item.solId === solId);
  }

  // Assessment Attempts methods
  async createAssessmentAttempt(attempt: InsertAssessmentAttempt): Promise<AssessmentAttempt> {
    const newAttempt: AssessmentAttempt = {
      ...attempt,
      id: randomUUID(),
      createdAt: new Date(),
      feedback: attempt.feedback ?? null,
      durationSeconds: attempt.durationSeconds ?? null,
    };

    this.assessmentAttempts.set(newAttempt.id, newAttempt);
    return newAttempt;
  }

  async getAssessmentAttemptsByUser(userId: string): Promise<AssessmentAttempt[]> {
    return Array.from(this.assessmentAttempts.values())
      .filter(attempt => attempt.userId === userId);
  }

  async getMasteryByUser(userId: string): Promise<Record<string, { ewma: number; count: number; lastAttempt: string }>> {
    const attempts = await this.getAssessmentAttemptsByUser(userId);
    const masteryData: Record<string, { ewma: number; count: number; lastAttempt: string }> = {};

    // EWMA must consume attempts oldest-first so recent attempts carry the
    // most weight.
    const ordered = [...attempts].sort((a, b) =>
      new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()
    );

    ordered.forEach(attempt => {
      const key = attempt.solId;
      const attemptTime = attempt.createdAt ? attempt.createdAt.toISOString() : new Date(0).toISOString();
      if (!masteryData[key]) {
        masteryData[key] = { ewma: 0, count: 0, lastAttempt: attemptTime };
      }

      const alpha = 0.3; // EWMA decay factor
      const score = attempt.isCorrect ? 1 : 0;

      if (masteryData[key].count === 0) {
        masteryData[key].ewma = score;
      } else {
        masteryData[key].ewma = alpha * score + (1 - alpha) * masteryData[key].ewma;
      }

      masteryData[key].count++;
      masteryData[key].lastAttempt = attemptTime;
    });

    return masteryData;
  }
}

/** Postgres "undefined_table", whether or not drizzle has wrapped the error. */
export function isMissingTable(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } } | undefined;
  return e?.code === "42P01" || e?.cause?.code === "42P01";
}

// Database storage implementation  
export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { users } = await import("@shared/schema");
    
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { users } = await import("@shared/schema");
    
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getAllUsers(): Promise<User[]> {
    const { db } = await import("./db");
    const { users } = await import("@shared/schema");
    
    return await db.select().from(users);
  }

  async updateUser(id: string, changes: UpdateUser): Promise<User | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { users } = await import("@shared/schema");

    const [user] = await db
      .update(users)
      .set({ ...changes, parentEmail: changes.parentEmail ?? null })
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  async createUser(userData: InsertUser): Promise<User> {
    const { db } = await import("./db");
    const { users } = await import("@shared/schema");
    
    const [user] = await db.insert(users).values(userData).returning();
    return user;
  }

  // A missing table (db:push not run yet) must not stop the parent email: it
  // then covers about the last day. Any other failure is thrown, so that run is
  // skipped and the next one still covers everything since the last email.
  async getLastSummaryAt(userId: string): Promise<Date | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { parentSummaries } = await import("@shared/schema");
    try {
      const [row] = await db.select().from(parentSummaries).where(eq(parentSummaries.userId, userId));
      return row?.lastSentAt;
    } catch (error) {
      if (!isMissingTable(error)) throw error;
      console.error("The parent_summaries table does not exist yet. Run db:push.");
      return undefined;
    }
  }

  async setLastSummaryAt(userId: string, at: Date): Promise<void> {
    const { db } = await import("./db");
    const { parentSummaries } = await import("@shared/schema");
    try {
      await db
        .insert(parentSummaries)
        .values({ userId, lastSentAt: at })
        .onConflictDoUpdate({ target: parentSummaries.userId, set: { lastSentAt: at } });
    } catch (error) {
      // The email has already gone out. Without the record the next one repeats
      // some messages, which is better than missing any.
      if (!isMissingTable(error)) console.error("Could not update parent_summaries:", error);
    }
  }

  async createChat(chatData: InsertChat): Promise<Chat> {
    const { db } = await import("./db");
    const { chats } = await import("@shared/schema");
    
    const [chat] = await db.insert(chats).values(chatData).returning();
    return chat;
  }

  async getChats(userId?: string): Promise<Chat[]> {
    const { db } = await import("./db");
    const { eq, desc } = await import("drizzle-orm");
    const { chats } = await import("@shared/schema");
    
    if (userId) {
      return await db.select().from(chats).where(eq(chats.userId, userId)).orderBy(desc(chats.updatedAt));
    }
    return await db.select().from(chats).orderBy(desc(chats.updatedAt));
  }

  async getChatsByUserId(userId: string): Promise<Chat[]> {
    const { db } = await import("./db");
    const { eq, desc } = await import("drizzle-orm");
    const { chats } = await import("@shared/schema");
    
    return await db.select().from(chats).where(eq(chats.userId, userId)).orderBy(desc(chats.updatedAt));
  }

  async getChat(id: string): Promise<Chat | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { chats } = await import("@shared/schema");
    
    const [chat] = await db.select().from(chats).where(eq(chats.id, id));
    return chat || undefined;
  }

  async updateChat(id: string, updates: Partial<Chat>): Promise<Chat | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { chats } = await import("@shared/schema");
    
    const [chat] = await db.update(chats).set({...updates, updatedAt: new Date()}).where(eq(chats.id, id)).returning();
    return chat || undefined;
  }

  async deleteChat(id: string): Promise<boolean> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { chats } = await import("@shared/schema");
    
    const result = await db.delete(chats).where(eq(chats.id, id));
    return (result.rowCount || 0) > 0;
  }

  async createMessage(messageData: InsertMessage): Promise<Message> {
    const { db } = await import("./db");
    const { messages } = await import("@shared/schema");
    
    // Postgres cannot store a null byte, which the AI now and then writes.
    const content = messageData.content.replace(/\u0000/g, "");
    const [message] = await db.insert(messages).values({ ...messageData, content }).returning();
    return message;
  }

  async getMessages(chatId: string): Promise<Message[]> {
    const { db } = await import("./db");
    const { eq, asc } = await import("drizzle-orm");
    const { messages } = await import("@shared/schema");
    
    return await db.select().from(messages).where(eq(messages.chatId, chatId)).orderBy(asc(messages.createdAt));
  }

  async getMessagesByChatId(chatId: string): Promise<Message[]> {
    return this.getMessages(chatId);
  }

  async deleteMessages(chatId: string): Promise<boolean> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { messages } = await import("@shared/schema");
    
    const result = await db.delete(messages).where(eq(messages.chatId, chatId));
    return (result.rowCount || 0) > 0;
  }

  // SOL Standards methods
  async getSolStandards(subject?: string, grade?: string): Promise<SolStandard[]> {
    const { db } = await import("./db");
    const { eq, and } = await import("drizzle-orm");
    const { solStandards } = await import("@shared/schema");
    
    const conditions = [];
    if (subject) {
      conditions.push(eq(solStandards.subject, subject));
    }
    if (grade) {
      conditions.push(eq(solStandards.grade, grade));
    }

    const base = db.select().from(solStandards);
    return conditions.length > 0 ? await base.where(and(...conditions)) : await base;
  }

  async createSolStandard(standardData: InsertSolStandard): Promise<SolStandard> {
    const { db } = await import("./db");
    const { solStandards } = await import("@shared/schema");
    
    const [standard] = await db.insert(solStandards).values(standardData).returning();
    return standard;
  }

  async getSolStandardById(id: string): Promise<SolStandard | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { solStandards } = await import("@shared/schema");
    
    const [standard] = await db.select().from(solStandards).where(eq(solStandards.id, id));
    return standard || undefined;
  }

  // Assessment Items methods
  async createAssessmentItem(itemData: InsertAssessmentItem): Promise<AssessmentItem> {
    const { db } = await import("./db");
    const { assessmentItems } = await import("@shared/schema");
    
    const [item] = await db.insert(assessmentItems).values(itemData).returning();
    return item;
  }

  async getAssessmentItem(id: string): Promise<AssessmentItem | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { assessmentItems } = await import("@shared/schema");
    
    const [item] = await db.select().from(assessmentItems).where(eq(assessmentItems.id, id));
    return item || undefined;
  }

  async getAssessmentItemsBySol(solId: string): Promise<AssessmentItem[]> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { assessmentItems } = await import("@shared/schema");

    return db.select().from(assessmentItems).where(eq(assessmentItems.solId, solId));
  }

  // Assessment Attempts methods
  async createAssessmentAttempt(attemptData: InsertAssessmentAttempt): Promise<AssessmentAttempt> {
    const { db } = await import("./db");
    const { assessmentAttempts } = await import("@shared/schema");
    
    const [attempt] = await db.insert(assessmentAttempts).values(attemptData).returning();
    return attempt;
  }

  async getAssessmentAttemptsByUser(userId: string): Promise<AssessmentAttempt[]> {
    const { db } = await import("./db");
    const { eq, desc } = await import("drizzle-orm");
    const { assessmentAttempts } = await import("@shared/schema");
    
    return await db.select().from(assessmentAttempts).where(eq(assessmentAttempts.userId, userId)).orderBy(desc(assessmentAttempts.createdAt));
  }

  async getMasteryByUser(userId: string): Promise<Record<string, { ewma: number; count: number; lastAttempt: string }>> {
    const attempts = await this.getAssessmentAttemptsByUser(userId);
    const masteryData: Record<string, { ewma: number; count: number; lastAttempt: string }> = {};

    // EWMA must consume attempts oldest-first so recent attempts carry the
    // most weight.
    const ordered = [...attempts].sort((a, b) =>
      new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()
    );

    ordered.forEach(attempt => {
      const key = attempt.solId;
      const attemptTime = attempt.createdAt ? attempt.createdAt.toISOString() : new Date(0).toISOString();
      if (!masteryData[key]) {
        masteryData[key] = { ewma: 0, count: 0, lastAttempt: attemptTime };
      }

      const alpha = 0.3; // EWMA decay factor
      const score = attempt.isCorrect ? 1 : 0;

      if (masteryData[key].count === 0) {
        masteryData[key].ewma = score;
      } else {
        masteryData[key].ewma = alpha * score + (1 - alpha) * masteryData[key].ewma;
      }

      masteryData[key].count++;
      masteryData[key].lastAttempt = attemptTime;
    });

    return masteryData;
  }

  // Flashcards methods
  async getFlashcardDecks(): Promise<FlashcardDeck[]> {
    const { db } = await import("./db");
    const { asc } = await import("drizzle-orm");
    const { flashcardDecks } = await import("@shared/schema");

    return await db.select().from(flashcardDecks).orderBy(asc(flashcardDecks.title));
  }

  async createFlashcardDeck(deck: InsertFlashcardDeck): Promise<FlashcardDeck> {
    const { db } = await import("./db");
    const { flashcardDecks } = await import("@shared/schema");

    const [row] = await db.insert(flashcardDecks).values(deck).returning();
    return row;
  }

  async getFlashcards(deckId?: string): Promise<Flashcard[]> {
    const { db } = await import("./db");
    const { asc, eq } = await import("drizzle-orm");
    const { flashcards } = await import("@shared/schema");

    const base = db.select().from(flashcards);
    return deckId
      ? await base.where(eq(flashcards.deckId, deckId)).orderBy(asc(flashcards.sortOrder))
      : await base.orderBy(asc(flashcards.sortOrder));
  }

  async getFlashcard(id: string): Promise<Flashcard | undefined> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { flashcards } = await import("@shared/schema");

    const [card] = await db.select().from(flashcards).where(eq(flashcards.id, id));
    return card || undefined;
  }

  async createFlashcard(card: InsertFlashcard): Promise<Flashcard> {
    const { db } = await import("./db");
    const { flashcards } = await import("@shared/schema");

    const [row] = await db.insert(flashcards).values(card).returning();
    return row;
  }

  async getFlashcardProgress(userId: string, cardId: string): Promise<FlashcardProgress | undefined> {
    const { db } = await import("./db");
    const { and, eq } = await import("drizzle-orm");
    const { flashcardProgress } = await import("@shared/schema");

    const [row] = await db
      .select()
      .from(flashcardProgress)
      .where(and(eq(flashcardProgress.userId, userId), eq(flashcardProgress.cardId, cardId)));
    return row || undefined;
  }

  async getFlashcardProgressByUser(userId: string): Promise<FlashcardProgress[]> {
    const { db } = await import("./db");
    const { eq } = await import("drizzle-orm");
    const { flashcardProgress } = await import("@shared/schema");

    return await db.select().from(flashcardProgress).where(eq(flashcardProgress.userId, userId));
  }

  async upsertFlashcardProgress(progress: InsertFlashcardProgress): Promise<FlashcardProgress> {
    const { db } = await import("./db");
    const { flashcardProgress } = await import("@shared/schema");

    const [row] = await db
      .insert(flashcardProgress)
      .values({ ...progress, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: [flashcardProgress.userId, flashcardProgress.cardId],
        set: {
          box: progress.box,
          dueAt: progress.dueAt,
          lastResult: progress.lastResult,
          reviewCount: progress.reviewCount,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  }
}

export const storage = process.env.DATABASE_URL
  ? new DatabaseStorage()
  : new MemStorage();