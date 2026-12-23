# Proposal

## Why

The `orchestrate` skill reads `~/.canonkit/models.json`, but `permissions.blockReadsOutsideWorkingDirectories`, which canonkit writes, makes the `Read` tool refuse it. `sandbox.filesystem.allowRead` reaches the shell only, so dispatches fall back to agent frontmatter while `doctor` reports nothing wrong.

## What Changes

- Canonkit keeps a copy of the user choices at `~/.claude/skills/orchestrate/models.json`, a tree the `Read` tool already reaches. It is written by Claude Code install and by every command that saves user choices.
- In Claude Code, `orchestrate` reads the copy for the user layer.
- `canonkit doctor` reports a missing or outdated copy.
- `uninstall` removes the copy.
- No permission or sandbox setting changes.

A path-specific `Read` allow rule was tried first and ruled out: both `~/` and absolute forms were refused in new sessions (see `tasks.md` 1.1).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `model-selection`: adds the readable copy; Claude Code dispatches read the user layer from it.

## Impact

- `bin/models-command.js`, `bin/cli.js`, `bin/doctor.js`, `bin/model-config.js`.
- `skills/orchestrate/SKILL.md`; tests; `docs/install.md`, `docs/release-notes/4.1.1.md`.
- A hand edit of `~/.canonkit/models.json` reaches Claude Code only after install or `models setup` runs again.
