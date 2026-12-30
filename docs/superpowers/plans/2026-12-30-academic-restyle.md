# Quiet Academia Restyle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle KidConverse's UI (picker, sidebar, chat, SOL practice, flashcards) into a calm, academic look — navy/paper/brass palette, Source Serif 4 headings, open-book brand mark — with no behavior or layout changes.

**Architecture:** All color comes from the CSS theme variables at the top of `client/src/index.css`; component edits are Tailwind class changes only. The serif rides the existing `font-serif` Tailwind family, which already reads `var(--font-serif)`.

**Tech Stack:** React + Tailwind + shadcn (existing). New font: Source Serif 4 via the existing Google Fonts `<link>`.

**Spec:** `docs/superpowers/specs/2026-12-30-academic-restyle-design.md`

## Global Constraints

- No visible text changes anywhere (tests assert copy such as "StudyBuddy is thinking").
- No layout or behavior changes; class and theme-variable edits only.
- Palette (exact values, used everywhere):
  - Navy (primary/ink): `#1D3557`; darker pressed-shadow navy: `#14263E`
  - Paper background: `#FAF7F0`; sidebar paper: `#F4EFE6`; sidebar hover: `#EAE3D5`
  - Border/hairline: `#E3DCCC`
  - Brass accent: `#B08A3E` (rules only, never body text)
  - Navy wash (accent): `#E9EEF6`
- Subject rule colors (existing chart palette): Math `#0B7285`, Science `#2B8A3E`, Language Arts `#1D3557`, History `#E67700`, Health `#C2255C`.
- After every task: `npm run check` and `npm test` pass.

## Review Focus

- Offline PWA with no Google Fonts: headings must fall back legibly → covered by keeping `Georgia, serif` after Source Serif 4 in `--font-serif` (Task 1, no test possible).
- White text on navy student bubbles must survive the `--secondary` removal: the bubble switches to `bg-primary text-primary-foreground`, and the `<p>` inherits — Task 3's test asserts the bubble carries both classes.
- Markdown headings inside tutor replies are hardcoded `#1f2937`, which clashes with the warm palette → Task 3 changes them to `var(--foreground)`.
- The active-row brass rule must not shift layout → implemented as an inset box-shadow, not a border (Task 2); AppShell tests confirm rows still render and click.
- Picker "pressed" shadows reference the old purple (`#4B30C9`) and cream (`#EADFCB`); both must move to the new palette or the button halves clash (Task 4 covers every hex in the file).

---

### Task 1: Theme foundation — fonts and palette

**Files:**
- Modify: `client/index.html`, `client/src/index.css`

**Interfaces:**
- Produces: theme variables all later tasks consume via Tailwind (`bg-primary` = navy `#1D3557`, `bg-background` = paper, `font-serif` = Source Serif 4); no new names.

- [ ] **Step 1: Add Source Serif 4 to the Google Fonts link in `client/index.html`**

Change the `family=` list to add `Source+Serif+4:opsz,wght@8..60,600;8..60,700` alongside Inter and Nunito (one combined `css2` URL, as now).

- [ ] **Step 2: Update the theme variables in `client/src/index.css`**

In `:root`, set exactly:
- `--background: #FAF7F0`
- `--primary: #1D3557`, `--ring: #1D3557`, `--sidebar-primary: #1D3557`, `--sidebar-ring: #1D3557`
- `--accent: #E9EEF6`, `--accent-foreground: #1D3557`
- `--border: #E3DCCC`, `--input: #E3DCCC`, `--sidebar-border: #E3DCCC`
- `--sidebar: #F4EFE6`, `--sidebar-accent: #EAE3D5`
- `--chart-1: #1D3557`, `--visual-blue: #1D3557`
- `--font-serif: "Source Serif 4", Georgia, serif`

Leave `--secondary`, `--muted`, chart-2..5, and everything else unchanged.

- [ ] **Step 3: Retint the rich-message heading color**

In the `.rich-message-content h1..h6` rule, replace `color: #1f2937` with `color: var(--foreground)`.

- [ ] **Step 4: Verify**

Run: `npm run check && npm test`
Expected: both pass.

- [ ] **Step 5: Commit**

```bash
git add client/index.html client/src/index.css
git commit -m "Move the theme to a navy, paper and brass academic palette"
```

### Task 2: Sidebar brand and polish (AppShell)

**Files:**
- Modify: `client/src/components/AppShell.tsx`
- Test: `client/src/components/AppShell.test.tsx` (existing; must stay green)

**Interfaces:**
- Consumes: Task 1's theme variables.
- Produces: nothing new for later tasks.

- [ ] **Step 1: Replace the "S" box in `Brand`**

Swap the `S` div for a lucide `BookOpen` icon (`h-5 w-5 text-primary`, `aria-hidden`), no box behind it; set the "StudyBuddy" span to `font-serif text-base font-semibold tracking-tight`.

- [ ] **Step 2: Bookmark-ribbon active state**

Change `rowActive` to `bg-sidebar-accent font-medium text-foreground shadow-[inset_2px_0_0_#B08A3E]` (inset shadow so layout never shifts).

- [ ] **Step 3: Small-caps section label**

Change the "Recent chats" `h2` classes to `px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground`.

- [ ] **Step 4: Verify**

Run: `npm run check && npm test -- AppShell`
Expected: pass (tests click rows by text, which is unchanged).

- [ ] **Step 5: Commit**

```bash
git add client/src/components/AppShell.tsx
git commit -m "Give the sidebar an open-book wordmark and bookmark-ribbon active state"
```

### Task 3: Chat — tutor mark, serif greeting, navy student bubbles

**Files:**
- Modify: `client/src/components/chat/ChatMessages.tsx`
- Test: `client/src/components/chat/ChatMessages.test.tsx`

**Interfaces:**
- Consumes: Task 1's navy `--primary`.

- [ ] **Step 1: Write the failing test**

Add to `ChatMessages.test.tsx` (same render helpers as the existing tests):

```tsx
it("shows the student's message on a navy bubble", async () => {
  // render with one user message (role: "user") as the existing tests do
  const bubble = host.querySelector(".bg-primary.text-primary-foreground");
  expect(bubble?.textContent).toContain("my question");
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npm test -- ChatMessages`
Expected: the new test FAILS (bubble is `bg-secondary` today).

- [ ] **Step 3: Implement**

In `ChatMessages.tsx`:
- Both user bubbles (saved and pending): `bg-secondary` → `bg-primary text-primary-foreground`.
- `TutorMark`: replace the `S` box with `BookOpen` (`h-5 w-5 text-primary`, container `mt-1 flex h-6 w-6 shrink-0 items-center justify-center`, `aria-hidden` stays on the wrapper).
- `Greeting` `h1`: add `font-serif`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm run check && npm test -- ChatMessages`
Expected: PASS, including the three existing "StudyBuddy is thinking" tests.

- [ ] **Step 5: Commit**

```bash
git add client/src/components/chat/ChatMessages.tsx client/src/components/chat/ChatMessages.test.tsx
git commit -m "Set chat in the academic style: navy bubbles, book mark, serif greeting"
```

### Task 4: Student picker joins the palette

**Files:**
- Modify: `client/src/components/UserSelector.tsx`

**Interfaces:**
- Consumes: Task 1's palette; file keeps its hardcoded hexes (it deliberately has its own warmth) but they move to the shared family.

- [ ] **Step 1: Swap every hex in the file**

- `#FFF7EC` (both uses) → `#FAF7F0`
- `#6C4DF4` (spinner, button, focus rings) → `#1D3557`
- `#4B30C9` (button pressed shadow) → `#14263E`
- `#EADFCB` (card shadows, 3 uses) → `#E3DCCC`
- `#2B2140` (page text) → `#1D3557`
- `#6B6080` (3 uses, secondary text) → `#5C6B7A`
- `#FFEFD2` (avatar circle) → `#F4EFE6`

Layout, emoji avatars, Nunito (`font-display`), and all copy stay exactly as they are.

- [ ] **Step 2: Verify**

Run: `npm run check && npm test`
Expected: pass; `grep -c "6C4DF4\|FFF7EC\|4B30C9\|EADFCB\|2B2140\|6B6080\|FFEFD2" client/src/components/UserSelector.tsx` returns 0.

- [ ] **Step 3: Commit**

```bash
git add client/src/components/UserSelector.tsx
git commit -m "Bring the student picker into the navy and paper palette"
```

### Task 5: Worksheet headers — SOL practice, quiz topics, flashcards

**Files:**
- Modify: `client/src/components/QuizSelector.tsx`, `client/src/pages/sol-assessment.tsx`, `client/src/pages/flashcards.tsx`

**Interfaces:**
- Consumes: subject rule colors from Global Constraints.

- [ ] **Step 1: Subject top rules in `QuizSelector.tsx`**

Add a `color` field to each entry of `quizTopics` (Math `#0B7285`, Science `#2B8A3E`, Language Arts `#1D3557`, History `#E67700`, Health `#C2255C`) and render each topic card/button with `style={{ borderTopColor: topic.color }}` plus a `border-t-2` class; topic names get `font-serif`.

- [ ] **Step 2: Serif page and card titles**

- `flashcards.tsx`: the `h1` ("Flashcards") gets `font-serif`; each deck's `CardTitle` gets `font-serif`.
- `sol-assessment.tsx`: the page's top-level heading(s) and the `CardTitle` ("Question") get `font-serif`.

- [ ] **Step 3: Verify**

Run: `npm run check && npm test`
Expected: pass.

- [ ] **Step 4: Commit**

```bash
git add client/src/components/QuizSelector.tsx client/src/pages/sol-assessment.tsx client/src/pages/flashcards.tsx
git commit -m "Give practice and flashcards serif worksheet headers with subject rules"
```

### Task 6: Whole-app verification

**Files:** none (verification only)

- [ ] **Step 1: Full suite and build**

Run: `npm run check && npm test && npm run build`
Expected: all pass; build completes.

- [ ] **Step 2: Manual look (record per AGENTS.md)**

Serve the build (or `npm run dev`) and check each screen: picker, chat (greeting, a sent message, a tutor reply with markdown headings), sidebar active states on all three nav items, SOL practice topic cards, flashcards. Record what was checked in the final report; screenshots if a browser tool is available.

- [ ] **Step 3: Stray-color sweep**

Run: `grep -rn "3B5BDB\|6C4DF4\|FFF7EC" client/src --include=*.tsx --include=*.css --include=*.ts`
Expected: no hits (old indigo and purple fully retired).
