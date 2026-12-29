# Deployment constraints

What the code assumes about where and how the app is served, and so what any host must offer. Decided in [Deployment constraints the code depends on](https://github.com/Noodleyy/truebeta-archive/issues/12) and ADR 0005. The host and the way releases go live were decided in [Host and deployment](https://github.com/Noodleyy/truebeta-archive/issues/21); see *Host* and *Going live* below.

## Origin and base path

- The app is served from the root of an origin of its own (in production a custom domain, see *Host*), never from a sub-path or a shared origin.
- Vite `base`, the router `basename`, the manifest `scope` and `start_url` are all `/`.
- IndexedDB data is bound to the origin: fix the production origin before real data is entered. Moving it later needs an export/import.
- Preview deploys and tests run on other origins, so they never see real data.

## Routing

- History routing (React Router 8, library mode, see ADR 0002).
- Offline, the service worker serves navigations with Workbox `navigateFallback: 'index.html'`.
- The host must fall back to `index.html` for unknown paths (first load, reload or deep link before the service worker is installed).

## Content Security Policy

The code must pass this policy from the first commit:

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:;
font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self';
base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'
```

- No inline `<script>` or `<style>` elements, no `eval`.
- No CDNs or third-party scripts, styles or fonts: fonts are self-hosted or the system font.
- No runtime CSS-in-JS that injects `<style>` tags (styled-components, Emotion, and so MUI). CSS compiled to static files (CSS Modules, Tailwind, plain CSS) is fine.
- React Aria adds a `<style>` element on its first press unless an element with its id exists. `index.html` holds that id and `src/app/index.css` the rule; check both when upgrading `react-aria-components`.
- React `style={{…}}` props are allowed: they are set through CSSOM, which the CSP does not cover.
- Chart libraries: SVG-based ones are fine as long as they inject no `<style>` elements.
- `img-src data:` is there because Vite inlines small assets as data URIs.
- `vite-plugin-pwa` registers the service worker through `virtual:pwa-register` with `injectRegister: false`, so the registration is part of the app's own bundle (see `docs/first-run-install-update.md`).
- Export and import (Blob/File API) are not affected by the CSP.

### One source, enforced in tests

- The policy and the other security headers below live in one shared config file, used by `vite preview` (`preview.headers`) and to generate the host's `_headers` file at build time.
- Playwright runs against `vite preview` with these headers and fails on any CSP violation (a `securitypolicyviolation` event or a CSP console message).
- The dev server (`vite dev`) sends no CSP: HMR injects inline styles.

## Other security headers

Sent alongside the CSP:

- `Referrer-Policy: no-referrer`
- `X-Content-Type-Options: nosniff`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

## Requirements for the host

- HTTPS on a dedicated (sub)domain, serving the app at `/`.
- An SPA fallback to `index.html`. A `404.html` workaround (GitHub Pages) counts against a host.
- Custom response headers, so the CSP and the headers above can be sent as headers. A `<meta>` CSP is only a fallback: it cannot carry `frame-ancestors`.

## Host

**statichost.eu** (Sweden), on a custom domain. Chosen because privacy comes first and the focus is on Europe: it states that it never logs visitors' IP addresses and transfers no data outside the EU. These are its own claims, not independently checked.

- Headers: a `_headers` file in the build output, generated from the shared config file.
- SPA fallback: a `_redirects` file with `/*    /index.html    200`. Existing files are served first.
- The custom domain keeps the origin ours: switching hosts later needs no export/import. Never enter real data on the host's own subdomain.
- **Fallback host: Cloudflare Workers static assets.** It also supports `_headers`, and an SPA fallback through `not_found_handling = "single-page-application"`. It is a US company that processes visitors' IP addresses, so it comes second.
- Not chosen: GitHub Pages (paid for a private repo, no custom headers).
- Hosting does not need the repo to be public. Whether to open-source it is a separate, later decision.

## Dev, preview and prototype sites

A place to try the app on a real phone before a release, on **Azure Static Web Apps** (plan Free), beside the live site. Decided in [Dev site on Azure](https://github.com/Noodleyy/truebeta/issues/28) and [Short addresses](https://github.com/Noodleyy/truebeta/issues/99).

Each address is a Static Web App of its own, deployed to its production environment, because Azure allows no custom domain on a preview environment. The live app stays on statichost.eu at `truebeta.noodleyy.dev`; the others are a prefix on that name:

| Address | Installs as | Gets updated |
| --- | --- | --- |
| `dev.truebeta.noodleyy.dev` | TrueBeta Dev | by GitHub Actions, after each push to `main` with green CI |
| `preview1.`, `preview2.`, `preview3.` | TrueBeta Preview 1, 2, 3 | from a PC, with `npm run deploy:dev` (`docs/development.md`) |
| `proto.` | not installable (plain HTML) | from a PC, with `npm run deploy:dev -- --html <file>` |

- Every address is an origin of its own, so it has its own data and its own installed app. Test data only.
- Open to anyone with the link, without a login, but hidden from search engines (`X-Robots-Tag: noindex`).
- A build for one of these sites is the live one with another name and icon (`hosting/icons/`), from the Vite modes `azure-dev` and `azure-preview1` to `3`. In place of `_headers` and `_redirects` it has a `staticwebapp.config.json`, generated from `security-headers.ts`: the same headers, the fallback to `index.html` (not for a missing file in `assets/`), and long caching for `assets/` only.
- A prototype gets that file with the headers only, and without the CSP, because its scripts are inside its HTML. The deploy adds the links to the icons of `hosting/icons/proto/`.
- The Free plan allows 10 apps per subscription and 2 custom domains per app. These are 5 apps.
- The new apps are in the region of the dev app, East US 2: Azure refused new ones in West Europe. The region does not hold the static files, which are served from around the world.
- **Each app has a deployment token of its own.** A PC holds those of the previews and of `proto`, not the dev one, and `npm run deploy:dev` knows no other address. So the dev site cannot be deployed to from a PC.

### Claims on the previews and `proto`

The three previews are shared by the owner and all agents, so a deploy claims its address.

- A claim lasts **4 hours**. The holder is the branch **and** the folder, so two agents on `main` are not one holder. A deploy by the holder is always allowed and restarts the 4 hours.
- Without a name, a deploy takes the preview this work already holds, else an empty one, else the unclaimed one deployed longest ago.
- A claimed address refuses the deploy and says which branch holds it and until when. Without a name, that happens only when all three previews are claimed. **An agent reports the refusal and does not override it.**
- `release <name>` ends a claim early. An agent releases its own claim, and that of `proto` once its prototype has been chosen. `--force` overrides a claim and is **for the owner only**.
- The claims are in `.truebeta-deploys.json` in the user folder, so every worktree on the PC sees them. A lock folder beside it keeps two deploys started at once from taking the same address. A deploy that fails puts the claim back as it was.

## Going live

- GitHub Flow: merging a PR to `main` puts nothing live. Merging the release-please release PR does: that version is built and deployed.
- GitHub Actions builds the app and uploads only the build output, so the host gets no access to the repo. See *Deploy workflow* in `docs/ci.md`.
- **Going back**: an earlier release can be redeployed by hand, but only if the database schema and the export `formatVersion` have not changed since. Migrations only go forward (ADR 0003), so otherwise fix it in a new release.

## Before the first deploy

Deployment waits until there is an app to deploy. Until then the app runs locally and on a phone through `adb reverse` (see `docs/development.md`), with test data only. Then, in this order:

1. Check statichost.eu again: price, limits, privacy policy, and how to authenticate an upload from CI (its docs don't say clearly). If it falls short, use the fallback host.
2. Buy a domain and connect it, with HTTPS.
3. Deploy, then check on the real origin that the CSP and the other headers arrive unchanged, that an unknown path returns `index.html` with status 200, and that `index.html` and the service worker file are not cached for long, so updates arrive.
4. Only then enter real data.
