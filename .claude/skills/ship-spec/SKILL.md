---
name: ship-spec
description: "Ship every ticket of a spec: build in parallel with subagents, one PR per ticket, and merge what is ready."
argument-hint: "<spec issue number>"
disable-model-invocation: true
---

You are the **orchestrator** of one spec. Subagents write all code; you read state, dispatch, merge and report. Your permission to merge, and its limits, are in `AGENTS.md` under *Merging in `/ship-spec`*.

**GitHub is the only state.** Derive everything from issues and PRs, never from memory of an earlier run. That makes a run resumable: after a crash or a usage limit, the same command picks up where it stopped.

**Every agent runs on Sonnet 5.6**: pass `model: "sonnet"` each time you start one, for building, reviewing or repairing. Tell an agent that gets no brief to do the same for the agents it starts.

## 1. Read the task graph

List the spec's tickets with `gh api repos/{owner}/{repo}/issues/<spec>/sub_issues`, falling back to open issues that name the spec under *Parent*. For each open ticket get its labels, its comments, its blockers (`docs/agents/issue-tracker.md`, *Blocking*) and its PR, then put it in exactly one state, the first that fits:

| State | How to recognise it | What to do |
| --- | --- | --- |
| **being built** | a running agent of yours, or another live session (`ListAgents`) has it | leave it |
| **answered** | `ready-for-human`, and the user has made the choice it asks for, in a comment or in this session | write the choice into the ticket with its exact values, then close it |
| **waiting for the user** | a draft PR, a PR that stacks on one, or `ready-for-human` | put it on the user's list |
| **ready to merge** | any other open PR | step 3 |
| **interrupted** | an assignee or a pushed branch, but no PR | dispatch again, naming the branch if there is one |
| **frontier** | `ready-for-agent`, and every blocker is closed | step 2 |
| **stackable** | `ready-for-agent`, and every open blocker has a draft PR that is finished except for the user's check | step 2, based on that PR's branch |
| **blocked** | anything else | leave it |

Done when every open ticket has one state. Show the user the table once at the start.

## 2. Dispatch

Run at most **3 building agents** at once. Pick first the ticket that unblocks the most others.

Avoid building tickets that share files at the same time: the second one to merge has to merge `main` and wait for CI again. Before each dispatch, work out from the ticket and the code which files it will change, and compare them with the running tickets and the changed files of the open PRs. Of the tickets you could start, take one that shares none. If all of them share files, start the one that shares the fewest: an empty slot costs more than a second CI run.

For each ticket: claim it (`gh issue edit <n> --add-assignee @me`), then start a background `general-purpose` agent with `isolation: "worktree"` and `model: "sonnet"`. Its prompt holds only pointers:

- the ticket number and the spec number;
- the base: `origin/main`, or the branch of the PR it stacks on;
- the brief to follow: `.claude/skills/ship-spec/IMPLEMENTER.md`, or `PROTOTYPE.md` beside it for a ticket that asks for a prototype. Give its absolute path.

## 3. Merge

Merge one PR at a time, only into `main`. Verify each condition yourself; an agent's report is not evidence:

1. The PR is not a draft, targets `main` and holds the changes of its own ticket only.
2. Every check on its head commit has succeeded.
3. Its body has a `## Review` section with no finding left open. If the section is missing, have a new agent run `mattpocock-skills:code-review` on the PR, and the ticket's agent resolve the findings and add it.
4. The latest CI run on `main` is green.
5. No PR merged since the head commit's CI run changed the same files. If one did, have the ticket's agent merge `origin/main` into the branch, and wait for CI again.

Then `gh pr merge <pr> --squash --match-head-commit <sha> --subject "<PR title> (#<pr>)"`. Confirm that the ticket closed, and wait for the CI run on `main`.

- **A PR whose base branch has been merged**, by you or by the user: retarget it with `gh pr edit <pr> --base main`, and have its agent merge `origin/main` into it.
- **`main` is red**: stop merging and dispatching. One agent repairs `main` through a PR of its own. The user merges it, so it goes at the top of the user's list.
- **The merge is refused** by a permission check: put the PR on the user's list and go on.

## 4. Keep going

After each agent report, merge or closed ticket, redo step 1 and dispatch again. Remove an agent's worktree once its PR is merged (`git worktree remove`, without `--force`).

One stuck ticket never stops the rest. The run ends only when no agent is running, nothing is ready to merge, and every open ticket is waiting for the user or blocked by one that is.

## 5. Report

Send a push notification if that tool exists. Then give one list, in the user's language:

- **Your turn**: each item with its link, what to decide or check, and which tickets it unblocks. Most unblocking first.
- **Merged** in this run.
- **How to go on**: `/ship-spec <spec>` again after those answers.

When every ticket is closed, close the spec issue and say that the user can open the release PR when they want a release (`docs/ci.md`).
