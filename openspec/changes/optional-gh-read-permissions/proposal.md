# Proposal

> **Recommendation: do not implement.** The gain is small and the cost is canonkit's first `allow` rule. This change records the analysis and the design that would apply if the maintainer decides otherwise. Drop it without syncing its spec if the recommendation is accepted.

## Why

`gh` reads can prompt, or reach the auto mode classifier, on every call. An optional allow list for read-only `gh` commands would let them resolve directly.

## What Changes (only if approved)

- `canonkit install`, customize review: one question, default **no**, to add exact read-only `gh` allow rules to user Claude settings.
- The rules are owned by the install receipt, removed by `uninstall`, and recognized by `doctor`.
- README stops saying canonkit writes no `allow` rule.
- Never `Bash(gh *)` or `Bash(gh api *)`.

## Why not

- **Small gain.** In auto mode the classifier normally approves a plain read without a prompt. The gain is real mainly for `claude -p` in default mode, where a call with no rule is denied, and those users can write the lines themselves.
- **A rule skips review.** Per the Claude Code documentation a matching allow rule resolves without the classifier. `*` matches any further text, including `-R` to any repository the token can read and `--log` output. PR titles, comments and CI logs are attacker-influenced text, and these rules fetch them without review.
- **Argument patterns are fragile** (the documentation says so); a rule is not a security boundary.
- **New surface in security code**: ownership, undo and two doctor warnings, in `bin/security.js`.
- Unverified: whether `gh` works at all inside the sandbox (network list and token).
- Unattended runners that deny `gh` outright gain nothing.

## Non-goals

- `gh api` in any form, `gh repo view`, `gh release`, `gh secret list`, write commands.
- Project-scope rules; Codex, OpenCode, Copilot.

## Capabilities

### New Capabilities
- `gh-read-permissions`: optional, owned allow rules for read-only GitHub CLI commands.

### Modified Capabilities

## Impact

- If implemented: `bin/cli.js`, `bin/security.js`, install and uninstall tests, `README.md`, `docs/install.md`.
- If not implemented: none.
- Risk: **HIGH** if implemented (permissions; changes what runs without review). None if dropped.
