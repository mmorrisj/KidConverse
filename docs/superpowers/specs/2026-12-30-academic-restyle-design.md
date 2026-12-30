# Quiet academia restyle — design

Date: 2026-12-30. Approved by Michael in conversation.

## Intent

The app's inside screens (everything past the student picker) read as plain —
a generic shadcn app. Make the app feel like a well-made study tool: polished
and academic, not playful. Typography, color, and finish only.

## Goals / non-goals / anti-goals

- **Goals**: cohesive academic look across picker, sidebar, chat, SOL
  practice, flashcards; the picker and the inside finally share one palette.
- **Non-goals**: no layout restructuring, no new features, no behavior
  changes, no dark mode.
- **Anti-goals**: anything loud or bouncy that distracts a kid mid-problem;
  breaking existing component tests; hurting readability for K-8.

## The look

- **Type**: Source Serif 4 (Google Fonts, added to the existing `<link>`) for
  headings, wordmark, chat greeting. Inter stays for body/UI. Nunito stays on
  the picker.
- **Palette**: primary moves from bright indigo (#3B5BDB) to deep oxford
  navy; background warms slightly toward paper; muted brass as a sparing
  accent (active-nav left rule, flashcard fronts). Theme lives in the CSS
  variables at the top of `client/src/index.css`.
- **Brand**: the "S" squares (sidebar `Brand`, chat `TutorMark`) become an
  open-book icon (lucide `BookOpen`) in navy; "StudyBuddy" set in the serif.
- **Sidebar** (`AppShell.tsx`): paper tone, small-caps letterspaced "Recent
  chats" label, hairline borders, active item = navy wash + thin brass left
  rule (bookmark ribbon).
- **Chat**: student bubbles navy; tutor replies stay on white hairline-border
  cards; empty-chat greeting in the serif.
- **SOL practice & flashcards**: serif card titles with a thin
  subject-colored top rule using the existing `--chart-*` colors.
- **Picker** (builder's call, approved as stated): layout, emoji avatars and
  friendliness kept; purple (#6C4DF4) swapped for the navy; shares the paper
  background.

## Approaches considered

1. Carry the playful picker style into the whole app — ruled out by Michael
   ("make it more academic").
2. Full redesign with new layouts/components — too much risk to tested
   behavior for a cosmetic complaint.
3. **Picked**: restyle through the theme variables in `index.css` plus
   targeted class edits in ~8 components.

## Constraints

- Existing tests (`npm test`) stay green; AppShell/ChatMessages tests assert
  text and structure, so visible text must not change.
- Fonts load from Google Fonts as today (`client/index.html`).
- WCAG-ish contrast for body text on all new color pairs.

## Left to the builder

Exact hex values for navy/paper/brass (validated for contrast), spacing and
radius tweaks, and which of the chart colors maps to which subject rule.
