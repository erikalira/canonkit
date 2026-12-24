# Spec Delta

## ADDED Requirements

### Requirement: User choices have a copy the file tools can read
With Claude Code installed, canonkit SHALL keep a copy of the user choices inside the installed orchestrate skill, refreshed by install and by every command that saves user choices, and removed by uninstall. It MUST NOT change any permission or sandbox setting to do so.

#### Scenario: Choices saved
- **WHEN** the person saves user choices with Claude Code installed
- **THEN** the copy holds the same content as `~/.canonkit/models.json`

#### Scenario: Copy cannot be written
- **WHEN** the skill folder is write-protected or the copy path is a link
- **THEN** the choices are saved and the output says the copy was not updated

#### Scenario: Missing or outdated copy
- **WHEN** `doctor` finds the copy absent or different from the source
- **THEN** it reports it, names the command that refreshes it and changes nothing

## MODIFIED Requirements

### Requirement: Claude Code dispatches carry the effective choice
In Claude Code, instructions SHALL direct every planned dispatch to pass the agent's effective model and effort as the dispatch's model and effort parameters, resolved by reading the installed agent's need level and the project and user choice files in the documented order, and to omit a parameter that resolves to inherit. The user layer SHALL be read from the copy in the orchestrate skill, or from the source file when there is no copy. `models show` MAY be used to verify but MUST NOT be required. Instructions MUST NOT name vendor models as defaults.

#### Scenario: Dispatch in a project with a deep override
- **WHEN** the lead dispatches a `deep` agent in a project whose configuration overrides the `deep` model
- **THEN** the dispatch passes the project's model as its model parameter

#### Scenario: Nothing configured
- **WHEN** the agent resolves to inherit for model and effort
- **THEN** the dispatch passes neither parameter

#### Scenario: CLI unavailable inside the sandbox
- **GIVEN** canonkit was used only through `npx`, the sandbox blocks the npm registry, the file tools refuse `~/.canonkit/models.json` and the copy exists
- **WHEN** the lead plans a dispatch of a `standard` agent
- **THEN** the dispatch passes the user's `standard` model and effort read from the copy, without running `models show`

#### Scenario: Choice changed after the last install
- **GIVEN** the person changed the user `deep` model with `models setup` after the agents were installed
- **WHEN** the lead dispatches a `deep` agent
- **THEN** the dispatch passes the new model from the choices, not the model in the agent's frontmatter

#### Scenario: Going up a level
- **WHEN** the lead dispatches a `standard` agent for a structural decision and the person configured a `deep` level
- **THEN** the dispatch passes the `deep` level's model and effort read from the choice files

#### Scenario: Model value is not an alias
- **WHEN** the resolved model is not a model alias the Agent tool accepts
- **THEN** the dispatch omits the model parameter so the agent's frontmatter applies, and still passes a resolved effort

### Requirement: Unreadable choice files degrade to the agent file
A choice file that is missing, does not parse, or has a `version` other than 1 SHALL be skipped as a layer, and a project choice file that is a symbolic link SHALL be skipped. The user layer is the file actually read: in Claude Code the copy in the orchestrate skill, or the source file when there is no copy; in Codex the source file. When a used file is skipped, the lead MUST say which file and why. When no layer can be used, the dispatch MUST pass no model or effort, so the agent's frontmatter applies, and MUST be named "frontmatter (choices unreadable)".

#### Scenario: Newer file version
- **WHEN** the user choice file that is read declares `"version": 2`
- **THEN** the user layer is skipped, the lead reports the unsupported version, and the dispatch resolves from the remaining layers or the frontmatter

#### Scenario: Sandbox hides the user file
- **WHEN** reading `~/.canonkit/models.json` is denied, no copy is read and no project file exists
- **THEN** the dispatch passes no model or effort, is named "frontmatter (choices unreadable)", and the lead points to `canonkit doctor`

#### Scenario: Linked project file
- **WHEN** `<project>/.canonkit/models.json` is a symbolic link
- **THEN** the project layer is skipped and the lead says so
