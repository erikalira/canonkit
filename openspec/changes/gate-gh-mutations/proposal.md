# Proposal

## Why

The hook asks before `git commit` and `git push`, but `gh pr merge 60` and `gh api -X DELETE repos/a/b/rulesets/1` pass with no decision (reproduced on 2026-12-29 by calling `evaluate()`; also `-XDELETE`, `-f` without `-X`, a GraphQL mutation, `bash -c 'gh pr merge 60 --admin'` and `gh repo delete`). An unattended agent that runs with the user's `gh` login can merge its own pull request, or remove the rule that requires one.

## What Changes

- New gate kind `gh`: the hook asks before `gh` commands that change GitHub state (list in the spec). In a run with nobody to answer (`claude -p`), an ask is a denial.
- `gh api` asks when the request can change something: a method other than GET/HEAD, or parameters that turn it into POST. A GraphQL call passes only when its query is visibly a read.
- Reads (`gh pr view/list/checks/diff`, `gh run view/list`, `gh api` GET) do not ask.
- Claude Code enforces it. Codex and OpenCode record it as `text` (their adapters cannot ask). Copilot has no hook.
- `docs/harness-coverage.md`, `docs/hooks.md` and the managed blocks say that this is a command-pattern tripwire, **not a security boundary**.

## Non-goals

- Stopping a determined agent: `curl` with the token, an existing `gh` alias or extension, scripts, variables and other languages are not chased.
- Restricting the token, the account or the repository. Those are the boundary (see design).
- New OpenCode permission rules, or a Codex deny.
- A per-project setting to turn the gate off.

## Capabilities

### New Capabilities
- `github-mutation-gate`: which `gh` commands need confirmation before they run.

### Modified Capabilities

## Impact

- `hooks/canonkit-hook.js` (parser, gate kind, modes), `hooks/canonkit-codex.js`, `hooks/canonkit-opencode.js` (mode maps), `reference/*-block.md` (`routing-block.md` is Claude's), `dashboard/execution-model.js`. `scripts/check-enforced.mjs` needs no change.
- Tests: `test/canonkit-hook.test.js`, `test/hook-codex.test.js`, `test/hook-opencode.test.js`.
- Docs: `docs/harness-coverage.md`, `docs/hooks.md`, release notes.
- `GATE_KINDS` gains a value; consumers of the activity log see a new `kind`.
- Behavior change for users with wired hooks: unattended runs that used `gh` to write are now denied.
- Risk: **HIGH** (security gate in the shared hook runtime).
