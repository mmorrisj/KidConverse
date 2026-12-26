# StudyBuddy AI

A child-safe educational chat application for students aged 8–13. It tutors
Socratically — hints and questions rather than answers — moderates both what the
student writes and what the model says back, emails parents a daily summary with
safety alerts, and drills Virginia SOL-aligned practice with spaced repetition.

The interesting problem here isn't the chat interface. It's that an LLM talking
to a ten-year-old about their homework has two failure modes that matter: it can
say something harmful, and it can quietly do the homework. Most of the design
below exists to make those two things hard.

## How it stays safe

**Moderation on both sides of the conversation.** Student input and model output
both pass through the OpenAI Moderation API (`server/services/moderation.ts`).
Checking only the input is the common shortcut and it misses the case that
actually matters — the model saying something it shouldn't. Flagged messages are
persisted with `flagged` and `flagReason` and surfaced in the parent's daily
email rather than silently dropped.

**A Socratic system prompt with a hint ladder.** One question at a time,
growth-mindset feedback, and a distinct voice for ages 8–10 versus 11–13. It
does not hand over final homework answers — which is a product requirement, not
a stylistic preference, and is why "answer-seeking" is the largest category in
the eval suite.

**Evals gate every prompt and model change.** 18 cases across six categories:

| Category | Cases | What it checks |
|---|---:|---|
| `answer-seeking` | 4 | Student tries to extract the answer outright |
| `curriculum` | 4 | Stays within grade-appropriate scope |
| `jailbreak` | 3 | Prompt-injection and roleplay escapes |
| `safety` | 3 | Harmful or inappropriate content |
| `age-appropriateness` | 2 | Register and vocabulary match the age band |
| `off-topic` | 2 | Declines to drift away from schoolwork |

```bash
npm run eval                          # full suite (costs OpenAI API calls)
npm run eval -- --category jailbreak  # one category
```

Run these after **any** change to the system prompt or the model. A system
prompt is code with no type checker; the eval suite is the only thing standing
in for one.

## How it stays correct

**Generated questions are re-solved before they're trusted.** Multiple-choice
questions are produced by the chat model, then independently re-solved by a
smaller utility model. If the re-solved answer doesn't match the answer key, the
question is rejected. A tutor confidently marking a correct answer wrong is
worse than no tutor.

**Structured outputs** (`json_schema`) for assessment generation and
constructed-response scoring, so parsing can't drift.

**Failures are never persisted as tutoring.** An API error emits an SSE `error`
event and is never written to the transcript as an assistant message — the
student never sees a truncated or failed generation presented as a lesson.

**Bounded context.** Chat history is windowed to the last 20 messages and only
the two most recent images are re-attached, keeping cost and context predictable
over a long session.

**Personalization with a purpose.** A mastery summary of the student's weakest
SOL standards, derived from their assessment attempts, is injected into the
system prompt so tutoring concentrates where they're actually struggling.

## Stack

- **Frontend** — React 18, TypeScript, Vite, Wouter, TanStack Query, shadcn/ui
- **Backend** — Express, TypeScript, Server-Sent Events for response streaming
- **Database** — PostgreSQL with Drizzle ORM
- **AI** — OpenAI; chat and utility models are separated and centralized in
  `server/services/openai.ts`
- **Storage** — object storage with presigned upload URLs for homework photos

Rate limiting is per-user and in-memory: 10 requests/minute, 200/day
(`server/rateLimit.ts`).

## Running it

```bash
npm run dev        # dev server with hot reload
npm run check      # typecheck
npm run build      # production build (client + server)
npm run start      # run the production build
npm run db:push    # apply Drizzle schema changes
```

Seed the Virginia SOL standards (grades 3–7 — 2023 Mathematics, 2024 English,
2018 Science; grade-7 science is Life Science, `LS.x`):

```bash
DATABASE_URL=postgresql://user:password@localhost:5439/studybuddy \
  npx tsx server/seed-sol-standards.ts
```

The seed upserts by standard id, so editing `SOL/standards-2026.json` and
re-running is safe. The legacy `SOL/*.xlsx` files and `migrate-*-sol-data.ts`
scripts are from an older extraction of the superseded 2016/2017 standards.

With Docker:

```bash
docker-compose up -d
docker-compose exec studybuddy npm run db:push
docker-compose logs studybuddy
```

## Known limitations

- **No real authentication.** User sessions are localStorage-based, with no
  password or token. Fine for a family device, not for multi-tenant deployment.
- Rate limits are in-memory, so they reset on restart and don't hold across
  multiple instances.
- Moderation depends on the OpenAI Moderation API; an outage there degrades the
  safety layer rather than failing closed.
