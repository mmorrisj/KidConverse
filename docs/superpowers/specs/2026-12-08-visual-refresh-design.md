# Visual refresh: design

Date: 2026-12-08
Status: approved by the project owner

## Intent

The app's look dates from an older code generator: bright blue header, green
tutor bubbles, heavy rounded cards. The owner wants a sleeker, current look.
They chose between three mockups: direction A ("calm minimal") for the app,
with direction B's ("soft playful") account picker.

## Goals

- Every screen a student sees uses the new look.
- Nothing about behaviour, data, the API or the tutor changes.
- Works at desktop, iPad and phone widths, as today.

## Non-goals

- Starter chips under a reply, streaks, progress cards (new features).
- A dark theme (the app never turns one on today).
- Changing the math pictures beyond their accent colour.

## Anti-goals

- A regression in the chat flow, image upload, voice input, pop quiz or SOL
  practice caused by restyling.
- Text or controls too small or too low-contrast for a 4th grader.

## Approaches

1. Recolour only (change theme variables). Fast, but the layout stays, so
   it reads as the old app in new colours.
2. **Recolour and restyle each screen in place (chosen).** Update the theme
   variables, then rework each existing component's markup and classes.
3. Rebuild the screens from scratch. More risk for the same visual result.

## Design

- **Theme (A):** warm off-white page (#FAFAF8), sidebar #F3F2EE, near-black
  text (#1C1C1A), one blue accent (#3B5BDB), hairline borders (#E2DFD7),
  radius about 0.75rem. Inter stays. Set through the CSS variables in
  `client/src/index.css`, so shadcn components follow.
- **Layout:** the top `Navigation` bar is removed. A left sidebar holds the
  brand, New chat, links to Chat and SOL practice, recent chats (on the chat
  page), and at the bottom the student's name (link to `/profile`) and
  Switch User. On narrow screens the sidebar is a slide-over, as today.
- **Chat:** tutor replies sit on the page with a small accent mark and no
  bubble; student messages keep a soft grey bubble, right-aligned; content
  is a centred column (max about 720px). The composer is a floating card
  with photo, microphone and Pop Quiz inside it and a round send button.
  A small "Safe & monitored" pill replaces the footer badges.
- **Picker (B):** cream background (#FFF7EC), white cards with large round
  avatars and a soft drop edge, chunky purple (#6C4DF4) "Add new student"
  button, Nunito on this screen only.
- **Other screens:** register, Edit Profile, SOL practice, the pop-quiz
  picker and the identity prompts take A's styling.
- **Icons:** Font Awesome (a CDN stylesheet) is replaced with lucide-react,
  which the app already uses.

## Calls made by the designer

- Removing the top bar in favour of the sidebar.
- Replacing Font Awesome.
- Exact colours, radii and spacing (taken from the approved mockups).
- Order of work: theme and sidebar, chat, picker, forms, SOL practice, with
  screenshots to the owner after the chat screen.

## Checking it works

- `npm test`, `npm run check` (one known unrelated error), `npm run build`.
- Screenshots of each screen at 1280, 820 and 390 wide against a local
  database, compared with the mockups.
- A live chat with a streamed picture, a pop quiz, a profile edit and one
  SOL practice question, to confirm behaviour is unchanged.
- No eval run: no prompt changes.
