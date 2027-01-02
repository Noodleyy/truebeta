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

Both Firefox projects run without Firefox's bar for a link's address and without its own tooltips (`playwright.config.ts`). With them on, a CI runner's Firefox, after a screen changed under the mouse without a page load, sent what was hovered a `mouseout` as if the mouse had left the window: about 150 ms after the hover with the bar, about 550 ms with the tooltips. The hover did not come back by moving within the element. It did not happen in headless runs on Windows.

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

## Reordering

- A component test reorders with the buttons of the handle, by `moveToTop` in `src/test/reorder.ts`.
- A browser test drags with the mouse in steps, by `dragWithMouse` in `e2e/layout.ts`: a drag starts only after a few pixels, which Playwright's `dragTo` does in one move.
- Touch drags are in `e2e/reorder.spec.ts`, with real touch events sent through the Chrome DevTools Protocol, so they run in Mobile Chrome only. Dragging in Firefox on a phone is checked by hand.

## Movement

The whole suite runs with reduced motion, set in `playwright.config.ts`: that keeps it fast and reliable. A test that needs movement asks for it with `page.emulateMedia({ reducedMotion: 'no-preference' })`.

- Tests of the movement of the app go in one spec file per subject: screens, sheets, lists, logging, presses and sharing.
- Such a test checks **that the right movement started, and how it ended**: the right screen, focus, scroll position and data, and no copy left behind. In the desktop layout the right movement is the fade.
- It never checks durations, easing or frame rate, and never compares screenshots halfway.
- A test that acts halfway pauses the animations first and finishes them later, so that a slow machine cannot make it flaky.
- The axe scan does this itself: it switches to reduced motion, waits until every animation that has an end is finished, and puts the motion setting back. Finish what a test has paused before a scan, or the scan waits for it until the test times out.
- In jsdom the motion code is off, because the browser functions are missing. Do not fake them to test movement. Unit tests cover the logic that needs no browser, such as the direction of a navigation.
- **By hand, before a release that changes movement**: the user checks it on the Pixel 9 with gesture navigation, in the app installed by Chrome and by Firefox, on a preview deploy (`docs/development.md`). No Playwright browser shows Android's own back animation, or how smooth it is on a phone. A double animation or visible stutter blocks the release.

## Running Playwright locally

The full suite runs in CI only. Locally, run the specs your change affects, with 2 workers: `npm run e2e -- e2e/routines.spec.ts --workers=2`. The default is half the cores of the PC, and with several worktrees testing at once that makes tests time out.

- Affected are the specs that visit a screen you changed, or that use a helper you changed (`e2e/layout.ts`, `e2e/fixtures.ts`). When that is most of them, run a few and leave the rest to CI.
- Add `--project=firefox-desktop --project=mobile-chrome` for one browser per layout. Run another project only when the change is about that browser, and `desktop-chrome` for a `@touch` test, which runs nowhere else.

`playwright.config.ts` derives the port from the path of the checkout, so worktrees can run Playwright at the same time.

## Share links

- `src/data/shareLink.test.ts` covers the format: there and back, what stays behind, damage and nonsense, and the end of the last day. It opens the fixed sample link of each version (`docs/share-link.md`).
- `e2e/motion-share.spec.ts` covers how the card for sharing comes and goes, with movement on.
- `src/features/routine/share.test.tsx` covers the card, with a faked share menu: no Playwright browser has `navigator.share`.
- `src/features/shared/UpdateForLink.test.tsx` covers a link from a newer version with a faked service worker. `e2e/newer-link.spec.ts` opens one for real, in Chromium only: it builds the app a second time as a "newer" one and serves that as the update.
- `e2e/share.spec.ts` shares, copies, opens in a second browser without data and adds. `e2e/share-receive.spec.ts` opens a link during a Session and offline (Chromium only). A test that reads the clipboard stays out of WebKit, which gives the real clipboard of the PC; in Chromium it grants `clipboard-read` and `clipboard-write` first.
- `src/features/shared/iosInstall.test.tsx` covers receiving on an iPhone before the app is installed, and `e2e/install.spec.ts` scans the sheet, with the user agent of an iPhone in Chromium and Firefox.
- `src/features/routine/paste.test.tsx` and `e2e/paste.spec.ts` cover pasting a link.
- In jsdom compression works, but `Blob.stream()` does not exist: write to the stream directly.
- **By hand, before the v0.6.0 release**: sending through the share menu and WhatsApp on the Pixel 9, and pasting and movement there, on a preview deploy ([#117](https://github.com/Noodleyy/truebeta/issues/117), [#118](https://github.com/Noodleyy/truebeta/issues/118)).

## Plans and the Progress hint

The tests check what the athlete gets: which week it is, what is up next, what a Session starts with, what the hint says and what is stored afterwards. Never how a record is laid out.

- **Rules**: the pure functions of `src/data/`, against `fake-indexeddb`, one test file per subject beside them. `src/data/cycleMerge.test.ts` runs the table of `docs/export-format.md` both ways, phone into tablet and tablet into phone.
- **Screens**: component tests render the whole app at a URL, mostly the `plan*`, `advice` and `afterBreak` tests in `src/app/` and those in `src/features/plans/`. Their helpers are in `src/test/` (`cycles.ts`, `plans.ts`, `builtInPlans.ts`, `storedSessions.ts`).
- **Browser**: `e2e/plan*.spec.ts`, `find-plan`, `after-break`, `progress-hint*` and `progress-deload`. What takes weeks of training starts from a prepared Export file (`e2e/planFile.ts`, `e2e/hintFile.ts`).
- **Content**: `src/data/builtInPlans.test.ts` checks that a Built-in plan is whole. Its numbers are not repeated in a test, which would repeat a typing mistake too: compare them with the spec when they change.
- **Time**: every Vitest test runs in `Europe/Amsterdam`, set in `vite.config.ts`, a zone with daylight saving time. Rest days and the 14 days of a break are tested just before and after midnight and across the clock changes in March and October. The date is faked.
- **By hand, before the v0.7.0 release**: on the Pixel 9, on a preview deploy ([#165](https://github.com/Noodleyy/truebeta/issues/165)).

## Coverage

- One **global** threshold of 80% for statements, branches, functions and lines. No per-file thresholds and no automatic ratchet.
- Only Vitest tests count; end-to-end tests do not.
- Excluded: `src/app/main.tsx`, `src/domain-ui/routes.ts`, `*.d.ts` and type-only files, test files and test utilities, config files, generated code. Screen components are **not** excluded: component tests cover them.
- A `/* v8 ignore */` comment needs a reason on the same line, and review checks it.

## Writing meaningful tests

- Build test-first (the `tdd` skill).
- Test behaviour through the public interface. In component tests, query by role and label, the way a user finds things; never test implementation details.
- After an action, wait for each of its effects separately, also for something disappearing or getting the focus: one effect on screen does not mean the others are there.
- An effect can show before the app is done: a new Exercise is listed before its sheet closes, and a screen stands before its lists have loaded. Wait for the last thing the athlete waits for before the next step, above all before the clock jumps. A test that fails only on a busy PC does so every time when each database transaction starts some tens of milliseconds late (patch `IDBTransaction.prototype._start` of `fake-indexeddb` for the run, and raise `asyncUtilTimeout`).
- No snapshot tests.
- Test `src/data/` against `fake-indexeddb`, never by mocking Dexie. Each schema migration gets a test that feeds data in the old shape and checks the new one (ADR 0003).
- A test that only exists to raise the coverage number is not a meaningful test: cover behaviour, not lines.

## Accessibility

Target: WCAG 2.2 AA (see `docs/ui.md`). Decided in [Styling and component approach](https://github.com/Noodleyy/truebeta-archive/issues/13).

- **Automated in end-to-end tests**: `@axe-core/playwright` scans every screen an e2e test visits, in both light and dark colour scheme (`colorScheme` emulation) and in both Palettes (the other Palette for contrast only), when all movement has ended (see *Movement*). Any violation fails the test, and so CI.
- **Lint**: `eslint-plugin-jsx-a11y-x` with its recommended rules.
- **Component tests**: query by role and accessible name (see above). A control that cannot be found that way is an accessibility bug.
- **Manual, now and then**: keyboard only, 200% zoom, and a screen reader (NVDA with Firefox on desktop, TalkBack on Android). Automated checks catch only part of WCAG.
