# Spec Delta

## Purpose

Makes sure the team roster in `~/AGENTS.md` reaches Claude Code in every project, including projects that have their own `CLAUDE.md`, and that CanonKit says so only when it holds.

## ADDED Requirements

### Requirement: The recommended setup loads AGENTS.md alongside CLAUDE.md
For a Claude Code target whose detected version supports the Project instructions setting, the recommended setup SHALL list one USER row that sets it to `claude-md-and-agents-md` in `~/.claude/settings.json`, using the plugin ID that version reads. The row SHALL follow the recommended-setup answer like the other listed rows, and SHALL be shown only when the value is absent or is the default `claude-md-or-agents-md`.

#### Scenario: First install on a supported version
- **GIVEN** a Claude Code version that reads the Project instructions setting and no such entry in user settings
- **WHEN** the recommended-setup question is shown
- **THEN** it lists a `+` USER row for Project instructions with recommended value `claude-md-and-agents-md`
- **AND** choosing Yes writes it to `~/.claude/settings.json`, keeping every other key

#### Scenario: Keep current
- **WHEN** the person chooses *No, keep current*
- **THEN** the setting is not written and the snippet for it is printed

#### Scenario: Customize
- **WHEN** the person chooses *No, customize*
- **THEN** the row appears checked in the multi-select, and unchecking it keeps the current value

#### Scenario: Non-terminal run
- **WHEN** install runs without a terminal and without `--recommended`
- **THEN** the setting is not written; with `--recommended` it is written and printed as an `Applying user` line

#### Scenario: Unsupported or unknown version
- **WHEN** the Claude Code version is below the setting's floor or cannot be detected by a run that probes it
- **THEN** no row is listed and nothing is written for it

#### Scenario: Dry run without a version probe
- **WHEN** `install --recommended --dry-run` runs and does not probe the version
- **THEN** the row is previewed for the current plugin ID, marked as conditional on the version, and nothing is written

#### Scenario: Version that honors the setting only in some sessions
- **WHEN** the detected version is from 2.1.277 up to 2.1.281 and the row is listed
- **THEN** install warns that some sessions (Amazon Bedrock, telemetry disabled) read `CLAUDE.md` files only until Claude Code is updated

### Requirement: An explicit user choice of instruction files is preserved
Install SHALL NOT change a Project instructions value of `claude-md` or `managed-only`, and SHALL NOT write the setting to project or local settings files, which Claude Code ignores for it.

#### Scenario: User chose CLAUDE.md only
- **GIVEN** user settings with Project instructions set to `claude-md`
- **WHEN** install runs with any answer, including `--recommended`
- **THEN** the value is unchanged and no row is listed for it

### Requirement: Uninstall undoes the setting CanonKit wrote
Install SHALL record the Project instructions write in its receipt. Uninstall SHALL restore the previous state only while the entry still holds the written value, SHALL keep a value the user changed, and SHALL accept from a receipt only the known plugin IDs and values.

#### Scenario: Untouched entry
- **GIVEN** install added the entry and it still holds `claude-md-and-agents-md`
- **WHEN** uninstall runs
- **THEN** the entry is removed, or set back to the previous default, and containers CanonKit created are removed

#### Scenario: User changed the value
- **WHEN** the entry holds another value at uninstall
- **THEN** it is kept

#### Scenario: Forged receipt
- **WHEN** a receipt names another key or value for this record
- **THEN** uninstall rejects it and writes nothing from it

### Requirement: Doctor reports whether the roster reaches Claude Code
`canonkit doctor` SHALL report, for Claude Code, the effective Project instructions value from user and managed settings, and SHALL warn when that value does not load `~/AGENTS.md` in the current project because a `CLAUDE.md`, `CLAUDE.local.md` or `.claude/CLAUDE.md` exists in its directory or above it and none of them imports `~/AGENTS.md`. The warning SHALL name the file that blocks loading and the fix.

#### Scenario: Project with its own CLAUDE.md and default setting
- **GIVEN** a project with `CLAUDE.md` that does not import `~/AGENTS.md`, and no Project instructions entry
- **WHEN** doctor runs in that project
- **THEN** it warns that Claude Code does not load `~/AGENTS.md` there, names the `CLAUDE.md`, and gives the setting and the import line as fixes

#### Scenario: Setting loads both
- **GIVEN** Project instructions set to `claude-md-and-agents-md` in user or managed settings
- **WHEN** doctor runs
- **THEN** it reports the roster as loaded, with OK

#### Scenario: Managed setting overrides
- **GIVEN** managed settings set Project instructions to `claude-md` or `managed-only`
- **WHEN** doctor runs
- **THEN** it reports the managed value as effective and that only an administrator can change it

#### Scenario: Project without any CLAUDE.md
- **WHEN** no `CLAUDE.md`, `CLAUDE.local.md` or `.claude/CLAUDE.md` exists in the project or above it
- **THEN** doctor reports the roster as loaded under the default value

#### Scenario: Import that needs approval
- **WHEN** the only import of `~/AGENTS.md` is in a project memory file and the value is the default
- **THEN** doctor does not report OK; it says the import loads only if the external-import dialog was approved

#### Scenario: Roster file absent
- **WHEN** `~/AGENTS.md` does not exist, or the current directory is outside the home folder and nothing imports it
- **THEN** doctor does not report the roster as loaded

#### Scenario: Older version
- **GIVEN** a detected version below 2.1.281
- **WHEN** the roster would load only because Claude Code reads `AGENTS.md` itself
- **THEN** doctor warns instead of reporting OK, names the detected version, and gives updating Claude Code or an import in the user memory file as fixes

#### Scenario: Doctor stays read-only
- **WHEN** doctor runs in any of these states
- **THEN** it writes no file and keeps its existing exit contract

### Requirement: Instruction text describes loading as it is
The Claude Code routing block, installer comments and install documentation SHALL NOT state that `~/AGENTS.md` always loads as an ancestor. The routing block SHALL tell the agent to read `~/AGENTS.md` before any dispatch when the roster is not in its context.

#### Scenario: Roster missing from context
- **WHEN** a Claude Code session runs in a project where `~/AGENTS.md` was not loaded
- **THEN** the routing block it does load directs it to read `~/AGENTS.md` before dispatching any agent

#### Scenario: Text check
- **WHEN** the validation suite runs
- **THEN** it fails if the routing block claims unconditional ancestor loading
