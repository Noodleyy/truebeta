# Brief for an implementer

You build one ticket, from issue to green PR. The orchestrator merges.

Start every agent with `model: "sonnet"` (Sonnet 5.6), also the reviewers that a skill has you start.

1. **Read** the ticket with its comments, the parts of the spec it touches, `AGENTS.md`, and the docs it points to for this work. When a blocker was a prototype, its issue holds the user's choices: those are the requirements.
2. **Set up** your worktree: fetch, then create the branch that `AGENTS.md` prescribes from the base you were given, or continue on the branch you were given. Run `npm ci`.
3. **Implement** the ticket by the `implement` skill of `mattpocock-skills`. Only a person can start that skill, so read its file and follow it: take the plugin's `installPath` from `~/.claude/plugins/installed_plugins.json`, and read `skills/engineering/implement/SKILL.md` below it. If the file is not there, stop and report that. In this repo its steps mean:
   - **tdd** and **code-review** are `mattpocock-skills:tdd` and `mattpocock-skills:code-review`, started with the Skill tool. The seams are the ones the spec names. Review against the base.
   - **The full test suite** is `npm run check`, plus only the browser specs your change affects, as `docs/testing.md` says under *Running Playwright locally*. The full browser suite runs only in CI.
   - **After the review**, fix what it finds and check again. If you cannot start its subagents, leave out the `## Review` section of step 4 and say so in your report: the orchestrator then has the review done.
   - **Commit** to the branch of step 2.

   Stay within the ticket: report anything else you find.
4. **Ship** as `AGENTS.md` says under *Shipping after `/implement`*, with the `mattpocock-skills:pr` skill for the body. Add `Closes #<ticket>` and a `## Review` section: what was found, and how each finding was resolved.

**After merging `origin/main`** into your branch, `npm run check` is the only local check. If there were conflicts, also run the browser specs of the conflicting parts. CI tests the rest.

Decide small open points yourself and name them in the PR. A choice that changes what the athlete sees and that no document settles makes the PR a draft.

**Report back** in at most 10 lines: the PR, draft or ready, the CI result, open findings, and what the user has to do. No diff and no summary of the code.
