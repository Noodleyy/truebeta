# Brief for an implementer

You build one ticket, from issue to green PR. The orchestrator merges.

Start every agent with `model: "sonnet"` (Sonnet 5.6), also the reviewers that a skill has you start.

1. **Read** the ticket with its comments, the parts of the spec it touches, `AGENTS.md`, and the docs it points to for this work. When a blocker was a prototype, its issue holds the user's choices: those are the requirements.
2. **Set up** your worktree: fetch, then create the branch that `AGENTS.md` prescribes from the base you were given, or continue on the branch you were given. Run `npm ci`.
3. **Build** with the `mattpocock-skills:tdd` skill, at the seams the spec names. Stay within the ticket: report anything else you find.
4. **Check** with `npm run check`, and run only the browser specs your change affects, as `docs/testing.md` says under *Running Playwright locally*. The full browser suite runs only in CI.
5. **Review** with the `mattpocock-skills:code-review` skill against the base. Fix what it finds and check again. If you cannot start its subagents, leave out the `## Review` section of step 6 and say so in your report: the orchestrator then has the review done.
6. **Ship** as `AGENTS.md` says under *Shipping after `/implement`*, with the `mattpocock-skills:pr` skill for the body. Add `Closes #<ticket>` and a `## Review` section: what was found, and how each finding was resolved.

**After merging `origin/main`** into your branch, `npm run check` is the only local check. If there were conflicts, also run the browser specs of the conflicting parts. CI tests the rest.

Decide small open points yourself and name them in the PR. A choice that changes what the athlete sees and that no document settles makes the PR a draft.

**Report back** in at most 10 lines: the PR, draft or ready, the CI result, open findings, and what the user has to do. No diff and no summary of the code.
