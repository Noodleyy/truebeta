# AGENTS.md

## Development stage

The app is still in development and nobody uses it: there is no data worth keeping. A change may drop or break stored data and old export files, with no migration or backward compatibility. Migrations and old export formats that already work stay until they are in the way. This lasts until v1.0, or earlier when the user says that the data is real. Then build what [Migrations and old Export files once data is real](https://github.com/Noodleyy/truebeta/issues/94) lists, remove this section, and add a database migration and a new export `formatVersion` to the hard-to-reverse changes under *Shipping after `/implement`*.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for `Noodleyy/truebeta`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the default five labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Code structure

Feature folders in five layers with one-way imports, checked by ESLint. Read `docs/adr/0007-feature-folders-with-one-way-imports.md` before adding or moving a file. Build and deploy tools for the dev, preview and prototype sites are in `hosting/`, outside those layers. Tests of one feature sit beside it; tests that cross features sit in `src/app/`, and shared test helpers in `src/test/`.

## Testing

Test tools, Playwright projects, coverage rules and testing standards: see `docs/testing.md`.

## UI

Styling (Tailwind 4), components (native HTML first, React Aria Components), icons, charts, dark mode and the WCAG 2.2 AA target: see `docs/ui.md`. The palette and Routine colours: see `docs/colours.md`.

## Screens

The v0.1 screens, navigation, logging flow and what the progress chart shows: see `docs/screens.md`.

## First run, install and updates

Empty screens, installing, storage and offline status, the backup notice, and how a new version takes over: see `docs/first-run-install-update.md`.

## Export and import

File format, versioning, validation and the Merge/Replace rules: see `docs/export-format.md`.

## Share links

The format of the link that holds a Shared Routine, its versions and what goes along: see `docs/share-link.md`.

## CI and dependencies

CI workflows, the pre-push hook, Dependabot and the vulnerability policy: see `docs/ci.md`.

## Deployment

Origin, routing, CSP coding rules, the host, how releases go live, and the dev, preview and prototype sites: see `docs/deployment.md`. Testing on an Android phone, and deploys from a PC: see `docs/development.md`.

Agents may deploy to the previews and to `proto` with `npm run deploy:dev`, without asking. A deploy claims its address for 4 hours. When one is refused, report it: never `--force`, which is the owner's, and release no claim but your own, or `proto`'s once its prototype has been chosen (`docs/deployment.md`, *Claims on the previews and `proto`*). Never to the dev site or the live site: no `swa deploy` by hand, no other use of a token. `hosting/setup-azure.ps1` is for the owner to run.

## Shipping after `/implement`

After the code review, commit, push and open the PR without asking. This replaces the skill's "commit to the current branch". Those four actions (branch, commit, push, open PR) are the whole permission: force-pushing and marking a draft ready stay with the user, and so does merging, except in `/ship-spec`.

- **Branch**: one branch and one PR per ticket, `<type>/<issue#>-<slug>` off `origin/main`. A ticket that depends on an unmerged PR branches off that PR's branch and targets it. Follow-up work on the current branch's ticket goes to its existing PR.
- **Stop before pushing and report** only when: the diff holds a secret or personal data; the pre-push hook fails (fix the cause, keep the hook on); the push needs force; or unrelated working-tree changes can't be kept out of the commit.
- **Open as draft, reason at the top of the body**, when:
  - the work is unfinished: an unmet acceptance criterion, a failing test the hook doesn't run (Playwright), an unresolved review finding, or a choice the ticket left open that the user has to confirm;
  - the change is hard to reverse: a change to the release or deploy workflow or to CSP/security headers, or a new production dependency. Put the reason under "Merge Danger" too.
- **After opening**: wait for CI (the ruleset on `main` blocks a merge until it is green). On red, push a fix, at most twice. Still red: convert the PR to draft and report why.

### Merging in `/ship-spec`

`/ship-spec <spec issue>` ships all tickets of a spec with subagents (`.claude/skills/ship-spec/`). Only its orchestrator may merge, and only a ticket PR into `main` that is not a draft, has green CI and has no open review finding. Drafts and the release PR are always the user's to merge: the release PR is what puts a version live.
