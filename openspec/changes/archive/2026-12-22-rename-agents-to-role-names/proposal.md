# Proposal

## Why

The team's agents are called by persona names (Scott, Bob, Gard, …). A person who
installs CanonKit cannot tell from the name what each one does, in a dispatch, a
report, a gate message or the agent list. Role names say it. The change is best
made before `team-install-mode` generates one skill per role from these names.

## What Changes

- **BREAKING**: every agent identifier (source file, `name`, installed file,
  dispatch type) becomes a role name:

  | Persona | New name | Persona | New name |
  |---|---|---|---|
  | scott | `product-owner` | pipe | `devops` |
  | archie | `architect` | spencer | `tech-writer` |
  | bob | `software-engineer` | virgo | `harness-maintainer` |
  | quinn | `qa-reviewer` | dana | `data-analyst` |
  | gard | `security-reviewer` | maya | `game-designer` |
  | pixie | `ux-reviewer` | nova | `visual-designer` |
  | perry | `performance-reviewer` | echo | `audio-designer` |
  | | | iris | `ml-engineer` |

- Instructions, agent bodies, skills, stack packs, gate messages, evals and docs
  use the role names. The persona survives only as a display label in the
  dashboard.
- Upgrading removes the old-named files CanonKit installed and can prove it owns
  and that are unchanged. Anything else is kept and reported.
- A file that already exists under a new name and is not CanonKit's is never
  overwritten; install reports the collision.
- Old names keep working where a person or a file already holds them: model
  choices keyed by the old name, `add`/`remove <old name>`, the Stop gate's
  reviewer recognition and past telemetry.
- No second agent is installed as an alias: two copies would load two
  descriptions every turn and split routing.
- Next release is major (4.0.0).

## Capabilities

### New Capabilities

- `agent-naming`: the identifiers the team is installed and dispatched under,
  how existing installations move to them, and which old names are still
  accepted.

### Modified Capabilities

None. Existing specs that mention personas (`visual-design-ownership`,
`game-art-direction`, and others) change wording only; their requirements keep
the same behavior.

## Impact

- `agents/*.md`, `reference/*.md`, `skills/`, `stack-packs/`, `AGENTS.md`.
- `bin/` (install, uninstall, `add`/`remove`, `models`, doctor,
  `install-catalog.js`), `hooks/canonkit-hook.js`, `dashboard/`, `scripts/`.
- Tests, `evals/*.json` case files, `README.md`, `docs/`. Past audits and
  release notes are history and stay as written.
- Users: scripts, prompts, custom instructions and custom agents that name a
  persona must be updated by their owner.
- Other changes: `team-install-mode` must build on the new names;
  `agent-tool-surface` edits the same agent sources, so only one of the two is
  implemented at a time.
