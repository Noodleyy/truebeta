# UI: styling, components and accessibility

How the app is styled and how UI components are built. Decided in [Styling and component approach](https://github.com/Noodleyy/truebeta/issues/13). Every choice here must also pass the CSP in `docs/deployment.md`.

## Styling

- **Tailwind CSS 4** through `@tailwindcss/vite`. It compiles to a static CSS file, so it passes `style-src 'self'`. Its packages run no install scripts, so it works with `ignore-scripts=true` (ADR 0001).
- Define colours as **semantic tokens** in `@theme` (for example `surface`, `text-muted`, `accent`, `danger`), each with a light and a dark value. Components use only the tokens, never raw palette colours, so the theme can change in one place. The values, and how a Routine gets its colour: see `docs/colours.md`.
- Use `clsx` for conditional classes. Do not add `tailwind-merge` or `cva`: components in `src/ui/` have a small, fixed set of variants.
- `prettier-plugin-tailwindcss` sorts class names.
- Use React `style={{…}}` props only for values computed at runtime. They are allowed under the CSP.

## Dark mode

- The app follows the system setting (`prefers-color-scheme`, Tailwind's default `dark:` variant). There is no in-app toggle in v0.1.
- **Later**: an in-app toggle (system / light / dark) is wanted. The semantic tokens keep that change small. Watch out for the CSP: there is no inline script to set the theme before the first render.

## Font

The system font stack, with no font files. This is a placeholder: a different (self-hosted) font may come later.

## Layout

- Mobile first: base styles target the phone, and `min-width` breakpoints widen from there.
- On desktop, content sits in one centred column with a maximum width.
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

## Icons

`lucide-react`, imported icon by icon so the build only contains the icons we use. Decorative icons get `aria-hidden`. Icons carry the interface: actions and tabs have no visible word (`docs/screens.md`). Every icon-only control therefore needs an accessible name.

## Charts

- **Recharts 3** (SVG). Colours come from the theme tokens, so charts follow dark mode.
- Lazy-load the chart route or component (`React.lazy`), so Recharts (~100 kB gzip) does not slow down the first load.
- Every chart has a table view of the same data as its text alternative.
- What the progress chart shows: see `docs/screens.md`.

## Accessibility

- Target: **WCAG 2.2 level AA**.
- Respect `prefers-reduced-motion`: no non-essential animation when it is set.
- Do not convey information by colour alone, and meet AA contrast in both light and dark mode.
- How accessibility is tested: see `docs/testing.md`.
