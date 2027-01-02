import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { parentPinGuard } from "./parentPin";
import { createORMSession } from "./orm-models";
import {
  generateChatResponse,
  generateChatResponseStream,
  filterUserInput,
  generateAssessmentItem,
  scoreConstructedResponse,
  CHAT_MODEL,
  MAX_COMPLETION_TOKENS,
} from "./services/openai";
import { moderateText, moderateTextAndPhoto, KID_FRIENDLY_REDIRECT } from "./services/moderation";
import { createReplyGate } from "./services/replyGate";
import { messagesForTutor } from "./services/history";
import { countVisuals } from "@shared/visuals";
import { quizStartSchema } from "@shared/quiz";
import { listDecksWithStats, getSessionCards, recordReview } from "./services/flashcards";
import { fibMatches } from "./services/grading";
import { checkRateLimit } from "./rateLimit";
import { fibProblem } from "./services/fib";
import { questionText, standardLimit, tooSimilar } from "./services/questionQuality";
import OpenAI from "openai";
import { insertChatSchema, insertMessageSchema, insertUserSchema, renameChatSchema, updateUserSchema } from "@shared/schema";
import { z } from "zod";
import express from "express";
import { MAX_PHOTO_BYTES, photoPathFrom, photoStore } from "./photoStore";

// Initialize OpenAI
const openai = process.env.OPENAI_API_KEY 
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

// Initialize ORM session
const orm = createORMSession(storage);

/** Checks the parent PIN sent with a request. Answers the request itself, and returns false, when it does not pass. */
function passesParentPin(req: Request, res: Response): boolean {
  const pinResult = parentPinGuard.check(req.body?.parentPin);
  if (pinResult === "locked") {
    res.status(429).json({ message: "Too many wrong PIN tries. Please wait 15 minutes." });
    return false;
  }
  if (pinResult === "wrong") {
    res.status(403).json({ message: "That PIN is not right." });
    return false;
  }
  return true;
}

/** Stands in for the words when a student sends a photo with nothing typed. */
const PHOTO_ONLY_MESSAGE = "Can you help me with this?";

/** A question as the student may see it: the answer, explanation and rubric stay on the server until it is graded. */
function forStudent<T extends { payload: unknown }>(item: T): T {
  const { options, units } = (item.payload ?? {}) as { options?: string[]; units?: string };
  return { ...item, payload: { options, units } };
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Health check
  app.get("/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // User registration endpoint
  app.post("/api/users/register", async (req, res) => {
    try {
      const pinResult = parentPinGuard.check(req.body?.parentPin);
      if (pinResult === "locked") {
        return res.status(429).json({ message: "Too many wrong PIN tries. Please wait 15 minutes." });
      }
      if (pinResult === "wrong") {
        return res.status(403).json({ message: "That PIN is not right." });
      }

      const userData = insertUserSchema.parse(req.body);
      
      // Check if user already exists (email is optional now)
      if (userData.email) {
        const existingUser = await orm.User.findByEmail(userData.email);
        if (existingUser) {
          return res.status(400).json({
            message: "A user with this email already exists. Please use a different email."
          });
        }
      }

      const user = await orm.User.create({
        ...userData,
        createdAt: new Date()
      });
      res.json(user);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0]?.message ?? "Please check your information and try again." });
      }
      console.error("Registration error:", error);
      res.status(400).json({ 
        message: error.message || "Registration failed. Please check your information and try again." 
      });
    }
  });

  // Get all users (using ORM)
  app.get("/api/users", async (req, res) => {
    try {
      const users = await orm.User.findAll();
      res.json(users);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Get user info (using ORM)
  app.get("/api/users/:id", async (req, res) => {
    try {
      const user = await orm.User.findById(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Edit a profile (name, parent email, grade)
  // Does editing a profile need the parent PIN? (PARENT_PIN env var)
  app.get("/api/parent-pin", (_req, res) => {
    res.json({ required: parentPinGuard.required });
  });

  // Parent progress overview: every kid's mastery, recent activity and
  // flashcard progress in one place. POST so the PIN never appears in a URL;
  // the same guard and lockout as profile edits.
  app.post("/api/parent/overview", async (req, res) => {
    try {
      const pinResult = parentPinGuard.check(req.body?.parentPin);
      if (pinResult === "locked") {
        return res.status(429).json({ message: "Too many wrong PIN tries. Please wait 15 minutes." });
      }
      if (pinResult === "wrong") {
        return res.status(403).json({ message: "That PIN is not right." });
      }

      const users = await storage.getAllUsers();
      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const overview = [];
      for (const user of users) {
        const mastery = await storage.getMasteryByUser(user.id);
        const entries = [];
        for (const [solId, m] of Object.entries(mastery)) {
          const standard = await storage.getSolStandardById(solId);
          entries.push({
            solId,
            description: standard?.description ?? solId,
            subject: standard?.subject ?? "unknown",
            pct: Math.round(m.ewma * 100),
            count: m.count,
          });
        }
        entries.sort((a, b) => a.pct - b.pct);
        const attempts = await storage.getAssessmentAttemptsByUser(user.id);
        const chats = await storage.getChatsByUserId(user.id);
        const decks = await listDecksWithStats(user.id);
        overview.push({
          user: { id: user.id, name: user.name, grade: user.grade },
          // Same cut-off as the student's "Strong" badge; one try is too few to call a topic weak.
          weakest: entries.filter((e) => e.pct < 80 && e.count >= 2).slice(0, 3),
          strongest: entries.filter((e) => e.pct >= 80).slice(-3).reverse(),
          totalAttempts: attempts.length,
          attemptsThisWeek: attempts.filter((a) => a.createdAt && new Date(a.createdAt).getTime() > weekAgo).length,
          chatsThisWeek: chats.filter((c) => c.createdAt && new Date(c.createdAt).getTime() > weekAgo).length,
          decks: decks
            .filter((d) => d.totalCards > d.newCards)
            .map((d) => ({ title: d.title, emoji: d.emoji, mastered: d.masteredCards, started: d.totalCards - d.newCards, total: d.totalCards })),
        });
      }
      res.json(overview);
    } catch (error) {
      console.error("Error building parent overview:", error);
      res.status(500).json({ message: "Failed to load the overview" });
    }
  });

  app.patch("/api/users/:id", async (req, res) => {
    try {
      const pinResult = parentPinGuard.check(req.body?.parentPin);
      if (pinResult === "locked") {
        return res.status(429).json({ message: "Too many wrong PIN tries. Please wait 15 minutes." });
      }
      if (pinResult === "wrong") {
        return res.status(403).json({ message: "That PIN is not right." });
      }

      const changes = updateUserSchema.parse(req.body);
      const user = await storage.updateUser(req.params.id, changes);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid profile data", errors: error.errors });
      }
      console.error("Error updating user:", error);
      res.status(500).json({ message: "Failed to update profile" });
    }
  });

  // Get all chats for a user (using ORM)
  app.get("/api/chats", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) {
        return res.status(400).json({ message: "userId is required" });
      }
      const chats = await orm.Chat.findByUserId(userId);
      res.json(chats);
    } catch (error) {
      console.error("Error fetching chats:", error);
      res.status(500).json({ message: "Failed to fetch chats" });
    }
  });

  // Create a new chat (using ORM)
  app.post("/api/chats", async (req, res) => {
    try {
      const data = insertChatSchema.parse(req.body);
      if (!(await storage.getUser(data.userId))) {
        return res.status(404).json({ message: "User not found" });
      }
      const chat = await orm.Chat.create(data);
      res.json(chat);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid chat data", errors: error.errors });
      } else {
        console.error("Error creating chat:", error);
        res.status(500).json({ message: "Failed to create chat" });
      }
    }
  });

  // Get a specific chat
  app.get("/api/chats/:id", async (req, res) => {
    try {
      const chat = await storage.getChat(req.params.id);
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }
      res.json(chat);
    } catch (error) {
      console.error("Error fetching chat:", error);
      res.status(500).json({ message: "Failed to fetch chat" });
    }
  });

  // Rename a chat. Needs the parent PIN when one is set.
  app.patch("/api/chats/:id", async (req, res) => {
    try {
      if (!passesParentPin(req, res)) return;
      const { title } = renameChatSchema.parse(req.body);
      const chat = await storage.updateChat(req.params.id, { title });
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }
      res.json(chat);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0]?.message ?? "Invalid chat name" });
      }
      console.error("Error renaming chat:", error);
      res.status(500).json({ message: "Failed to rename chat" });
    }
  });

  // Delete a chat with its messages and photos. Needs the parent PIN when one is set.
  app.delete("/api/chats/:id", async (req, res) => {
    try {
      if (!passesParentPin(req, res)) return;
      const chat = await storage.getChat(req.params.id);
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }
      const messages = await storage.getMessages(chat.id);
      await storage.deleteMessages(chat.id);
      await storage.deleteChat(chat.id);
      // Photos last: a failure here must not leave messages pointing at missing photos.
      for (const message of messages) {
        const photoPath = message.imageUrl && photoPathFrom(message.imageUrl);
        if (photoPath) await photoStore.remove(photoPath).catch((error) => console.error("Error removing photo:", error));
      }
      res.json({ message: "Chat deleted successfully" });
    } catch (error) {
      console.error("Error deleting chat:", error);
      res.status(500).json({ message: "Failed to delete chat" });
    }
  });

  // Get messages for a chat
  app.get("/api/chats/:chatId/messages", async (req, res) => {
    try {
      const messages = await storage.getMessages(req.params.chatId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // Get upload URL for object entity
  // Homework photos. The browser asks where to put one, uploads it there,
  // and the same address is then stored on the message and read back.
  app.post("/api/objects/upload", (_req, res) => {
    res.json({ uploadURL: photoStore.newUploadPath() });
  });

  app.put(
    "/objects/uploads/:id",
    express.raw({ type: () => true, limit: MAX_PHOTO_BYTES }),
    async (req, res) => {
      try {
        const bytes = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        const result = await photoStore.save(req.path, bytes);
        if (result === "not-expected") return res.status(404).json({ message: "Please pick your photo again." });
        if (result === "too-big") return res.status(413).json({ message: "That photo is too big." });
        if (result === "not-a-photo") {
          return res.status(415).json({ message: "That kind of picture doesn't work here. Try taking a new photo." });
        }
        // The uploader reads where the photo now lives from these headers.
        res.set({ Location: req.path, ETag: `"${req.params.id}"` }).sendStatus(200);
      } catch (error) {
        console.error("Error saving photo:", error);
        res.status(500).json({ message: "The photo could not be saved." });
      }
    },
  );

  app.get("/objects/uploads/:id", async (req, res) => {
    try {
      const photo = await photoStore.read(req.path);
      if (!photo) return res.sendStatus(404);
      res.set({
        "Content-Type": photo.type,
        // Only ever shown as a picture, never run as a page.
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
        "Cache-Control": "private, max-age=31536000, immutable",
      });
      res.send(photo.bytes);
    } catch (error) {
      console.error("Error reading photo:", error);
      res.sendStatus(500);
    }
  });

  // Send a message and get AI response (streaming)
  app.post("/api/chats/:chatId/messages", async (req, res) => {
    try {
      const { context } = req.body;
      const chatId = req.params.chatId;

      // Only an address from this app's own photo store is ever kept.
      const photoPath = req.body.imageUrl ? photoPathFrom(req.body.imageUrl) : null;
      const photoDataUrl = photoPath ? await photoStore.asDataUrl(photoPath) : null;

      // A photo may be sent on its own; the tutor still needs some words with it.
      const content =
        typeof req.body.content === 'string' && req.body.content.trim()
          ? req.body.content
          : photoDataUrl
            ? PHOTO_ONLY_MESSAGE
            : null;
      if (!content) {
        return res.status(400).json({ message: "Message content is required" });
      }

      // Optional quiz-help context (e.g. the SOL question the student is
      // looking at). Injected into the system prompt for this reply only,
      // never stored as a message.
      const quizContext =
        typeof context === 'string' && context.trim().length > 0
          ? context.slice(0, 2000)
          : undefined;

      // Filter user input for safety
      const filterResult = filterUserInput(content);
      if (!filterResult.isValid) {
        return res.status(400).json({ message: filterResult.reason });
      }

      // Verify chat exists BEFORE setting up SSE headers
      const chat = await storage.getChat(chatId);
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }

      const rate = checkRateLimit(chat.userId || req.ip || "anonymous");
      if (!rate.allowed) {
        return res.status(429).json({ message: rate.reason });
      }

      // Content safety: moderate input before it reaches the model. Flagged
      // messages are kept (never sent to the AI) so parents see them in the
      // daily summary.
      const inputModeration = photoDataUrl
        ? await moderateTextAndPhoto(content, photoDataUrl)
        : await moderateText(content);
      if (inputModeration.flagged) {
        await storage.createMessage({
          chatId,
          content: content.trim(),
          role: "user",
          imageUrl: null,
          flagged: true,
          flagReason: inputModeration.categories.join(", "),
        });
        return res.status(400).json({ message: KID_FRIENDLY_REDIRECT });
      }

      // Set up Server-Sent Events
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
      });

      // Keep the photo's address only if the photo is really there.
      const processedImageUrl = photoDataUrl ? photoPath : null;

      // Save user message
      const userMessage = await storage.createMessage({
        chatId,
        content: content.trim(),
        role: 'user',
        imageUrl: processedImageUrl
      });

      // Get user info for personalization
      let user = undefined;
      if (chat.userId) {
        user = await storage.getUser(chat.userId);
      }

      // Summarize the student's weakest standards so the tutor can quietly
      // target them (see createPersonalizedSystemPrompt).
      let masterySummary: string | undefined;
      if (user) {
        try {
          const mastery = await storage.getMasteryByUser(user.id);
          const weakest = Object.entries(mastery)
            .filter(([, m]) => m.count >= 2 && m.ewma < 0.75)
            .sort((a, b) => a[1].ewma - b[1].ewma)
            .slice(0, 3);
          if (weakest.length > 0) {
            const lines: string[] = [];
            for (const [solId, m] of weakest) {
              const standard = await storage.getSolStandardById(solId);
              lines.push(
                `- ${solId}${standard ? `: ${standard.description}` : ""} (recent mastery ${Math.round(m.ewma * 100)}%)`,
              );
            }
            masterySummary = lines.join("\n");
          }
        } catch (error) {
          console.error("Mastery lookup failed (continuing without it):", error);
        }
      }

      // Window the history: unbounded context grows token costs quadratically
      // and eventually overflows the model context. Only the most recent
      // images are re-attached; older ones are described in text.
      const HISTORY_WINDOW = 20;
      const RECENT_IMAGES = 2;
      const messages = await storage.getMessages(chatId);
      const windowed = messagesForTutor(messages).slice(-HISTORY_WINDOW);
      const recentImageIds = new Set(
        windowed.filter(m => m.imageUrl).slice(-RECENT_IMAGES).map(m => m.id)
      );
      // The model cannot reach this server, so each photo goes along as data.
      const photoData = new Map<string, string>();
      for (const msg of windowed) {
        if (!msg.imageUrl || !recentImageIds.has(msg.id)) continue;
        const dataUrl = await photoStore.asDataUrl(msg.imageUrl);
        if (dataUrl) photoData.set(msg.id, dataUrl);
      }
      const conversationHistory = windowed.map(msg => {
        const photo = photoData.get(msg.id);
        if (photo) {
          return {
            role: msg.role as 'user' | 'assistant',
            content: [
              {
                type: 'text' as const,
                text: msg.content
              },
              {
                type: 'image_url' as const,
                image_url: {
                  url: photo
                }
              }
            ]
          };
        }
        return {
          role: msg.role as 'user' | 'assistant',
          content: msg.imageUrl
            ? `${msg.content}\n[The student attached a photo to this message earlier in the conversation.]`
            : msg.content
        };
      });

      // Send user message first
      res.write(`data: ${JSON.stringify({
        type: 'userMessage',
        message: userMessage
      })}\n\n`);

      // Generate AI response with streaming. On failure, tell the client and
      // bail WITHOUT saving anything - an apology saved as an assistant
      // message would pollute the history and future model context.
      //
      // The gate moderates the reply as it arrives and passes on only the
      // parts that are safe, so a student never sees flagged text.
      let shownContent = '';
      const gate = createReplyGate(moderateText, (chunk) => {
        shownContent += chunk;
        res.write(`data: ${JSON.stringify({
          type: 'aiChunk',
          chunk: chunk,
          content: shownContent
        })}\n\n`);
      });
      try {
        await generateChatResponseStream(conversationHistory, user, gate.push, masterySummary, quizContext);
      } catch (aiError) {
        gate.cancel();
        console.error("AI generation failed:", aiError);
        res.write(`data: ${JSON.stringify({
          type: 'error',
          message: "I'm having a little trouble thinking right now. Please try asking your question again!"
        })}\n\n`);
        res.end();
        return;
      }

      let aiResponseContent = gate.text;

      // Pictures are validated again in the browser; this count is only so
      // that malformed specs from the model get noticed in the logs.
      const visuals = countVisuals(aiResponseContent);
      if (visuals.invalid > 0) {
        console.warn(`visuals chat=${chatId} valid=${visuals.valid} invalid=${visuals.invalid}`);
      } else if (visuals.valid > 0) {
        console.log(`visuals chat=${chatId} valid=${visuals.valid} invalid=0`);
      }

      // Check whatever is left, then replace a flagged reply before saving it
      let responseFlagged = false;
      let responseFlagReason: string | null = null;
      const outputModeration = await gate.finish();
      if (outputModeration.flagged) {
        responseFlagged = true;
        responseFlagReason = outputModeration.categories.join(", ");
        aiResponseContent =
          "Let's keep our chat focused on learning! What subject should we work on together?";
      }

      // Save complete AI message
      const aiMessage = await storage.createMessage({
        chatId,
        content: aiResponseContent,
        role: 'assistant',
        flagged: responseFlagged,
        flagReason: responseFlagReason
      });

      // Name the chat after its first message. A quiz-help chat keeps the topic
      // it was created with; its first message is often "give me a quick lesson".
      if (messages.length <= 1 && !quizContext) {
        const title = content.length > 50 ? content.substring(0, 47) + "..." : content;
        await storage.updateChat(chatId, { title });
      }

      // Update chat's updatedAt timestamp
      await storage.updateChat(chatId, { updatedAt: new Date() });

      // Send final message with complete data
      res.write(`data: ${JSON.stringify({ 
        type: 'complete', 
        aiMessage: aiMessage
      })}\n\n`);

      res.end();
    } catch (error) {
      console.error("Error processing message:", error);
      if (!res.headersSent) {
        res.status(500).json({ 
          message: "I'm having trouble thinking right now. Please try asking your question again!" 
        });
      } else {
        // Streaming has started: say so and close, or the page waits forever.
        res.write(`data: ${JSON.stringify({
          type: 'error',
          message: "I'm having trouble thinking right now. Please try asking your question again!"
        })}\n\n`);
        res.end();
      }
    }
  });

  // Pop quiz: writes one question and opens a new chat with it as the tutor's
  // first message, so the student's next message is their answer.
  app.post("/api/quiz/start", async (req, res) => {
    try {
      const parsed = quizStartSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Pick one of the quiz topics" });
      }
      const { topic, userId } = parsed.data;

      if (!openai) {
        return res.status(503).json({ message: "AI service not available" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const rate = checkRateLimit(user.id);
      if (!rate.allowed) {
        return res.status(429).json({ message: rate.reason });
      }

      const gradeLevel = user.grade === "K" ? "Kindergarten" : `Grade ${user.grade}`;

      const systemPrompt = `You are StudyBuddy AI, a friendly educational assistant for students in grades K-8. 

Generate ONE engaging quiz question for ${user.name} (${gradeLevel}) on the topic of ${topic}.

REQUIREMENTS:
- Make it appropriate for a ${gradeLevel} student
- Include clear, simple instructions
- Make it educational and fun
- Use language a ${gradeLevel} student can read and understand
- If it's multiple choice, provide 3-4 clear options
- If it's open-ended, give helpful hints

Format your response as a complete question that I can ask directly to the student. Be encouraging and use their name when appropriate.`;

      const completion = await openai.chat.completions.create({
        model: CHAT_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Generate a ${topic} quiz question for me!` }
        ],
        max_completion_tokens: MAX_COMPLETION_TOKENS,
      });

      const question = completion.choices[0]?.message?.content?.trim();
      if (!question || (await moderateText(question)).flagged) {
        return res.status(502).json({ message: "I couldn't think of a good question just now. Please try again!" });
      }

      const chat = await storage.createChat({ title: `${topic} pop quiz`, userId: user.id });
      await storage.createMessage({ chatId: chat.id, content: question, role: "assistant", imageUrl: null });
      res.json(chat);
    } catch (error) {
      console.error("Quiz generation error:", error);
      res.status(500).json({ message: "I couldn't think of a good question just now. Please try again!" });
    }
  });

  // ===== SOL ASSESSMENT ROUTES =====
  
  // Get SOL Standards with optional filtering (using ORM)
  app.get("/api/sol/standards", async (req, res) => {
    try {
      const { subject, grade } = req.query;
      let standards;
      
      if (subject && grade) {
        standards = await orm.SolStandard.findBySubjectAndGrade(subject as string, grade as string);
      } else if (subject) {
        standards = await orm.SolStandard.findBySubject(subject as string);
      } else if (grade) {
        standards = await orm.SolStandard.findByGrade(grade as string);
      } else {
        standards = await orm.SolStandard.findAll();
      }
      
      res.json(standards);
    } catch (error) {
      console.error("Error fetching SOL standards:", error);
      res.status(500).json({ message: "Failed to fetch SOL standards" });
    }
  });

  // Get specific SOL standard (using ORM)
  app.get("/api/sol/standards/:id", async (req, res) => {
    try {
      const standard = await orm.SolStandard.findById(req.params.id);
      if (!standard) {
        return res.status(404).json({ message: "Standard not found" });
      }
      res.json(standard);
    } catch (error) {
      console.error("Error fetching SOL standard:", error);
      res.status(500).json({ message: "Failed to fetch SOL standard" });
    }
  });

  // Generate assessment item with AI
  app.post("/api/sol/generate-item", async (req, res) => {
    try {
      if (!openai) {
        return res.status(500).json({ message: "OpenAI API key not configured" });
      }

      const { standardId, itemType, difficulty, userId } = req.body;
      
      // Validate input
      if (!standardId || !itemType || !userId) {
        return res.status(400).json({ message: "Missing required fields: standardId, itemType, userId" });
      }

      // Get the SOL standard (using ORM)
      const standard = await orm.SolStandard.findById(standardId);
      if (!standard) {
        return res.status(404).json({ message: "Standard not found" });
      }

      // Get user for grade-appropriate content (using ORM)
      const user = await orm.User.findById(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      if (!['MCQ', 'FIB', 'CR'].includes(itemType)) {
        return res.status(400).json({ message: "itemType must be MCQ, FIB, or CR" });
      }

      // The difficulty goes into the AI prompt, so only known values are accepted.
      if (difficulty && !['easy', 'medium', 'hard'].includes(difficulty)) {
        return res.status(400).json({ message: "difficulty must be easy, medium, or hard" });
      }

      // Question bank: reuse an already-generated item for this standard,
      // type, difficulty and grade that THIS student hasn't attempted yet.
      // Saves an OpenAI call and makes popular topics instant; a student
      // never sees the same question twice because attempts filter the bank.
      // One much like a question they already answered is kept as a spare.
      let spare: ReturnType<typeof forStudent> | undefined;
      let avoid: string[] = [];
      try {
        const wantDifficulty = difficulty || 'medium';
        const written = (await orm.AssessmentItem.findBySolId(standardId)).filter((item) => item.itemType === itemType);
        const isReviewed = (item: (typeof written)[number]) => (item.payload as any)?.reviewed === true;
        const usable = written.filter((item) => {
          const payload = item.payload as any;
          return (
            item.difficulty === wantDifficulty &&
            payload?.userGrade === user.grade &&
            payload?.reviewed !== false &&
            // One saved before its standard had a stated limit may go past it.
            (!standardLimit(standardId) || isReviewed(item)) &&
            // Questions from before the options were shuffled nearly all have A as the answer.
            (itemType !== 'MCQ' || (payload?.verified === true && payload?.shuffled === true)) &&
            (itemType !== 'FIB' || !fibProblem({ question: item.stem, correct_answers: payload?.correct_answers ?? [payload?.correct_answer] }))
          );
        });
        // Questions saved before the review existed may give away their answer or
        // be too hard. They are only a spare, for when nothing new can be written.
        const banked = usable.filter(isReviewed);
        if (written.length > 0) {
          const textOf = (item: (typeof written)[number]) => questionText(item.stem, item.payload);
          const pick = (items: typeof written) => items[Math.floor(Math.random() * items.length)];
          const attempted = new Set(
            (await storage.getAssessmentAttemptsByUser(userId)).map((a) => a.itemId),
          );
          const answered = written.filter((item) => attempted.has(item.id)).map(textOf);
          const unseen = banked.filter((item) => !attempted.has(item.id));
          const different = unseen.filter((item) => !answered.some((text) => tooSimilar(textOf(item), text)));
          if (different.length > 0) {
            return res.json(forStudent(pick(different)));
          }
          const spares = unseen.length > 0 ? unseen : usable.filter((item) => !attempted.has(item.id));
          if (spares.length > 0) spare = forStudent(pick(spares));

          avoid = [...written]
            .sort((a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0))
            .slice(0, 8)
            .map(textOf);
        }
      } catch (bankError) {
        console.error("Question bank lookup failed (generating fresh):", bankError);
      }

      // Only new questions cost an AI call, so banked ones are not limited.
      const rate = checkRateLimit(user.id);
      if (!rate.allowed) {
        if (spare) return res.json(spare);
        return res.status(429).json({ message: rate.reason });
      }

      let questionData;
      try {
        questionData = await generateAssessmentItem({
          standardId: standard.id,
          subject: standard.subject,
          description: standard.description,
          itemType: itemType as 'MCQ' | 'FIB' | 'CR',
          difficulty: difficulty || 'medium',
          grade: user.grade,
          avoid,
        });
      } catch (genError) {
        console.error("Assessment item generation failed:", genError);
        if (spare) return res.json(spare);
        return res.status(502).json({
          message: "I couldn't create a good question just now. Please try again!"
        });
      }

      // Create assessment item record (using ORM)
      const assessmentItem = await orm.AssessmentItem.create({
        solId: standardId,
        itemType: itemType,
        difficulty: difficulty || 'medium',
        dok: 2, // Default DOK level
        stem: questionData.question,
        payload: {
          ...questionData,
          generatedBy: CHAT_MODEL,
          verified: itemType === 'MCQ',
          shuffled: itemType === 'MCQ',
          userGrade: user.grade,
          timestamp: new Date().toISOString()
        }
      });

      res.json(forStudent(assessmentItem));
    } catch (error) {
      console.error("Error generating assessment item:", error);
      res.status(500).json({ 
        message: "Failed to generate assessment item",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Submit assessment attempt
  app.post("/api/sol/submit-attempt", async (req, res) => {
    try {
      if (!openai) {
        return res.status(500).json({ message: "OpenAI API key not configured" });
      }

      const { itemId, userId, response } = req.body;
      
      // Validate input
      if (!itemId || !userId || response === undefined) {
        return res.status(400).json({ message: "Missing required fields: itemId, userId, response" });
      }

      // Get the assessment item and user (using ORM)
      const [item, user] = await Promise.all([
        orm.AssessmentItem.findById(itemId),
        orm.User.findById(userId)
      ]);

      if (!item || !user) {
        return res.status(404).json({ message: "Item or user not found" });
      }

      let isCorrect = false;
      let score = 0;
      let maxScore = 0;
      let feedback = "";

      // Score the response based on item type
      const payload = item.payload as any;
      
      if (item.itemType === 'MCQ') {
        maxScore = 1;
        isCorrect = response === payload.correct_answer;
        score = isCorrect ? 1 : 0;
        feedback = payload.explanation || "";
      } else if (item.itemType === 'FIB') {
        maxScore = 1;
        const acceptable: string[] = payload.correct_answers || [payload.correct_answer];
        isCorrect = fibMatches(String(response), acceptable, item.stem);
        score = isCorrect ? 1 : 0;
        feedback = payload.explanation || "";
      } else if (item.itemType === 'CR') {
        // Use AI to score constructed response
        maxScore = 4;
        const answer = String(response);

        const rate = checkRateLimit(user.id);
        if (!rate.allowed) {
          return res.status(429).json({ message: rate.reason });
        }

        // Same rule as chat: a flagged answer never reaches the AI, and is kept
        // as a flagged message so parents see it in the daily email.
        const moderation = await moderateText(answer);
        if (moderation.flagged) {
          const chat = await storage.createChat({ title: "SOL written answer", userId: user.id });
          await storage.createMessage({
            chatId: chat.id,
            content: answer.trim(),
            role: "user",
            imageUrl: null,
            flagged: true,
            flagReason: moderation.categories.join(", "),
          });
          return res.status(400).json({ message: KID_FRIENDLY_REDIRECT });
        }

        try {
          const scoringResult = await scoreConstructedResponse({
            question: item.stem,
            rubric: payload.rubric,
            response: answer,
          });
          score = scoringResult.score;
          isCorrect = scoringResult.isCorrect;
          feedback = scoringResult.feedback;
        } catch (error) {
          // Don't fabricate a grade when scoring fails - tell the client to retry
          console.error("CR scoring failed:", error);
          return res.status(502).json({
            message: "I couldn't grade your answer just now. Please submit it again!"
          });
        }
      }

      // Create assessment attempt record (using ORM)
      const attempt = await orm.AssessmentAttempt.create({
        itemId: itemId,
        userId: userId,
        solId: item.solId,
        userResponse: response,
        isCorrect: isCorrect,
        score: score,
        maxScore: maxScore,
        durationSeconds: req.body.timeSpent || 0,
        feedback: feedback
      });

      // The right answer travels with the grade so a miss can show it: the
      // option letter for MCQ, the expected text for FIB. A written answer
      // has no single right answer, so CR sends none.
      const correctAnswer =
        item.itemType === "MCQ"
          ? (payload.correct_answer ?? null)
          : item.itemType === "FIB"
            ? ((payload.correct_answers ?? [payload.correct_answer])[0] ?? null)
            : null;

      res.json({
        id: attempt.id,
        is_correct: isCorrect,
        score: score,
        max_score: maxScore,
        feedback: feedback,
        correct_answer: correctAnswer,
        explanation: (item.payload as any).explanation
      });
    } catch (error) {
      console.error("Error submitting assessment attempt:", error);
      res.status(500).json({ 
        message: "Failed to submit attempt",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Spaced repetition: questions the student previously missed, due for
  // another try. An item is "due" one day after the last incorrect attempt;
  // answering it correctly removes it from the queue.
  app.get("/api/sol/review-queue/:userId", async (req, res) => {
    try {
      const attempts = await storage.getAssessmentAttemptsByUser(req.params.userId);

      const latestByItem = new Map<string, typeof attempts[number]>();
      const sorted = [...attempts].sort((a, b) =>
        new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()
      );
      for (const attempt of sorted) {
        latestByItem.set(attempt.itemId, attempt);
      }

      const DAY_MS = 24 * 60 * 60 * 1000;
      const now = Date.now();
      const due = Array.from(latestByItem.values())
        .filter(a => !a.isCorrect && now - new Date(a.createdAt ?? 0).getTime() >= DAY_MS)
        .sort((a, b) =>
          new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()
        )
        .slice(0, 10);

      const queue = [];
      for (const attempt of due) {
        const item = await storage.getAssessmentItem(attempt.itemId);
        if (item) {
          queue.push({ item: forStudent(item), lastAttemptAt: attempt.createdAt, solId: attempt.solId });
        }
      }

      res.json(queue);
    } catch (error) {
      console.error("Error building review queue:", error);
      res.status(500).json({ message: "Failed to build review queue" });
    }
  });

  // Get user mastery data (using ORM)
  app.get("/api/sol/mastery/:userId", async (req, res) => {
    try {
      const mastery = await orm.AssessmentAttempt.getUserMastery(req.params.userId);
      res.json(mastery);
    } catch (error) {
      console.error("Error fetching mastery data:", error);
      res.status(500).json({ message: "Failed to fetch mastery data" });
    }
  });

  // Get user's assessment history
  app.get("/api/sol/attempts/:userId", async (req, res) => {
    try {
      const attempts = await storage.getAssessmentAttemptsByUser(req.params.userId);
      res.json(attempts);
    } catch (error) {
      console.error("Error fetching assessment attempts:", error);
      res.status(500).json({ message: "Failed to fetch attempts" });
    }
  });

  // Flashcard decks with per-user study stats
  app.get("/api/flashcards/decks", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) {
        return res.status(400).json({ message: "userId query parameter is required" });
      }
      res.json(await listDecksWithStats(userId));
    } catch (error) {
      console.error("Error fetching flashcard decks:", error);
      res.status(500).json({ message: "Failed to fetch flashcard decks" });
    }
  });

  // Cards for one study session (due reviews first, then new cards)
  app.get("/api/flashcards/decks/:deckId/session", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) {
        return res.status(400).json({ message: "userId query parameter is required" });
      }
      const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 15));
      res.json(await getSessionCards(req.params.deckId, userId, limit));
    } catch (error) {
      console.error("Error building flashcard session:", error);
      res.status(500).json({ message: "Failed to build flashcard session" });
    }
  });

  // Record a self-graded flashcard review
  app.post("/api/flashcards/review", async (req, res) => {
    try {
      const { userId, cardId, correct } = req.body;
      if (!userId || !cardId || typeof correct !== "boolean") {
        return res
          .status(400)
          .json({ message: "userId, cardId, and correct (boolean) are required" });
      }
      const result = await recordReview(userId, cardId, correct);
      if (!result) {
        return res.status(404).json({ message: "Flashcard not found" });
      }
      res.json(result);
    } catch (error) {
      console.error("Error recording flashcard review:", error);
      res.status(500).json({ message: "Failed to record review" });
    }
  });

  // Without this an unknown address would answer with the app's own page.
  app.use("/api", (_req, res) => {
    res.status(404).json({ message: "Not found" });
  });

  const httpServer = createServer(app);
  return httpServer;
}
