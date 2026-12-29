# Design

Applies only if the maintainer overrules the recommendation in the proposal.

## Context

On 2026-12-11 the maintainer reverted `Skill(<name>)` allow rules for the OpenSpec skills: the rule would have let commands run unprompted beyond what the offer suggested. The open points from that decision are answered below.

## Decisions

1. **Syntax** (Claude Code permissions documentation, read 2026-12-29): `Bash(cmd *)`; the space before `*` enforces a word boundary and a single trailing ` *` also matches the bare command. Exactly:
   `Bash(gh pr view *)`, `Bash(gh pr list *)`, `Bash(gh pr checks *)`, `Bash(gh run view *)`, `Bash(gh run list *)`.
   Compound commands need every part allowed, and deny and ask rules win over allow.
2. **Consent**: its own question in the customize review, default no. `--recommended`, `--yes`, no terminal and dry run never add it (the telemetry opt-in pattern).
3. **Scope**: user settings only; a repository must not grant itself permissions.
4. **Ownership**: the receipt records the appended `permissions.allow` items; `uninstall` removes exactly those still present once. A rule the user already had is never claimed.
5. **Doctor**: owned rules do not count in `saved-approvals` or `redundant-approvals`. A forged receipt cannot silence others: only the five constants above are trusted.
6. **README and `docs/install.md`**: list the five rules, what they let through without review, and how to remove them.

## Residual risks

- `-R other/repo` reads any repository the token can see; `--web` opens a browser; CI logs may carry sensitive output.
- Behavior of these rules with output redirection was not confirmed.
- The gate from `gate-gh-mutations` does not look at reads.

## Rollback

`canonkit uninstall`, or delete the lines from user settings.
