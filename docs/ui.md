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
- What is only widths, columns or hover is CSS (`lg:`). React asks `useDesktop` (`src/ui/useDesktop.ts`) only where the content differs, and never swaps a screen on it: crossing 1024 px keeps the screen mounted.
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
- **Reordering** (for example the Exercises of a Routine) uses React Aria `GridList` with `useDragAndDrop` and a visible drag handle (Lucide `grip-vertical`), so scrolling and dragging do not clash on touch. React Aria provides the keyboard and screen reader alternative, so there are no separate up/down buttons.
- Before any new UI library ships, check it against the CSP: it must not inject `<style>` elements. The Playwright CSP test proves this.

Keyboard shortcuts exist on the logging screen only (`docs/screens.md`). What a shortcut works on carries `data-shortcuts`; a new control gets it only when its own keys may be taken away.

## Hover

With a mouse, everything that can be clicked gets a pointer cursor and a small change of shade: 8% of its own text colour over it, so there is no new colour. One rule in `src/app/index.css` does it for links, buttons, `<summary>`, `<select>`, radios and checkboxes, so a new control needs nothing. A disabled one does not react. Nothing moves, and nothing is shown or reachable by hover only. It goes by the input device (`@media (hover: hover)`), not the width.

## Tooltips

Every button that shows only an icon at that moment tells its accessible name in a tooltip, at any width. A button with a word has none.

- `src/ui/Tooltipped.tsx` wraps the button. `Button`, `IconButton` and `IconLink` bring it, so a screen gets it by using them; any other icon-only control wraps itself in it.
- React Aria's tooltip, not the `title` attribute: after 500 ms under a mouse, at once when Tab or an arrow key moves the focus to the button, never on touch. Escape takes it away. Focus that the app or the browser places, such as on the Close button of a dialog that opens, shows none, so that one Escape still closes the dialog.
- It stands in the `<dialog>`, `<nav>` or `<main>` of its button, in the browser's top layer. Inside a dialog, the Escape that closes it leaves the dialog open.
- The handle that drags a row lets the mouse through to the row, so its tooltip shows on keyboard focus only.

## Icons

`lucide-react`, imported icon by icon so the build only contains the icons we use. Decorative icons get `aria-hidden`. Icons carry the interface: actions and tabs have no visible word, except where `docs/screens.md` gives one to the desktop layout. Every icon-only control therefore needs an accessible name.

## Charts

- **Recharts 3** (SVG). Colours come from the theme tokens, so charts follow dark mode.
- Lazy-load the chart route or component (`React.lazy`), so Recharts (~100 kB gzip) does not slow down the first load.
- Every chart has a table view of the same data as its text alternative.
- What the progress chart shows: see `docs/screens.md`.

## Accessibility

- Target: **WCAG 2.2 level AA**.
- Respect `prefers-reduced-motion`: no non-essential animation when it is set.
- Do not convey information by colour alone, and meet AA contrast in both Palettes, in light and dark.
- How accessibility is tested: see `docs/testing.md`.
