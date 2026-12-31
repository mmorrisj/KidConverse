# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

StudyBuddy AI (KidConverse) is a child-safe educational chat application for students in grades K-8. It provides AI-powered Socratic tutoring (guided hints, not direct answers) with content moderation on both student input and AI output, parent daily-summary emails with safety alerts, and Virginia SOL-aligned practice with spaced repetition.

## Common Development Commands

### Development
```bash
npm run dev          # Start development server with hot reload
npm run check        # Type check with TypeScript
npm test             # Unit tests (Vitest): shared/, evals/ and client components
npm run test:e2e     # Browser tests (Playwright, e2e/): starts the app itself on port 5099
npm run build        # Build production version (client + server)
npm run start        # Start production server
```

### Browser tests and CI
`e2e/` holds Playwright smoke tests for the main flows (student picker, chat and homework photos, chat rename and delete, flashcards, parent overview, profile edit, home-screen install, slide-over menu, no sideways overflow), run at a desktop and a phone width. They start the real app with in-memory storage, `PARENT_PIN=4821` and a placeholder OpenAI key, and fake only the tutor's reply, so they need no database or secrets and cost nothing. Each test registers its own student. First time on a new machine: `npx playwright install chromium`.

`.github/workflows/ci.yml` runs `npm run check`, `npm test`, `npm run build` and the browser tests on every pull request and on pushes to `main`. Evals are not part of CI (they cost API calls).

### Database Management
```bash
npm run db:push      # Push schema changes to database (Drizzle)
```

### SOL Standards Seed Data
`SOL/standards-2026.json` holds the current Virginia SOL standards for grades 3-8 (2023 Mathematics, 2024 English, 2018 Science, 2023 History & Social Science; grade-7 science is Life Science "LS.x", grade-8 science is Physical Science "PS.x"). History follows the 2023 grade mapping: 3 = The World, 4 = Virginia Studies "VS.x", 5 = US History to 1865 "USI.x", 6 = US History 1865-present "USII.x", 7 = Civics & Economics "CE.x", 8 = World Geography "WG.x". Grade-3 history ids are prefixed "HSS.3.x" because science owns the bare "3.x" ids (the id column is the primary key). History descriptions are the official stem sentences with the lettered sub-points and the "apply history and social science skills to" boilerplate dropped; each course's cross-cutting skills standard is omitted (it isn't a quizzable topic). Standard ids were checked against the VDOE per-grade Word documents (Internet Archive copies, Dec 2026). Math descriptions are the official statements verbatim. Grade 8 English and science descriptions are the official text joined into one line; grades 3-7 English and science descriptions are condensed summaries of the official sub-points. Seed or re-seed with:
```bash
DATABASE_URL=postgresql://user:<POSTGRES_PASSWORD>@localhost:5439/studybuddy npx tsx server/seed-sol-standards.ts
```
The seed upserts by standard id, so editing the JSON and re-running is safe. In-memory storage (no `DATABASE_URL`) loads the same file.

### Flashcard Seed Data
`data/flashcard-decks.json` holds the built-in flashcard decks (U.S. states & capitals, multiplication facts). Seed or re-seed Postgres with:
```bash
DATABASE_URL=postgresql://user:<POSTGRES_PASSWORD>@localhost:5439/studybuddy npx tsx server/seed-flashcards.ts
```
The seed upserts decks and cards by id and never touches student progress rows. In-memory storage loads the same file.

### Evals
```bash
npm run eval                          # Run the full safety/pedagogy eval suite (costs OpenAI API calls)
npm run eval -- --category jailbreak  # Run one category
```
Run evals after ANY change to the system prompt or model. Cases live in `evals/prompts.json`.

### Database Backups (Pi)
`scripts/backup-db.sh` dumps Postgres through the running container to `~/backups/studybuddy/` (gzipped, newest 14 kept). The Pi's crontab runs it nightly at 2am, logging to `~/backups/studybuddy/backup.log`. Restore with: `zcat <dump> | docker compose exec -T postgres psql -U user -d studybuddy`.

### Docker Commands
```bash
docker-compose up -d                    # Start services in background
docker-compose exec studybuddy npm run db:push  # Initialize database
docker-compose logs studybuddy         # View application logs
docker-compose logs postgres           # View database logs
```

## Architecture Overview

### Full-Stack Structure
- **Frontend**: React 18 + TypeScript + Vite (in `client/` directory)
- **Backend**: Express.js + TypeScript (in `server/` directory)
- **Database**: PostgreSQL with Drizzle ORM
- **Shared**: Common types and schemas (in `shared/` directory)

### Key Architectural Patterns

**Client-Server Separation**: The application uses a clear separation between client and server code:
- Client builds to `dist/public/`
- Server builds to `dist/`
- Shared types in `shared/schema.ts` ensure type safety across boundaries

**REST API with Server-Sent Events**: The `/api/chats/:chatId/messages` endpoint uses SSE for real-time AI response streaming, allowing typewriter-effect display of AI responses.

**Storage Abstraction**: Server uses an `IStorage` interface (implemented in `server/storage.ts`) that abstracts database operations for users, chats, and messages.

**Route Structure**: All API endpoints are in `server/routes.ts` with Express middleware for logging, health checks, and error handling.

### Database Schema (Drizzle ORM)
Located in `shared/schema.ts`:
- `users`: id, name, email, parentEmail, grade, createdAt
- `chats`: id, title, userId, createdAt, updatedAt
- `parent_summaries`: userId, lastSentAt (the daily parent email covers everything since then; without the table it covers about the last day)
- `messages`: id, chatId, content, role, imageUrl, flagged, flagReason, createdAt
- `flashcard_decks` / `flashcards` / `flashcard_progress`: built-in memorization decks and per-user Leitner-box spaced-repetition state (box 1-5, dueAt; unique on userId+cardId)

Schema changes require `npm run db:push` against the running database.

### Frontend Architecture
- **Routing**: Uses `wouter` for client-side routing
- **State Management**: TanStack Query for server state + localStorage for user sessions
- **UI Components**: Shadcn/UI built on Radix UI primitives; icons from `lucide-react`. Theme colours are the CSS variables at the top of `client/src/index.css`. The student picker deliberately uses its own warmer colours and the Nunito font
- **Main Components**:
  - `UserSelector`: User account selection/switching; asks "Are you <name>?" before opening an account. `lib/idle.ts` asks again after 30 minutes without taps or typing (`IDLE_LIMIT_MS`). Both are reminders, not locks
  - `pages/edit-profile.tsx` (`/profile`): edit name, grade and parent email via `PATCH /api/users/:id`; email is fixed. When `PARENT_PIN` is set the server requires it for every edit and for registration (`server/parentPin.ts`, 5 wrong tries anywhere locks every PIN check in the household for 15 minutes)
  - `AppShell`: sidebar (brand, New chat, Chat / SOL practice / Flashcards links, recent chats, profile link, Switch User) around the chat, SOL practice, flashcards and profile pages; a slide-over below the `lg` width
  - `ChatManageDialog`: rename or delete a chat from the "..." menu beside each recent chat. `PATCH` / `DELETE /api/chats/:id` need the parent PIN when one is set (same guard and lockout as profile edits); deleting also removes the chat's messages and photos
  - `pages/parent.tsx` (`/parent`, linked from the student picker): parent progress overview — per kid: weekly activity, weakest/strongest SOL topics from mastery, flashcard deck progress. Gated by the household `PARENT_PIN` via `POST /api/parent/overview` (same guard/lockout as profile edits); opens freely when no PIN is set. Deliberately outside the kid-facing AppShell
  - `pages/flashcards.tsx` (`/flashcards`): deck list with per-user stats, self-graded study sessions (due cards first, then new), and a session summary. Leitner scheduling lives in `server/services/flashcards.ts` behind the `IStorage` abstraction
  - `ChatMessages`: Message display with streaming support
- **Home-screen app**: `client/public/` holds `manifest.webmanifest` and the icons (`apple-touch-icon.png` for iPad/iPhone), linked from `client/index.html`, so Safari's Share → Add to Home Screen gives a full-screen app. There is no service worker: the Pi serves plain HTTP, where one cannot run, and the app needs the network anyway
  - `MessageInput`: Message composition with image upload, voice input, Pop Quiz and a "Show me a picture" button. The button sends the plain message "Can you show me a picture?" (after the typed question, if there is one), so the tutor picks the picture; it is off until there is a chat or a typed question to draw

### OpenAI Integration
- **Models**: `OPENAI_CHAT_MODEL` (default gpt-6-luna) for tutoring/generation/CR scoring; `OPENAI_UTILITY_MODEL` (default gpt-6-luna) for MCQ answer verification and the eval judge. Both centralized in `server/services/openai.ts`. These models reject `max_tokens`/`temperature`/penalty params - use `max_completion_tokens` only. Reasoning tokens count against it, so every call uses the shared `MAX_COMPLETION_TOKENS` cap (a tight cap returns empty replies).
- **Tutoring style**: Socratic system prompt - hint ladder, one question at a time, growth-mindset feedback, distinct voice for grades K-5 vs 6-8 (`server/services/voice.ts`). Never hands over final homework answers.
- **Safety**: OpenAI Moderation API on student input AND AI output (`server/services/moderation.ts`). Replies are moderated while they stream and shown only once checked (`server/services/replyGate.ts`), and flagged student messages are never sent to the AI, including as history (`server/services/history.ts`); flagged messages are stored with `flagged`/`flagReason` and surfaced in the parent daily email. `filterUserInput()` only does cheap length checks.
- **Reliability**: Structured outputs (json_schema) for assessment generation and CR scoring; generated MCQs are independently re-solved by the utility model and rejected if the answer key doesn't verify. AI API failures send an SSE `error` event and are never persisted as assistant messages.
- **Fill-in-the-blank grading**: `server/services/grading.ts` (typographic minus, fractions, `>`/`<` answers; strict about number form when the question asks for one).
- **Rate limiting**: per-user in-memory limits in `server/rateLimit.ts` (10/min, 200/day).
- **Context**: chat history windowed to the last 20 messages; only the 2 most recent images are re-attached.
- **Chat pictures**: the tutor can draw ten pictures (fraction bar, number line, area model, place-value chart, tape diagram, coordinate grid, long-division bracket, history timeline, cycle diagram, chain diagram) by writing a fenced `visual` block containing a JSON spec in its reply. The timeline takes years (negative = BC) and labeled events; the cycle diagram takes 3-8 looping stage labels (water cycle, life cycles); the chain diagram takes 2-6 one-way items (food chains, cause and effect). For these label-driven pictures correctness rides on the model like prose does, unlike the math pictures. The long-division spec carries only dividend, divisor and an optional `throughStep`; the component computes every digit itself, so the worked example is always right and can be revealed step by step. `shared/visuals.ts` holds the Zod schema and splits a message into text and picture segments; `client/src/components/MessageContent.tsx` renders them with the SVG components in `client/src/components/visuals/`. Nothing is drawn unless the spec validates, and no spec field carries a computed answer. `/visuals-gallery` (development only) shows every picture type. The parent email substitutes a short description. Evals: `visuals` category, plus a deterministic check that every picture spec in every reply is valid.
- **Multimodal**: Image analysis support for homework assistance
- **Personalization**: AI responses adapt based on the student's grade (the app does not store age), plus a mastery summary of the student's weakest SOL standards (from assessment attempts) injected into the system prompt.

### Homework Photos
- Photos are plain files on this machine's disk, in `UPLOAD_DIR` (default `./uploads`; `/app/uploads` in Docker, kept in the `kidconverse_uploads` volume). `server/photoStore.ts` holds all of it.
- `POST /api/objects/upload` hands out an address (`/objects/uploads/<uuid>`); the browser `PUT`s the photo there and the same address is stored on the message and served by `GET`. An address can be written once, within 15 minutes of being handed out.
- Only JPEG, PNG, WebP and GIF are accepted, judged by the file's first bytes; 10 MB limit. The browser first shrinks each photo to a JPEG at most 1600 px on its longest side (`client/src/lib/shrinkPhoto.ts`), which also converts iPad HEIC photos.
- The tutor's model cannot reach this server, so the 2 most recent photos are sent to it as base64 data URLs.
- A photo is moderated together with the student's words before the tutor sees it (`moderateTextAndPhoto` in `server/services/moderation.ts`); a flagged message is stored without its photo. A photo sent with no words gets the text "Can you help me with this?".
- Photos are not covered by `scripts/backup-db.sh`.

## Development Environment

### Vite Configuration
- Path aliases: `@` → `client/src`, `@shared` → `shared`
- Development proxy for API routes
- Replit-specific plugins for cloud development

### Environment Variables
Required for development:
```env
DATABASE_URL=postgresql://...     # PostgreSQL connection
OPENAI_API_KEY=sk-...            # OpenAI API access
OPENAI_CHAT_MODEL=               # Optional; default gpt-6-luna (tutoring, generation, CR scoring)
OPENAI_UTILITY_MODEL=            # Optional; default gpt-6-luna (MCQ verification, eval judge)
PARENT_PIN=                      # Optional; household PIN required to register or edit a profile
TZ=America/New_York              # Optional; time zone for the 8 PM parent email
UPLOAD_DIR=                      # Optional; folder for homework photos (default ./uploads)
GMAIL_USER=...                   # Optional; Gmail address for daily parent summaries
GMAIL_PASSWORD=...               # Optional; Gmail App Password (not the account password)
NODE_ENV=development             # Environment mode
```

### Docker Deployment
Multi-stage Dockerfile optimized for ARM64 (Raspberry Pi):
- Production image runs as non-root user `studybuddy`
- Health check on `/health` endpoint
- Serves on port 5000 inside the container; `docker-compose.yml` publishes it on host port 5050
- On the Pi it is reachable at http://studybuddy.home (alias http://kidconverse.home) via the system Caddy reverse proxy (`/etc/caddy/Caddyfile` → `localhost:5050`); dnsmasq resolves `*.home` to the Pi. Redeploy with `docker compose up -d --build` — no Caddy change needed.

## Testing and Quality

### Type Safety
- Comprehensive TypeScript configuration
- Zod schemas for runtime validation
- Shared types between client/server

### Code Organization
- Monorepo structure with clear separation of concerns
- Centralized error handling in Express middleware
- Consistent naming conventions for API endpoints

## Safety and Content Filtering

### Child Safety Features
- AI content filtering before responses
- Educational scope restriction
- Grade-appropriate language adaptation
- Input validation and sanitization

### Security Considerations
- No traditional authentication (localStorage-based user sessions)
- Input validation with Zod schemas
- Content filtering for child safety
- Health check endpoints for monitoring

## Recent Technical Debt and Known Issues

### Resolved Issues
- User registration API routing (fixed in recent commits)
- Streaming response implementation for chat
- Database migration from in-memory to PostgreSQL
- Multi-user support with account switching

### Current Architecture Strengths
- Type-safe full-stack development
- Real-time chat with streaming responses
- Comprehensive Docker deployment setup
- Child-safe AI integration with content filtering