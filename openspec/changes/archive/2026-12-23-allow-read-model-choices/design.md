# Design

## Context

- `writeChoices` (`bin/model-config.js`) saves user choices; `setup` and `prepareRecommendedModels` (`bin/models-command.js`) call it.
- `installSkills` copies the skill's source files with `copyKeepingLocal`; a generated file is not among them.
- On Claude Code 2.1.357 (WSL2), under the read block, `Read` reached `~/.claude/skills/orchestrate/SKILL.md`. `permissions.allow` rules did not open `~/.canonkit/models.json`.

## Goals / Non-Goals

**Goals:** the lead reads the user's choices with `Read` in any repository, with no settings change.

**Non-Goals:** moving the source of truth; other harnesses; project choice files, which are already readable.

## Decisions

1. **Copy, not move.** `~/.canonkit/models.json` stays the source, shared with Codex and the CLI.
2. **Copy under the orchestrate skill.** It is already readable, and the Claude Code sandbox write-protects that tree from shell commands.
3. **The copy is derived.** It is overwritten without a local-edit check, written atomically, never followed if it is a link, and removed when there are no user choices.
4. **The skill reads the copy first** and the original only when there is no copy, which covers an older install.
5. Alternatives rejected: `additionalDirectories` (opens the whole folder, receipts included, with shell write); allow rule (refused in test).

## Risks / Trade-offs

- [Stale copy after a hand edit] → `doctor` compares both and names the command that refreshes it.
- [A later Claude Code version blocks the skills tree] → dispatch degrades to frontmatter and says so.
- [`models setup` run where the skills tree is write-protected] → save the source, warn that the copy was not updated.
- [Untested on macOS and native Windows] → state it in the docs.
