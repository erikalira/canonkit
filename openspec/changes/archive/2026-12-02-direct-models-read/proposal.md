# Proposal

## Why

Planned dispatches have to get the person's model choices from `npx canonkit models show`. A
person who installed canonkit only through `npx` has no global binary, and inside the Claude
Code sandbox `npx` usually cannot reach the npm registry, so the command fails. The fallback is
then the agent frontmatter, which holds the values from the last install. Choices made later,
project overrides, and the configured `deep` or `light` level used to go "up or down" are all
lost, even though everything the resolution needs can be read without the CLI. The agent's
`need:` level is in the installed agent file. The choices are in `~/.canonkit/models.json`,
which install already adds to the sandbox `allowRead`, and in `<project>/.canonkit/models.json`.
The precedence is a fixed five-step order.

## What Changes

- In Claude Code, a planned dispatch resolves model and effort itself. It reads the installed
  agent's `need:`, then the project and user `models.json`, and applies the existing order:
  project agent, project level, user agent, user level, inherit. No `npx` and no network are
  needed.
- `canonkit models show` becomes optional verification. The lead may still run it, and it stays
  the reference implementation, but a dispatch no longer depends on it.
- A file is used only if it parses and has `"version": 1`. Any other version, a parse error, or
  a project file that is a symbolic link means that layer is skipped and the lead says so. If
  neither layer can be used, the existing frontmatter fallback applies, now named
  "frontmatter (choices unreadable)".
- "Up or down" reads the `deep` or `light` level directly from the same files.
- Model values pass to the Agent tool only when they are an alias; others are omitted so the
  frontmatter carries them. This is the rule that already applies to `models show` output.
- Codex keeps its agent file as the authority, because that file wins over spawn overrides. Its
  instructions drop the requirement to run `models show` first and read levels directly only to
  go up or down.
- The managed AGENTS.md block, the Codex block, the `orchestrate` skill, docs and release notes
  are updated to match.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `model-selection`: the requirement "Claude Code dispatches carry the effective choice" changes
  its source. The values come from the choice files and the agent's `need:`, read directly, with
  `models show` optional. A new requirement covers unreadable or unsupported files.

## Impact

- `skills/orchestrate/SKILL.md`: the model-selection section.
- `reference/agents-block.md`: the orchestration rule about naming model and effort.
- `reference/codex-block.md`: the model and effort bullet.
- `docs/install.md`: the sections on `models show` and dispatches.
- `README.md`, if it states that `models show` is required.
- A new release note.
- Installed copies of the blocks and the skill change at the next `canonkit install`.
- No CLI code changes. `bin/model-config.js` stays the reference for the precedence.
  `canonkit doctor` keeps warning when `~/.canonkit/models.json` is not readable under the
  sandbox, which is now the precondition for this path.
