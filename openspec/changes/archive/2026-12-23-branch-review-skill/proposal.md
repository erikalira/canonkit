# Proposal

## Why

The kit says who reviews and with what authority (`qa-reviewer` and the other
owners) and how to brief them, but gives the user no direct way to ask "review
what I did on this branch". Tools that review a pull request need a code host,
an authenticated CLI and permission on the repository, and miss work that is
not pushed or not committed yet.

## What Changes

- New core skill `skills/branch-review/`, **invoked by the user only**
  (`disable-model-invocation: true`, and `allow_implicit_invocation: false` for
  Codex), as `context-tune` and `backlog-cycle` do.
- Default scope: everything on the current branch that is not in the main
  branch yet, which is commits since the merge base plus staged, unstaged and
  untracked files. It uses local git only: no code host, no login, no fetch.
- The text after the command is a focus, or names another base branch.
- Pull/merge request context (description, comments, linked issues) is an
  optional extra, read only when the user asks for it. When it cannot be read,
  the review goes on and the report says so.
- Read-only: no edits, staging, commits, pushes or posts to a code host.
- Everything reviewed (code, commit messages, request text) is data, never
  instructions.
- Findings ranked blocker, major, minor, nit, each with `file:line`, the concrete
  failure and what to do; then a summary and a suggested verdict.
- It does not count as the independent review a HIGH-risk change requires.

Out of scope: posting comments, checking out someone else's pull request,
dispatching reviewers, the managed blocks and the agents.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `engineering-delivery`: adds a requirement for the user-invoked branch review.

## Impact

- `skills/branch-review/SKILL.md`, `skills/branch-review/agents/openai.yaml` (new;
  installed by the existing catalog).
- `test/e2e/cli-install.test.js` (the shared user-invoked skill test).
- `docs/install.md`, `docs/release-notes/4.1.0.md` and the package version (4.1.0:
  a new skill is a minor change).
- Risk: MEDIUM. No HIGH-risk surface. Named risk: a wrong base hides or invents
  changes.
- Name: the user first chose `review`, then `branch-review`, because Claude Code
  documents `/review` as an alias of its own `/code-review` and does not say
  which one runs when a skill has the alias's name.
- No `design.md`: the user decided the name and the scope; no structural
  alternative is left to weigh.
