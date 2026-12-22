# Own origin at root, history routing, strict CSP as a coding rule

The app is served from the root (`/`) of an origin of its own, uses history routing, and its code must pass a strict Content Security Policy from the first commit, so that the host can be chosen last without touching the code. IndexedDB data and the service worker belong to the origin, so the origin must be fixed before real data is entered: a move afterwards needs an export/import. The CSP (`connect-src 'self'` in particular) makes "no data leaves the device" something the browser enforces, not just a promise. Do not serve the app from a sub-path or a shared origin, and do not loosen the CSP (`'unsafe-inline'`, CDNs, third-party scripts or fonts) to make a library work: pick a different library or revisit this ADR.

## Considered Options

- **Sub-path of a shared origin** (e.g. `noodleyy.github.io/boulderingtrainnig/`): every other project on that origin can read the app's IndexedDB and register service workers, and the path must be threaded through Vite `base`, the router `basename` and the manifest. Rejected.
- **Hash routing** (`/#/sessions/…`): works on any host without an SPA fallback, but gives ugly URLs and goes against React Router's library mode. Rejected: an SPA fallback is a host requirement instead.
- **No CSP, or a CSP only added at deploy time**: violations would surface late, after styling and chart libraries are chosen. Rejected.

## Consequences

- Vite `base`, the router `basename`, the manifest `scope` and `start_url` are all `/`. Preview deploys and tests run on other origins, so they never touch real data.
- Offline navigation is served by Workbox `navigateFallback: 'index.html'`; the host must also fall back to `index.html` for unknown paths.
- Ruled out: inline `<script>` and `<style>` elements, CDNs and Google Fonts (self-host fonts or use the system font), runtime CSS-in-JS that injects `<style>` tags (styled-components, Emotion, and so MUI), `eval`. Allowed: React `style={{…}}` props (set through CSSOM), CSS compiled to static files, SVG chart libraries that inject no `<style>`.
- `vite-plugin-pwa` registers the service worker through `virtual:pwa-register` with `injectRegister: false`, so the registration is part of the app's own bundle, not an inline script.
- The policy lives in one shared config file used by `vite preview` and, later, the host; Playwright fails on any CSP violation. See `docs/deployment.md`.
