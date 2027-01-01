# UI: styling, components and accessibility

How the app is styled and how UI components are built. Decided in [Styling and component approach](https://github.com/Noodleyy/truebeta-archive/issues/13). Every choice here must also pass the CSP in `docs/deployment.md`.

## Styling

- **Tailwind CSS 4** through `@tailwindcss/vite`. It compiles to a static CSS file, so it passes `style-src 'self'`. Its packages run no install scripts, so it works with `ignore-scripts=true` (ADR 0001).
- Define colours as **semantic tokens** in `@theme` (for example `surface`, `text-muted`, `accent`, `danger`), each with a light and a dark value per Palette. Components use only the tokens, never raw palette colours, so the theme can change in one place. The values, and how a Routine gets its colour: see `docs/colours.md`.
- Use `clsx` for conditional classes. Do not add `tailwind-merge` or `cva`: components in `src/ui/` have a small, fixed set of variants.
- `prettier-plugin-tailwindcss` sorts class names.
- Use React `style={{…}}` props only for values computed at runtime. They are allowed under the CSP.

## Palette and mode

- The choices and their values: see `docs/colours.md`.
- The mode sets `color-scheme` on `<html>`, so `light-dark()` in the tokens and the browser's own form controls follow it. Do not use Tailwind's `dark:` variant: it follows the phone, not the chosen mode.
- `public/appearance.js` sets the choice before the first paint: the CSP allows no inline script, and a module runs too late. `src/app/appearance.ts` takes over from there.

## Font

**Nunito** (variable, OFL-1.1), from `@fontsource-variable/nunito` and served by the app itself, never from another server. Only the latin and latin-ext subsets are declared (`src/app/index.css`): latin-ext because Exercise names are typed freely. Both are in the offline cache. The system font stack is the fallback. Digits are all equally wide, so a running number does not jiggle.

## Hold shape

Buttons, cards, fields and messages have the slightly irregular outline of a climbing hold. Chosen from a [prototype](https://github.com/Noodleyy/truebeta-archive/issues/104); the exact values are in `src/app/index.css`.

| Utility | Form | For |
| --- | --- | --- |
| `rounded-hold` | Percentages | Round and small things: Sets, days, Routine icons, small square icon buttons |
| `rounded-hold-wide` | Four fixed corners | Cards, fields, messages, and buttons with a word or stretched wide (`shape="wide"`) |
| `rounded-hold-sheet` | The top only | Sheets |
| `rounded-hold-panel` | Four fixed corners, wider | The sidebar, and sheets from 1024 px |
| `rounded-hold-surface` | Four fixed corners, wider | The content surface from 1024 px |

- The first two have three variants, given out by position (`nth-of-type`, and for `rounded-hold` the row of a list), never at random, so a shape stays the same while in use. An element that gets a sibling of its own tag before it while in use needs a box of its own. A button that gets a value, such as the Added weight, becomes wide with it.
- Something inside a shaped element takes `rounded-[inherit]`, such as a row link, so that its focus outline follows.
- The lists on Home, History and Progress give each item a card of its own. Other lists stay one card with dividing lines.
- The tab bar stays straight.

## Layout

- Mobile first: base styles target the phone, and `min-width` breakpoints widen from there.
- Desktop layout starts at 1024 px, Tailwind's `lg` (64rem). Below it the app is one centred column; what it shows from there: see `docs/screens.md`.
- A screen with a second column passes `aside` to `Screen` (20rem beside the column of 42rem), and `false` below 1024 px, so that its content stays mounted. `wideAside` makes it 24rem. It stands below the header; what lies above both columns goes in `above`. A `Sheet` inside `InPanel` is a section of that panel instead of a dialog, so one component serves both layouts.
- What is only widths, columns or hover is CSS (`lg:`). React asks `useDesktop` (`src/ui/useDesktop.ts`) only where the content differs, and never swaps a screen on it: crossing 1024 px keeps the screen mounted. `useShortPhone`, beside it, does the same for the short screen of logging (`docs/screens.md`).
- A screen that is a part of another, such as the summary beside History, takes its heading level and its document title from `PartContext` (`src/domain-ui/Screen.tsx`). The `<main>` is around the parts (`src/app/ListDetail.tsx`), so that neither part mounts anew at 1024 px.
- Desktop styles of a screen also need the frame around it (`in-data-frame:`), which the iOS install screen does not have.
- Touch targets are at least 44×44 CSS px.
- Use `rem` for type and spacing, so the user's font-size setting is respected.
- Use `env(safe-area-inset-*)` so content clears notches and system bars in the installed PWA.
- Navigation and the screens themselves: see `docs/screens.md`.

## Components

- **Native HTML first**: `<dialog>` with `showModal()` for dialogs, the Popover API for menus, and native `<select>`, inputs and `<details>`. The browser provides focus handling and semantics.
- **React Aria Components** is the one component library. Use it when a widget would otherwise need a lot of hand-written keyboard, focus or ARIA code. Do not add a second component library alongside it. Style it with Tailwind's `data-*` variants.
- Thin wrappers around both live in `src/ui/`. Screens use the wrappers, not the raw elements or library components.
- A card is `src/ui/Card.tsx` (`cardClass` where the component cannot wrap), never classes written out on a screen.
- **A setting that is on or off** uses `src/ui/Switch.tsx`: a native checkbox with the role `switch`, in a row with its label and an optional line of explanation, both of which turn it too. The side of the knob shows the state, so colour is not needed. The knob is a border, not a background, so it stays in forced colours. A row that is a card of its own gets `cardClass()` as `className`.
- **Reordering** (for example the Exercises of a Routine) uses `src/ui/ReorderList.tsx`, built on `@dnd-kit/core` and `@dnd-kit/sortable`. Decided in the [spec of v0.5.0](https://github.com/Noodleyy/truebeta/issues/62). React Aria's drag and drop did not work by touch in Firefox for Android.
  - Each row has a handle (Lucide `grip-vertical`), called "Move" and the name of the row. By touch only the handle drags, and only it has `touch-action: none`, so a swipe elsewhere scrolls. With a mouse the whole row drags. A drag starts after a few pixels, so that a click or a tap stays one.
  - A tap, a click or Enter on the handle opens "Move up" and "Move down" below the row, and closes them again, as does Escape, which then leaves a sheet around the list open. One row of a list has them open. They stay, with the focus, while the row moves; at an end of the list one is `aria-disabled`.
  - After each move a screen reader hears the new place, such as "Row, 2 of 5". There is no keyboard mode for dragging, and dnd-kit's own words for screen readers are not in the page.
  - While dragging, dnd-kit moves the rows, smoothly on a phone only. After a move with the buttons, the list animations (*Motion*) do. Never both.
- Before any new UI library ships, check it against the CSP: it must not inject `<style>` elements. The Playwright CSP test proves this.

Keyboard shortcuts exist on the logging screen only (`docs/screens.md`). What a shortcut works on carries `data-shortcuts`; a new control gets it only when its own keys may be taken away.

## Hover

With a mouse, everything that can be clicked gets a pointer cursor and a small change of shade: 8% of its own text colour over it, so there is no new colour. One rule in `src/app/index.css` does it for links, buttons, `<summary>`, `<select>`, radios and checkboxes, so a new control needs nothing. A disabled one does not react. Nothing moves on hover, and nothing is shown or reachable by hover only. It goes by the input device (`@media (hover: hover)`), not the width.

## Motion

What the athlete does gets a short, fitting movement. Large things move calmly, small things may bounce, and the app never makes the athlete wait for a movement. Decided in the [spec of v0.4.0](https://github.com/Noodleyy/truebeta/issues/33), which is still being built: a movement below may not be in the app yet.

**A press** is in `src/app/index.css`, like the hover shade, so a new control needs nothing. Two things mark an exception: a row of a list carries `data-press-row`, as `ListRow` and `ListLink` do, and gets the shade only; in a card of its own (`li.rounded-hold-wide`) the card shrinks instead. A wide button is told by `rounded-hold-wide` (*Hold shape*). A button stretched over all of its parent (`inset-0`) does not shrink either, and a closed `Disclosure` shrinks as a card. While pressed, quieter text is drawn in `text` and danger text leans to it, or they would be too faint under the shade.

It is made with View Transitions, Web Animations and CSS. No animation library, and no injected `<style>` (CSP).

### Levels

| Level | When | What happens |
| --- | --- | --- |
| `full` | Below 1024 px | Everything under *Values* |
| `fade` | From 1024 px | Fades of at most 150 ms, and the shade on a press. Nothing moves or changes size |
| `off` | Reduced motion, or the browser lacks a function that is needed, as jsdom does | Only the shade on a press |

The level follows a change of the setting or of the width at once. A browser without View Transitions only misses the movements made with them.

**Exceptions on desktop**, which were there before: the falling holds, the flash at the target of the Hold timer, and the sheen on the first Routine stay as they are. With reduced motion there are no holds and no flash, and the sheen stands still.

### Values

*Calm* is `cubic-bezier(0.2, 0, 0, 1)`. *Leaving* is `cubic-bezier(0.3, 0, 0.8, 0.15)`. *Spring* goes about 5% past its end: it is a CSS `linear()` of 41 points, evenly spaced over t from 0 to 1, of this damped spring:

```
decay = 5.5, damping = 0.7, speed = decay / damping × √(1 − damping²)
value(t) = 1 − e^(−decay·t) × (cos(speed·t) + decay / speed × sin(speed·t)), and value(1) = 1
```

| | Movement | Time, easing |
| --- | --- | --- |
| Open a screen | The new one slides in from the right over the old one, with a shadow; the old one moves 25% to the left and darkens to 70% | 300 ms calm |
| Go back | The reverse | 300 ms calm |
| Switch tab | Both move 2.5rem and fade; the new one comes in from its own side | 200 ms calm |
| Mark under the tab icon | Slides to the new tab | 200 ms, small bounce |
| Sheet opens | Slides up from the bottom edge; the backdrop fades in | 480 ms spring; backdrop 250 ms calm |
| Sheet closes | Slides down; the backdrop fades out | 200 ms leaving |
| Card for sharing opens | Spreads as a circle from the Share button and makes its room, pushing the editor down; its rows come in one after the other | Circle 420 ms calm; room 360 ms calm; a row 280 ms calm, 55 ms apart, the first after 90 ms |
| Card for sharing closes | The reverse, without the rows | 240 ms leaving |
| Hold timer opens and closes | Fades | 150 ms, also on desktop |
| Press | Shrinks: small buttons to 0.88, wide ones and cards to 0.96, plus a shade of 14% of the text colour | 80 ms down, 320 ms spring back |
| Press on a row in a shared card | The shade only | |
| Logged Set, and the check mark at the target of the Hold timer | Pops from 0.6 to full size | 480 ms spring |
| Next Set, and accepting or taking back a Progress hint | The number rolls up, the Rest timer grows in from 0.7, the rest glides | Glide 300 ms; number 150 ms out, 320 ms spring in; Rest timer 416 ms spring |
| Rest timer leaves, on Skip rest, on Close and when its Set is taken back | Shrinks to 0.7 and fades, the rest glides | 150 ms leaving; glide 300 ms calm |
| Next or previous Exercise | The name, the dose, the buttons below it, the number and the Sets slide 1.5rem from its side, the old and the new crossing over; the check button and the rest of the screen stay as they are; a new Rest timer grows in. Without waiting for the pop | 300 ms in, 200 ms out, calm; Rest timer 416 ms spring |
| List item added | Grows from 0.8 and fades in | 400 ms spring; fade 150 ms |
| List item removed | Shrinks to 0.8 and fades out | 150 ms |
| Rows make room for a dragged one | Move to their place | 200 ms calm |
| Other items, also after a reorder | Move to their place | 400 ms spring |
| Height of the list | Follows, so what is below moves along; never bounces | 250 ms calm |
| Undo message | Makes its own room, and gives it back | 250 ms in, 200 ms out |

Whole screens never bounce: that would show a strip of the old screen at the edge.

A new screen is held until the page has been quiet for 24 ms, at most 150 ms, because screens read the database after they render.

**No scrollbar with a new screen on a touch screen.** Firefox shows an overlay scrollbar whenever the height that can be scrolled changes, also without any scrolling: seen in desktop Firefox with overlay scrollbars and read in its source, and taken to be what made a tap on a tab blink in Firefox for Android. From a change of screen the page has a transparent `scrollbar-color` for 1.5 s (`src/app/screenTransitions.ts`, `screenTransitions.css`); after that the athlete's own scrolling shows the bar as before. Only with `pointer: coarse`: a mouse has a scrollbar that stays. A colour, not `scrollbar-width`, which would take the bar away and bring a new one, that shows itself.

### The shared module

`src/ui/motion.ts` and `src/ui/motion.css` hold what animations share. Every animation goes by the level from there, never by a media query of its own. Only the older animations named under *Levels* keep theirs.

| For | In TypeScript | In CSS |
| --- | --- | --- |
| The level | `motionLevel()`, asked right before the animation starts | `data-motion` on `<html>`; in class names `motion-full:` for what moves or changes size |
| The easings | `easings.calm`, `.leaving`, `.spring` | `var(--ease-calm)`, `var(--ease-leaving)`, `var(--ease-spring)`; also as `ease-calm` and so on |
| A pop | | `motion-full:animate-pop` |
| A change within a screen | `await transitionWithin(move, change)`, which resolves when the change is made | `data-move` on `<html>` is `move` while it runs |
| Sideways | The move `to-left` or `to-right`: the side that the new content comes from | |
| A screen change | `duringScreenChange(change)` marks it as running, `isScreenChanging()` reads that | |
| A View Transition of the router | `setMove(move)` before it, and what that returns after it; `pageSettled()` holds the new picture until the screen has its data | `data-move` |

- What comes or goes by itself, such as a sheet or a list item, does not animate while `isScreenChanging()`.
- For a new move, write its CSS under `:root[data-motion='full'][data-move='…']`, with its `view-transition-name`s. On the level `fade`, `motion.css` already makes every View Transition a fade of 150 ms.
- Do not turn off pointer events on `::view-transition`: in Firefox a tap then falls through to what lies underneath.

## Plans and the Progress hint

What they show is in `docs/screens.md`.

- A **Progress hint** is a dashed outline in the Routine colour around the button it belongs to and the one that accepts it.
- The **weeks of a Plan** are holds (`rounded-hold`) on a dashed line, every other one a little lower. The current week is filled with `accent`, the shown one has an outline.
- The card of what is up next has a border in the Routine colour, that of the advice one in `accent`.
- A Deload week is marked with a feather, and in a chart with an open dot.

## Tooltips

Every button that shows only an icon at that moment tells its accessible name in a tooltip, at any width. A button with a word has none.

- `src/ui/Tooltipped.tsx` wraps the button. `Button`, `IconButton` and `IconLink` bring it, so a screen gets it by using them; any other icon-only control wraps itself in it.
- React Aria's tooltip, not the `title` attribute: after 500 ms under a mouse, at once when Tab or an arrow key moves the focus to the button, never on touch. Escape takes it away. Focus that the app or the browser places, such as on the Close button of a dialog that opens, shows none, so that one Escape still closes the dialog.
- It stands in the `<dialog>`, `<nav>` or `<main>` of its button, in the browser's top layer. Inside a dialog, the Escape that closes it leaves the dialog open.
- The handle that drags a row has one like any button that shows only an icon.

## Icons

`lucide-react`, imported icon by icon so the build only contains the icons we use. Decorative icons get `aria-hidden`. Icons carry the interface: actions and tabs have no visible word, except where `docs/screens.md` gives one to the desktop layout. Every icon-only control therefore needs an accessible name.

## Charts

- **Recharts 3** (SVG). Colours come from the theme tokens, so charts follow dark mode.
- Lazy-load the chart route or component (`React.lazy`), so Recharts (~100 kB gzip) does not slow down the first load.
- Every chart has a table view of the same data as its text alternative.
- What the progress chart shows: see `docs/screens.md`.

## Accessibility

- Target: **WCAG 2.2 level AA**.
- Respect `prefers-reduced-motion`: nothing moves when it is set (see *Motion*).
- Do not convey information by colour alone, and meet AA contrast in both Palettes, in light and dark.
- How accessibility is tested: see `docs/testing.md`.
