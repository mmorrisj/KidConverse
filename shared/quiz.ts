import { z } from "zod";

/** The pop-quiz topics a student can pick. The name goes into the AI prompt, so only these are accepted. */
export const QUIZ_TOPICS = ["Math", "Science", "Language Arts", "History", "Health"] as const;

export const quizStartSchema = z.object({
  topic: z.enum(QUIZ_TOPICS),
  userId: z.string().min(1),
});
