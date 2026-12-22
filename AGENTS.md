# AGENTS.md

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for `Noodleyy/boulderingtrainnig`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the default five labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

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

## CI and dependencies

CI workflows, the pre-push hook, Dependabot and the vulnerability policy: see `docs/ci.md`.

## Deployment

Origin, routing, CSP coding rules, the host, and how releases go live: see `docs/deployment.md`. Testing on an Android phone: see `docs/development.md`.
