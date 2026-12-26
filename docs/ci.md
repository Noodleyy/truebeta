# CI, dependency updates and security

How checks, dependency updates and vulnerability handling work in this repo. Decided in [CI, dependency updates and vulnerability scanning](https://github.com/Noodleyy/truebeta-archive/issues/11).

## Local pre-push hook

- A committed `.githooks/pre-push`, no dependency (no husky). Turn it on once per clone with `npm run hooks` (`git config core.hooksPath .githooks`): an npm `prepare` script can't do it, because `ignore-scripts=true` (ADR 0001) blocks it.
- The hook refuses pushes to `main` and runs the fast checks: `tsc --noEmit`, ESLint, Prettier check, Knip, and Vitest with the 80% coverage gate.
- Playwright runs only in CI.

## CI workflow (`ci.yml`)

Runs on `pull_request` and on push to `main`, on Linux runners only.

1. **checks**: `npm ci`, `npm audit signatures`, `npm audit --omit=dev --audit-level=high`, `tsc --noEmit`, ESLint, Prettier check, Knip, Vitest with coverage, `vite build`.
2. **e2e** (after checks): `npx playwright install --with-deps` for the browsers of the job, then Playwright against the production build in the six projects from `docs/testing.md`. The Playwright report is uploaded as an artifact only when the job fails.
   - The tests are split by browser over 3 parallel jobs: Firefox desktop, Firefox narrow, and Chrome and Safari (Mobile Chrome in full, the smoke tests of the other three, and the touch tests in Desktop Chrome). In one job they took 12 of the 15 minutes allowed. A new Playwright project must be added to the matrix, or CI does not run it.
   - Before the install, the job removes the Azure Ubuntu mirror from `/etc/apt/apt-mirrors.txt`: it is sometimes slow enough to make the install take 9 minutes. Without it the install takes 1 to 1.5 minutes.
   - Each job stops after 15 minutes (`timeout-minutes`). When one gets slow, split it further with Playwright's `--shard`.
   - Playwright runs with its default of 1 worker on this 2-core runner: 2 workers made Firefox tests flaky and were not reliably faster.
   - Browsers and system packages are not cached, and the Playwright container image is not used: Dependabot does not appear to update `container:` images. Decided in [Speed up the Playwright browser install in CI](https://github.com/Noodleyy/truebeta-archive/issues/61).

- Coverage is a gate only; its summary goes to the job summary. No coverage data is sent to an outside service (no Codecov).
- **PR title check** (`pr-title.yml`, a workflow of its own so that editing a title does not rerun CI): an inline step, no third-party action, on `pull_request` types `opened`, `edited`, `synchronize`, `reopened`. It reads the title through `env` (never interpolated into the script) and matches it against Conventional Commits.
- The ruleset *Protect main* allows changes to `main` only through a PR with linear history (squash or rebase), and blocks force pushes and deletion, for everyone. It requires `checks`, the three `e2e (…)` jobs and `conventional-commit`: rename or add a job there too, or every PR stays blocked.
- The repo is public, so Actions minutes are free. Workflows of outside contributors wait for approval, and only collaborators can open issues.

## Release workflow (`release-please.yml`)

- The release PR is opened or updated only when someone starts the workflow by hand: `gh workflow run release-please.yml`, or *Run workflow* in the Actions tab. Run it again before merging if `main` has moved since, or the changelog misses those commits.
- To pick the version yourself, put a `Release-As: x.y.z` line in the body of a commit on `main`. Otherwise release-please derives it from the commit prefixes.
- A push to `main` opens no PR; it only publishes the release once a release PR is merged.
- Uses the pinned `googleapis/release-please-action` and the default `GITHUB_TOKEN` (no PAT, no GitHub App). Settings come from [Git workflow, versioning and changelog](https://github.com/Noodleyy/truebeta-archive/issues/3).
- Needs the repo setting "Allow GitHub Actions to create and approve pull requests".
- `initial-version` in `release-please-config.json` makes the first release PR propose 0.1.0; without it release-please proposes 1.0.0.
- The workflows of a PR opened with `GITHUB_TOKEN` wait for approval. The ruleset requires their checks, so approve them on the release PR before merging it.

## Deploy workflow (`deploy.yml`)

Decided in [Host and deployment](https://github.com/Noodleyy/truebeta-archive/issues/21).

- Called by `release-please.yml` when it has created a release (`workflow_call`, on the action's `release_created` output). A separate `on: release` trigger would not work: releases created with `GITHUB_TOKEN` don't start other workflows.
- Can also be started by hand with a release tag (`workflow_dispatch`), to redeploy an earlier version. Read the limits under *Going live* in `docs/deployment.md` first.
- Checks out the release tag, runs `npm ci` and `vite build`, and uploads only the build output to the host.
- The build writes `_headers` (from `security-headers.ts`) and `_redirects`. A tag without them is refused.
- The upload key is the GitHub Actions secret `STATICHOST_API_KEY`, passed only to the upload step.
- Success is `201`. statichost.eu has also answered `504` for an upload that did arrive, so after a `504` or no answer the workflow waits up to 10 minutes for the live start page to match the build. If it already matched before the upload (a redeploy of the live release), the workflow fails, as it cannot tell. Any other status fails. Nothing is uploaded twice.
- The host's upload script is not downloaded and run at deploy time: commit a reviewed copy, or call the upload endpoint directly.

## Workflow hardening

- Every action is pinned to a full commit SHA with a `# vX.Y.Z` comment; Dependabot keeps them current.
- Each workflow starts with `permissions: contents: read`; a job gets more only where it needs it (release-please).
- `actions/checkout` uses `persist-credentials: false`.
- Never `pull_request_target`.

## Dependabot (`.github/dependabot.yml`)

- Ecosystems: `npm` and `github-actions`, weekly.
- TypeScript major updates are ignored until `typescript-eslint` supports TypeScript 7 ([#3](https://github.com/Noodleyy/truebeta/issues/3)).
- Version updates wait 7 days (`cooldown`, matching `min-release-age=7`); security updates are not delayed.
- Groups: dev dependencies (minor + patch) in one PR, production dependencies (minor + patch) in another; every major update is its own PR.
- Commit prefixes, so PR titles pass the title check and release-please reads them right: `fix(deps)` for production dependencies (they ship in the bundle), `chore(deps)` for dev dependencies and actions.
- No auto-merge: without required checks it would merge unchecked.
- Dependabot alerts and Dependabot security updates are turned on in the repo settings.

## Vulnerability policy

- CI fails on a high or critical advisory in **production** dependencies (`npm audit --omit=dev --audit-level=high`). Dev-dependency advisories show up in Dependabot alerts but don't block CI.
- **When an advisory has no fix**:
  1. Force a patched transitive version with `overrides` in `package.json`.
  2. If none exists: decide whether the vulnerable code is reachable in a static, client-only app. If not, dismiss the Dependabot alert with the reason and record it in an issue.
  3. If it is reachable: replace or remove the dependency.
- No extra audit tool (no `audit-ci`).

## Not turned on yet

The repo is public since 26 December 2026, so these are free. They were planned together with the `main` ruleset from [Git workflow, versioning and changelog](https://github.com/Noodleyy/truebeta-archive/issues/3):

- CodeQL code scanning.
- `actions/dependency-review-action` on PRs.
- Secret scanning with push protection.
