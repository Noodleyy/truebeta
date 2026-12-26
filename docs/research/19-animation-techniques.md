# View Transitions, Motion or plain CSS (#19)

Researched 2026-12-26. Versions: react / react-dom 19.3.1, react-router 8.5.5, motion 15.0.3, react-aria-components 1.23.0, dexie-react-hooks 4.4.0, @mdn/browser-compat-data (BCD) 8.1.14. Current browsers per BCD: Chrome Android 159, Firefox Android 162, iOS Safari 27.3.

Marks: **[V]** verified in a primary source or a test, **[I]** inferred, **[U]** unknown.

**The test**: a throwaway app outside the repo (React 19.3.1, React Router 8.5.5, Motion 15.0.3, production build, `style-src 'self'`) in Playwright's desktop builds: Chromium 160, Firefox 162, WebKit 27.2. It counted `startViewTransition` calls, CSP violations and clicks. It was not run on a phone, and it did not judge how anything looks.

## Recommendation

Prototype the built-in route first, on the Pixel 9, with no new dependency:

1. **Screens and tabs**: React Router's `viewTransition` option (not React's `<ViewTransition>`), with the direction from route depth.
2. **Android back gesture** on top of it: whether two animations run, in the installed app in Chrome and in Firefox. This is the largest unknown.
3. **Sheets**: CSS for entry, `element.animate()` for exit. **Press feedback**: plain CSS.
4. **Lists** last. This is where the built-in route most likely falls short (see below) and a library, or a small FLIP helper on `element.animate()`, comes in.

## View Transitions

### Support [V]

| BCD feature | Chrome Android | Firefox Android | iOS Safari |
| --- | --- | --- | --- |
| `document.startViewTransition`, `view-transition-name` | 111 | 144 | 18 |
| `view-transition-class` | 125 | 144 | 18.2 |
| Transition types, `:active-view-transition-type()` | 125 | 147 | 18.2 |
| `popstate.hasUAVisualTransition` | 118 | 149 | 18 |

Sources: [BCD](https://github.com/mdn/browser-compat-data), [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Document/startViewTransition).

Without support, both React Router and React update the page with no animation [V: [router docs](https://reactrouter.com/how-to/view-transitions), source `lib/components.js`].

### React Router 8.5.5 has two ways

| | `viewTransition` on `Link` / `navigate()` | React `<ViewTransition>` |
| --- | --- | --- |
| Status | Works; the router docs call it deprecated | Recommended by the [router docs](https://reactrouter.com/how-to/view-transitions); stable since [React 19.3](https://react.dev/blog/2026/09/09/react-19-3) |
| Push | animates [V test] | animates [V test] |
| Browser back and forward | **animates** [V test] | **does not animate** [V test, all three engines] |
| Direction | set it yourself | `addTransitionType` |

- **React's component skips `popstate`** so that scroll restoration stays synchronous ([docs](https://react.dev/reference/react/ViewTransition)). The docs' fix is a router on the Navigation API; React Router 8.5.5 listens to `popstate` (`lib/router/history.js`). This rules it out here, as back must reverse the animation.
- **The router option** remembers which pairs of paths were navigated with `viewTransition` (kept in `sessionStorage`) and replays those on POP (`lib/router/router.js`) [V source]. So every `Link` and `navigate()` must opt in; after a plain one, back does not animate either [V test]. It needs `RouterProvider` from `react-router/dom`, which the app uses.
- **Forward or back**: the app's Back button is a `Link` that pushes (`src/domain-ui/Screen.tsx`), so the history action does not tell. Derive it from route depth and tab order. A `router.subscribe` added before `RouterProvider` mounts runs before `startViewTransition`, so it can set an attribute on `<html>` for the CSS [V test]. The router passes no transition types (`lib/components.js`).
- With React's component, a type reached the transition when `navigate()` was wrapped in `startTransition` with `addTransitionType` [V test]. Calling it in a `Link`'s `onClick` or in a `router.subscribe` did not [V test].

### Taps, dialogs, tab bar

- **Taps during a transition**: with the router option and default CSS, the click was lost [V test]. With `:root { view-transition-name: none }` and `::view-transition { pointer-events: none }` it arrived in all three engines (Chromium needed both) [V test]. Captured elements themselves do not take hits ([spec](https://drafts.csswg.org/css-view-transitions-1/)), so a tap on the moving screen is still lost [I]. React's component let the click through by default [V test].
- **A second navigation** skips the running transition; the DOM update still happens ([spec](https://drafts.csswg.org/css-view-transitions-1/), [Chrome docs](https://developer.chrome.com/docs/web-platform/view-transitions/same-document)) [V].
- **`<dialog>`**: the transition is painted above the top layer ([spec](https://drafts.csswg.org/css-view-transitions-1/)) [V]. An open sheet is part of the root snapshot unless it has its own name [I]; with the root not captured, how it behaves is [U].
- **Sticky tab bar**: in the root snapshot it would move with the page. Give the screen and the tab bar each a `view-transition-name`, so that only the screen slides [I, the [Chrome docs](https://developer.chrome.com/docs/web-platform/view-transitions/same-document) do this for a header]. Scrolled pages under a sticky bar: [U], try it.
- **Data that loads late**: screens read Dexie after mounting. The new view is live, so content can appear during the slide [I].
- **Reduced motion** is not automatic; use a media query ([router docs](https://reactrouter.com/how-to/view-transitions)) [V].

### Lists

`dexie-react-hooks` re-renders through `useReducer` and `useState`, not a React Transition [V package source]. `<ViewTransition>` only reacts to Transitions, Suspense and deferred values ([docs](https://react.dev/reference/react/ViewTransition)), so added, removed or reordered items from the database would not animate [I]. Calling `document.startViewTransition` by hand needs the moment the query result renders, which the writer does not control [I].

**Could rule it out**: Android back running two animations; the look on the Pixel 9; list items; reliance on a router API marked deprecated.

## Motion 15.0.3

- **Routes**: `AnimatePresence` goes around a keyed `motion.div` holding `useOutlet()`, in the shell; the data router stays as it is [V test]. The leaving screen keeps its route element but reads the **new** `useLocation()` [V test]. Screens that depend on the location need care.
- **Layout**: in `sync` mode both screens are in the document at once, so they must be stacked (for example one grid cell); `wait` mode runs one after the other ([docs](https://motion.dev/docs/react-animate-presence)) [V]. Leaving elements get `inert` (source `PopChild.mjs`) [V].
- **Back** animates like any other change, since it only follows the rendered key [V test: no error; [I] for the look]. Direction is again yours.
- **CSP**:
  - `AnimatePresence mode="popLayout"` injects a `<style>` element: **violates `style-src 'self'`** [V test, source `framer-motion/dist/es/components/AnimatePresence/PopChild.mjs`]. It takes a nonce only, which this app cannot have. Do not use it.
  - `AnimateView` and `animateView` also create `<style>` elements [V source: `use-reset-view-transitions.mjs`, `motion-dom/dist/es/view/utils/css.mjs`].
  - `sync` and `wait` raised no violation [V test]. Layout animations, `Reorder` and gestures had no `<style>` call in a source search [I, not tested under CSP].
- **Reduced motion**: `<MotionConfig reducedMotion="user">` stops transform and layout animations, not opacity ([docs](https://motion.dev/docs/react-accessibility)) [V].
- **Size**, gzip -9, React excluded, measured with esbuild 0.28.2 [V]:

  | Imports | kB |
  | --- | --- |
  | `LazyMotion`, `m.div`, `AnimatePresence`, no features | 10.0 |
  | the same with `domAnimation` (exit, variants, tap) | 40.3 |
  | the same with `domMax` (adds layout and drag) | 57.6 |
  | `motion`, `AnimatePresence` | 59.2 |

  The [docs](https://motion.dev/docs/react-reduce-bundle-size) quote smaller figures (about 5 kB, +24, +38, 33). List reordering needs layout animations, so `domMax`. Features can be loaded lazily.
- **React 19**: in its peer dependencies; ran on 19.3.1 [V]. **React Compiler**: the package ships prebuilt, so the compiler does not process it [I]; app code using `motion` under the compiler was not tested [U].
- **With React Aria**: collection items take a `render` prop to swap in a `motion.div` (RAC types) [V]. Exit and layout animation inside a `GridList` with drag and drop: [U].

**Could rule it out**: size; no `popLayout`; the stale location in the leaving screen; focus and screen readers with two screens mounted; React Aria lists not cooperating. The back gesture problem is the same as above.

## Plain CSS and WAAPI

| BCD feature | Chrome Android | Firefox Android | iOS Safari |
| --- | --- | --- | --- |
| `@starting-style` | 117 | 129 | 17.5 |
| `display` transition with `allow-discrete` | 117 | **no** | 18 |
| `overlay` | 117 | **no** | **no** |
| `interpolate-size` | 129 | no | no |

- **Sheet entry**: `dialog[open]` with `@starting-style` (Tailwind `starting:`), or keyframes ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@starting-style)) [V].
- **Sheet exit**: CSS alone needs `display` and `overlay` transitions, so not in Firefox Android [V BCD]. And `Sheet` is closed by unmounting it, which cancels any exit ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@starting-style)) [V]. So play the exit first (`element.animate()`, allowed under the CSP, then `onClose`) [I]. Escape and Android back close the dialog natively; they need the `cancel` event to animate, and whether it can always be prevented is [U].
- **List add**: `@starting-style` covers it [V]. **Remove**: React removes the node at once, so CSS cannot; delay the removal by hand [I]. **Reorder**: CSS does not animate a change of DOM order; FLIP with `element.animate()` does [I].
- **Press feedback**: `:active` or React Aria's `data-pressed` with a `transform` transition [I, nothing new needed].

**Could rule it out**: hand-written code for list removal and reorder; an abrupt sheet exit on back gesture.

## Android's back gesture

- **Chrome**: back/forward transitions are on by default since **Chrome 140** ([commit](https://chromium.googlesource.com/chromium/src/+/e70360e29ccd9630489fd4f111032275caaa144c), [release data](https://chromiumdash.appspot.com/fetch_commit?commit=e70360e29ccd9630489fd4f111032275caaa144c)) [V]. They need at least 7200 MB of RAM (`navigation_transition_config.cc`), and in gesture navigation Android 14 (`GestureNavigationUtils.java`) [V source, `main`]. A Pixel 9 has the memory and, with gesture navigation, the Android version [I]. The [Chrome docs](https://developer.chrome.com/docs/web-platform/view-transitions/same-document) still say "behind a flag"; they look out of date.
- **Installed app**: the handler is registered by the toolbar code (`ToolbarManager.java`), which installed web apps share through the custom tab classes. So the gesture is likely animated there too [I]. Whether it also is for `pushState` entries of one document: likely [I]. **Test on the phone.**
- **So yes, a second animation can run on top.** The browser sets `popstate.hasUAVisualTransition` when it has already animated ([HTML spec](https://html.spec.whatwg.org/multipage/nav-history-apis.html)). Neither React Router 8.5.5 nor its option reads it [V source search], so the app must: listen for `popstate` before the router is created and switch its own animation off for that navigation [I, not tested]. The same applies to Motion, and to iOS swipe back.
- **Firefox Android**: has the property since 149 [V BCD]; whether Fenix animates the gesture itself is [U]. Nothing found.
- **With a sheet open**, the back gesture closes the dialog rather than navigating, where the browser treats it as a close request ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/CloseWatcher)) [I for Chrome and Firefox here].

## Unknown until tried on the phone

Double animation on back (Chrome, Firefox); smoothness and look; scrolled screens with the sticky bar; a sheet open during a transition; anything on iOS hardware.
