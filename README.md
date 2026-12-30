# TrueBeta

A private, personal tracker for climbing-related training. Everything stays on this device until you share it yourself: no account, no server, no tracking.

## Requirements

Node 26 with the npm that ships with it (11.21.3 or later); other versions are refused (see `docs/adr/0001-npm-with-install-scripts-disabled.md`). With nvm for Windows:

```sh
nvm install 26
nvm use 26
```

## Install

```sh
npm ci
npm run hooks   # once per clone: turns on the pre-push checks
```

No dependency runs an install script.

## Run

```sh
npm run dev       # development server on http://localhost:5173
npm run build     # production build in dist/
npm run preview   # serves the build on http://localhost:4173, with the CSP and security headers
```

To try it on an Android phone, see `docs/development.md`.

## Test

```sh
npm test               # Vitest
npm run coverage       # Vitest with the 80% coverage gate
npx playwright install firefox chromium webkit   # once
npm run e2e            # Playwright against the production build; the full suite runs in CI
npm run check          # what the pre-push hook runs: types, ESLint, Prettier, Knip, coverage
```

How this repo tests: see `docs/testing.md`.
