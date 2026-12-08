# Visual Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle every screen of StudyBuddy to the approved "A" look, with the "B" look on the student picker, without changing behaviour.

**Architecture:** Theme values live in the CSS variables in `client/src/index.css`, so shadcn components pick them up without edits. One new `AppShell` component (sidebar + main area) replaces the top `Navigation` bar on the chat, SOL practice and profile pages. Screens are restyled one at a time; no server code changes.

**Tech Stack:** React 18, Tailwind, shadcn/Radix, lucide-react, Vitest + Testing Library, Playwright for screenshots.

**Spec:** `docs/superpowers/specs/2026-12-08-visual-refresh-design.md`

## Global Constraints

- Colours: page `#FAFAF8`, sidebar `#F3F2EE`, text `#1C1C1A`, accent `#3B5BDB`, borders `#E2DFD7`. Radius `0.75rem`. Font Inter.
- Picker only: background `#FFF7EC`, button `#6C4DF4`, font Nunito.
- No Font Awesome: every icon is a lucide-react component, and the CDN import is removed.
- No behaviour change: same routes, same API calls, same element ids (`parent-pin`), same button labels that the e2e scripts and tests rely on ("Yes, that's me!", "Switch User").
- No prompt or server change, so no eval run.
- Dark theme is out of scope; remove the unused `.dark` block rather than restyle it.
- Tap targets stay at least 44px on touch screens.

## Review Focus

1. A long student name or chat title must truncate in the sidebar, not push the layout wider.
2. At 390px wide the sidebar must be closed by default and the composer buttons must fit on one row.
3. On an iPad (820px) with the keyboard open the composer must stay visible (keep `h-dvh` and the iOS rules in `index.css`).
4. Keyboard users must be able to reach and close the slide-over sidebar (Escape closes it; the menu button has an accessible name).
5. A wide math picture or table inside a tutor reply must scroll inside the 720px column, not overflow the page.

Tests for 1, 2 (default closed) and 4 go in Task 2. Items 3 and 5 are checked by screenshot in Task 8.

---

### Task 1: Theme tokens

**Files:** Modify `client/src/index.css`, `tailwind.config.ts`, `client/index.html`.

- [ ] Replace the `:root` values with the Global Constraints colours (`--background`, `--foreground`, `--card: #fff`, `--primary: #3B5BDB`, `--muted: #F3F2EE`, `--muted-foreground: #6B6A65`, `--accent: #EEF1FD`, `--accent-foreground: #3B5BDB`, `--border`/`--input: #E2DFD7`, `--ring: #3B5BDB`, `--sidebar: #F3F2EE`, `--radius: 0.75rem`). Add real, soft shadows. Delete the `.dark` block and the Font Awesome `@import` (done last, in Task 7, if icons remain).
- [ ] Keep `study-blue` as an alias of the accent so untouched screens stay consistent while the work is in progress; remove the alias in Task 7 when nothing uses it.
- [ ] Fix `sidebar.DEFAULT` in `tailwind.config.ts` (it points at an undefined `--sidebar-background`). Add `fontFamily.display: ["Nunito", ...]`.
- [ ] Load Inter and Nunito with `<link rel="preconnect">` + stylesheet in `client/index.html` instead of CSS `@import`; add `<title>StudyBuddy</title>`.
- [ ] Run `npm test` and `npm run build`. Commit.

### Task 2: AppShell with sidebar

**Files:** Create `client/src/components/AppShell.tsx`, `client/src/components/AppShell.test.tsx`. Delete `client/src/components/Navigation.tsx`, `client/src/components/chat/ChatSidebar.tsx`. Modify `client/src/pages/chat.tsx`, `sol-assessment.tsx`, `edit-profile.tsx`.

**Interfaces — Produces:**

```tsx
interface AppShellProps {
  currentUser: User;
  onLogout: () => void;
  title?: string;                 // shown in the top strip on narrow screens
  onNewChat?: () => void;         // omitted: "New chat" is a link to "/"
  chats?: Chat[];                 // omitted: no recent-chats list
  selectedChatId?: string | null;
  onSelectChat?: (id: string) => void;
  children: React.ReactNode;
}
export function AppShell(props: AppShellProps): JSX.Element
```

- [ ] Write failing tests: renders links "Chat" (`/`), "SOL practice" (`/sol-assessment`), the student's name linking to `/profile`, and a "Switch User" button that calls `onLogout`; the slide-over is closed by default, opens from the button named "Open menu", and closes on Escape; a 60-character name has the `truncate` class; recent chats render and clicking one calls `onSelectChat`.
- [ ] Implement. Desktop (`lg`): fixed 260px sidebar on `#F3F2EE`. Narrower: a top strip with the menu button and title, and the same sidebar as a slide-over (Radix `Sheet`, which gives focus trap and Escape). Selecting a chat or link closes the slide-over.
- [ ] Use it in the three pages; chat keeps owning its chat list state.
- [ ] `npm test`, `npm run check`. Commit.

### Task 3: Chat screen

**Files:** Modify `client/src/pages/chat.tsx`, `client/src/components/chat/ChatMessages.tsx`, `client/src/components/chat/MessageInput.tsx`, `client/src/components/QuizSelector.tsx`, `client/src/index.css` (message typography).

- [ ] Messages in a centred column, `max-w-[720px]`. Tutor: small accent mark, no bubble. Student: soft grey bubble (`#EFEEE9`), right-aligned, `max-w-[80%]`. Timestamps removed from view except as `title` on the message.
- [ ] Empty state: one greeting line with the student's first name, no icon grid.
- [ ] Composer: one floating white card (border, soft shadow, radius 1rem) holding the textarea on top and a row with photo, mic, Pop Quiz on the left and a round accent send button on the right. Below it a single small "Safe & monitored" line. Drop the other footer badges and the unused delete-chat button.
- [ ] Wide content inside a reply scrolls horizontally (`overflow-x-auto` on tables, `pre`, `.visual-block`).
- [ ] Start the app, take screenshots at 1280, 820 and 390 wide, and send them to the user. Commit.

### Task 4: Picker (B style)

**Files:** Modify `client/src/components/UserSelector.tsx`.

- [ ] Background `#FFF7EC`, `font-display`. White cards with a large round avatar and a solid offset edge (`box-shadow: 0 6px 0 #EADFCB`), pressing in on tap. "Add new student" as a chunky `#6C4DF4` button with the same edge. Same handlers and the same dialog. Commit.

### Task 5: Forms and prompts

**Files:** Modify `client/src/pages/register.tsx`, `edit-profile.tsx`, `client/src/components/IdentityCheckDialog.tsx`, `ParentPinField.tsx`, `client/src/pages/not-found.tsx`.

- [ ] Register: centred white card on the page background, plain labels, accent button; no gradient header or icons. Edit Profile: same card inside `AppShell`. Not-found: child-friendly copy ("We can't find that page") with a link home. Commit.

### Task 6: SOL practice

**Files:** Modify `client/src/pages/sol-assessment.tsx`.

- [ ] Heading "SOL practice" in body text colour, cards on white with the new border, review queue card in a soft amber that fits the palette, answer options as full-width tappable rows with an accent selected state. No logic changes. Commit.

### Task 7: Remove leftovers

- [ ] `grep -rn "fa-\|fas \|study-\|chat-bg\|user-msg\|ai-msg" client/src` returns nothing outside `components/ui`. Remove the Font Awesome import, the custom colour utilities and their Tailwind entries, the Replit banner script. Update the Frontend Architecture section of `CLAUDE.md` (`AppShell` replaces `Navigation`/`ChatSidebar`). Commit.

### Task 8: Verify

- [ ] `npm test`, `npm run check` (only the known `seed-sol-standards.ts` error), `npm run build`.
- [ ] With the local database and dev server: screenshots of every screen at 1280, 820, 390; send a chat message and see a streamed reply with a picture; start a pop quiz; edit the profile with the PIN; answer one SOL practice question; idle prompt and picker prompt still appear.
- [ ] Push, open a draft PR.
