# Testing

How this repo tests. Decided in [Testing stack and coverage rules](https://github.com/Noodleyy/truebeta-archive/issues/10).

## Tools

- **Unit and component tests**: Vitest with jsdom, `@testing-library/react`, `@testing-library/user-event`, and `fake-indexeddb` for anything that touches Dexie.
- **End-to-end tests**: Playwright, run against the production build (`vite build` + `vite preview`), because the service worker only exists in the build.
- **Coverage**: `@vitest/coverage-v8`.
- **Lint and format**: ESLint (flat config) with type-aware `typescript-eslint` rules and `eslint-plugin-react-hooks` including the React Compiler rules; Prettier for formatting; Knip for undeclared (phantom) and unused dependencies, files and exports. `tsc --noEmit` type-checks, because Vite only strips types.

## Where tests live

- Unit and component tests sit next to the code they test: `Foo.tsx` + `Foo.test.tsx`.
- Tests of the deploy tools sit next to them in `hosting/`. They are outside the coverage gate, which is about the app.
- End-to-end tests live in `e2e/` at the repo root as `*.spec.ts`.

## Playwright projects

| Project | Device | Runs |
| --- | --- | --- |
| Firefox desktop | Desktop Firefox | Full suite |
| Firefox narrow | Firefox at 390×844 (no touch: Playwright cannot emulate mobile Firefox) | Full suite |
| Mobile Chrome | Chromium, Pixel emulation | Full suite plus offline/PWA tests |
| Mobile Safari | WebKit, iPhone emulation | Smoke tests only: the tabs, and start a Routine, log a Session, see it in the history |
| Desktop Chrome | Desktop Chrome | The same smoke tests, in the desktop layout, and the touch tests |
| Desktop Safari | Desktop Safari | The same smoke tests, in the desktop layout |

## Two layouts

From 1024 px the app has the desktop layout (`docs/screens.md`), so Firefox desktop, Desktop Chrome and Desktop Safari get it and the other three projects the mobile one.

- There is one set of specs for both. The steps that differ per layout are helpers in `e2e/layout.ts`.
- In the Routine editor a sheet of the phone layout is a part of the panel (region "Editing"), so the component test steps look for either.
- What only the desktop layout has goes in `e2e/desktop-*.spec.ts`, which the mobile projects skip. CSS (widths, columns, hover) is tested there alone. So are tooltips under a mouse and on touch: `e2e/desktop-tooltips.spec.ts`, whose smoke test opens one under the CSP.
- `e2e/desktop-boundary.spec.ts` crosses 1024 px and back with things typed, open and running. A change that adds such state adds its case.
- In the desktop layout, find what stands beside a list by its level 2 heading: the list has the level 1.
- A test of a touch screen at desktop width is tagged `@touch` and runs in Desktop Chrome only, with `hasTouch` and `isMobile`: that gives `hover: none` and `pointer: coarse`.
- A component test that hovers moves the pointer from elsewhere first (`user.hover(document.body)`): React Aria only then knows it is a mouse.
- In component tests jsdom is a phone; `renderApp(path, { desktop: true })` asks for the desktop layout, and returns `resize` to cross 1024 px.

Offline/PWA tests (precache, opening offline, data surviving a reload) run only in Chromium, the only Playwright browser with full service worker support. Playwright's WebKit is not real iOS Safari: the 7-day storage limit, Home Screen install and `persist()` cannot be tested there. Manual testing on a real iOS device is parked: there is no device to test on.

## Running Playwright locally

The full suite runs in CI only. Locally, run the specs your change affects, with 2 workers: `npm run e2e -- e2e/routines.spec.ts --workers=2`. The default is half the cores of the PC, and with several worktrees testing at once that makes tests time out.

- Affected are the specs that visit a screen you changed, or that use a helper you changed (`e2e/layout.ts`, `e2e/fixtures.ts`). When that is most of them, run a few and leave the rest to CI.
- Add `--project=firefox-desktop --project=mobile-chrome` for one browser per layout. Run another project only when the change is about that browser, and `desktop-chrome` for a `@touch` test, which runs nowhere else.

`playwright.config.ts` derives the port from the path of the checkout, so worktrees can run Playwright at the same time.

## Coverage

- One **global** threshold of 80% for statements, branches, functions and lines. No per-file thresholds and no automatic ratchet.
- Only Vitest tests count; end-to-end tests do not.
- Excluded: `src/app/main.tsx`, `src/domain-ui/routes.ts`, `*.d.ts` and type-only files, test files and test utilities, config files, generated code. Screen components are **not** excluded: component tests cover them.
- A `/* v8 ignore */` comment needs a reason on the same line, and review checks it.

## Writing meaningful tests

- Build test-first (the `tdd` skill).
- Test behaviour through the public interface. In component tests, query by role and label, the way a user finds things; never test implementation details.
- After an action, wait for each of its effects separately, also for something disappearing or getting the focus: one effect on screen does not mean the others are there.
- No snapshot tests.
- Test `src/data/` against `fake-indexeddb`, never by mocking Dexie. Each schema migration gets a test that feeds data in the old shape and checks the new one (ADR 0003).
- A test that only exists to raise the coverage number is not a meaningful test: cover behaviour, not lines.

## Accessibility

Target: WCAG 2.2 AA (see `docs/ui.md`). Decided in [Styling and component approach](https://github.com/Noodleyy/truebeta-archive/issues/13).

- **Automated in end-to-end tests**: `@axe-core/playwright` scans every screen an e2e test visits, in both light and dark colour scheme (`colorScheme` emulation) and in both Palettes (the other Palette for contrast only). Any violation fails the test, and so CI.
- **Lint**: `eslint-plugin-jsx-a11y-x` with its recommended rules.
- **Component tests**: query by role and accessible name (see above). A control that cannot be found that way is an accessibility bug.
- **Manual, now and then**: keyboard only, 200% zoom, and a screen reader (NVDA with Firefox on desktop, TalkBack on Android). Automated checks catch only part of WCAG.
