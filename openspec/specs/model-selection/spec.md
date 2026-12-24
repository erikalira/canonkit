# model-selection Specification

## Purpose
Let each person run canonkit agents on the models and reasoning efforts their own harnesses and subscriptions actually offer, discovered at runtime and chosen by them, instead of a cross-vendor equivalence shipped in the package.

## Requirements

### Requirement: Vendor-neutral agent need level
Every agent source SHALL declare its demand as a need level `light`, `standard` or `deep`, and SHALL NOT name a vendor model. Validation MUST fail an agent with a missing or unknown need level, or with a vendor model label.

#### Scenario: Agent declares a need level
- **WHEN** an agent source declares `need: deep`
- **THEN** validation passes and the agent resolves its model through the `deep` level

#### Scenario: Agent still names a vendor model
- **WHEN** an agent source declares `model: opus` instead of a need level
- **THEN** validation fails and names the field to replace

### Requirement: No shipped cross-vendor equivalence
Canonkit SHALL NOT ship a mapping from one vendor's models or efforts to another's. Without a configured choice, a generated agent MUST omit model and effort so the harness uses the session model and its own default effort.

#### Scenario: Install with no model configuration
- **WHEN** a person installs for Claude Code and Codex with no model configuration
- **THEN** no generated agent pins a model or reasoning effort

### Requirement: Runtime discovery per harness
`canonkit models refresh` SHALL ask each supported installed harness what models and efforts it offers and record, per harness, the normalized entries with model id and supported efforts when known, plus the discovery time, harness version and source command.

#### Scenario: Claude Code reports aliases and efforts
- **WHEN** Claude Code is installed and its CLI reports model aliases and effort levels
- **THEN** the record lists those aliases as models, each with the reported efforts

### Requirement: Discovery degrades to unknown, never to failure
A harness without an adapter, or whose CLI is absent, fails or times out, SHALL be recorded as `unknown` with the reason, and the command MUST continue with the other harnesses and exit successfully.

#### Scenario: Harness not yet supported
- **WHEN** `models refresh` runs with Codex installed
- **THEN** Codex is recorded as unknown with reason "not yet supported" and Claude Code is still discovered

#### Scenario: Claude CLI output changed
- **WHEN** the Claude CLI output no longer contains recognizable model or effort information
- **THEN** Claude Code is recorded as unknown with the reason and the command exits successfully

### Requirement: Discovery is explicit and contained
Discovery SHALL run only the harness's own read-only commands, only from `models refresh`, `models setup` or a non-dry-run install. It MUST NOT read credential contents or store tokens, and a dry run MUST NOT start any program.

#### Scenario: Dry-run install
- **WHEN** `canonkit install --dry-run` runs
- **THEN** no harness program is started and the output says discovery would run

### Requirement: Person chooses from the discovered list
`canonkit models setup` SHALL present the discovered models and efforts and let the person assign one model and effort to each need level, and optionally to individual agents. A value outside the discovered list MUST be accepted only on explicit entry and recorded as unverified.

#### Scenario: Assign a level for Claude Code
- **WHEN** the person runs setup and picks a discovered Claude model and effort for `standard`
- **THEN** the chosen values are saved for Claude Code's `standard` level

#### Scenario: Choices are menus of what was discovered
- **WHEN** discovery reported models and efforts
- **THEN** setup offers them, plus inherit, as selectable lists with the current value preselected, and a model outside the list only through an explicit "other" entry

#### Scenario: Setup shows current and recommended
- **WHEN** setup asks for a level's model or effort for Claude Code or Codex
- **THEN** it first prints the level's row `level  current  marker  recommended` in the shared format, and the menu tags the matching options "(current)" and "(recommended)"
- **AND** with no current value, the recommended option is preselected; with a current value, the current one stays preselected, and the hint says which one Enter takes
- **AND** when the recommended value was not discovered, the row shows `!` with the reason and no option is tagged "(recommended)"

#### Scenario: Nothing is written before confirmation
- **WHEN** the person cancels at any question or declines the final save
- **THEN** the choices file is unchanged

#### Scenario: Offered during the interactive install
- **WHEN** the person runs `install` in a terminal without a harness flag and selects Claude Code or Codex
- **THEN** install offers the recommended-setup question before writing agents, setup runs only when the person chooses to customize, and a cancel there cancels the install
- **AND** a flag-driven or non-terminal install never asks, and writes model choices only with `--recommended`

### Requirement: Need levels are the recommended path
Setup SHALL offer need-level assignment first and present per-agent overrides as optional. Reports MUST mark per-agent overrides distinctly from level assignments.

#### Scenario: Override one agent
- **WHEN** the person keeps level assignments and adds an override for one agent
- **THEN** only that agent resolves to the override and `models show` labels it as an agent override

### Requirement: User and project configuration with override
Choices SHALL be stored in a user configuration and an optional project configuration. Per harness and agent, the effective choice MUST resolve in order: project agent override, project level, user agent override, user level, inherit. Model and effort resolve independently.

#### Scenario: Project overrides a level
- **WHEN** the user configuration sets `deep` for Claude Code and the project configuration sets a different `deep` model
- **THEN** inside that project, `deep` agents resolve to the project's model

#### Scenario: Project raises only effort
- **WHEN** the project configuration sets only an effort for `standard`
- **THEN** `standard` agents resolve to the user's model with the project's effort

#### Scenario: Nothing configured
- **WHEN** neither configuration sets a choice for a harness
- **THEN** every agent of that harness resolves to inherit

### Requirement: Project configuration stays inside the project
Project configuration SHALL affect only project-scoped agent files and dispatches inside that project. It MUST NOT change user-level installed agents or any file outside the project.

#### Scenario: Install from inside a configured project
- **WHEN** `canonkit install` runs from a project with its own model configuration
- **THEN** user-level agents are generated from the user configuration only

### Requirement: Inspect effective choices
`canonkit models show` SHALL print, per harness and agent, the effective model and effort and the layer each came from, with a machine-readable form. It MUST read stored data only and start no harness program.

#### Scenario: Show as JSON inside a project
- **WHEN** the person runs `models show --json` inside a configured project
- **THEN** the output lists each agent's resolved model, effort and source layer, or inherit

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

### Requirement: Install applies resolved choices where verified
`install` and `add` SHALL write a resolved model or effort into a generated agent only in a field that harness is verified to honor, and MUST omit any field not resolved or not verified. Reinstalling MUST remove previously written values the configuration no longer sets.

#### Scenario: Choice removed from configuration
- **WHEN** a Claude model was configured, installed, then removed from configuration and install runs again
- **THEN** the regenerated Claude agents no longer carry that model

### Requirement: Doctor reports drift without failing
`doctor` SHALL warn, not fail, when a configured model or effort is absent from the latest discovery, when a choice is unverified, or when the discovery record is missing or stale, and SHALL state that affected agents fall back to inherit. Doctor MUST use stored data and start no harness program.

#### Scenario: Configured model disappeared
- **WHEN** the latest Claude discovery no longer lists the configured `deep` model
- **THEN** doctor warns, names the model, the level and the agents affected, and exits with its usual status

### Requirement: Codex discovery reports models and their own efforts
When Codex discovery succeeds, canonkit SHALL record model IDs and each model's supported effort levels from the Codex catalog. It MUST label the experimental source and MUST NOT treat a bundled fallback as proof of account access.

#### Scenario: Codex reports a catalog
- **WHEN** `models refresh --codex` receives a valid Codex model catalog
- **THEN** the stored Codex entries contain model IDs and the effort levels reported for each ID

#### Scenario: Catalog is available without login
- **WHEN** Codex returns only its bundled catalog without authentication
- **THEN** canonkit identifies that source as bundled or unconfirmed for account access, rather than asserting that the listed models are available to the person

#### Scenario: Debug output changes or refresh fails
- **WHEN** Codex exits unsuccessfully, times out, or returns an unrecognized catalog
- **THEN** Codex discovery is recorded as `unknown` with a reason, while discovery of other selected harnesses continues

### Requirement: Codex setup ties effort to the chosen model
Codex setup SHALL offer the selected model's reported efforts only. A model or effort outside its reported pair MUST require explicit entry or retention and be marked unverified.

#### Scenario: Model has fewer effort levels
- **WHEN** the person selects a Codex model whose catalog entry supports only `low` and `medium`
- **THEN** its effort menu offers `low`, `medium`, and inherit, without effort levels from other models

#### Scenario: Existing effort conflicts with a new model
- **WHEN** the person changes the model and the previous effort is unsupported by the new model
- **THEN** setup requires a new compatible effort or inherit before saving

#### Scenario: Setup is cancelled
- **WHEN** the person cancels Codex setup or declines the save confirmation
- **THEN** the choices file is unchanged

### Requirement: Codex generated agents apply resolved choices
Canonkit SHALL write a configured Codex model and compatible effort to fields the current Codex agent format honors. It SHALL omit unresolved fields and remove previously generated fields after choices are cleared.

#### Scenario: User choice is installed
- **WHEN** a user-level Codex choice resolves to a model and effort
- **THEN** the installed agent file contains `model` and `model_reasoning_effort` with those values

#### Scenario: Choice is cleared
- **WHEN** a previously configured Codex agent resolves to inherit after reinstall
- **THEN** its generated file contains neither setting

#### Scenario: Effective pair becomes incompatible
- **WHEN** independently resolved model and effort values are incompatible in the latest catalog
- **THEN** canonkit writes neither setting for that agent, reports the conflict, and lets the agent inherit

### Requirement: Codex project choices reach project dispatches
A project Codex choice SHALL affect dispatches in that project without changing user-level installed files. `models show` SHALL identify the source of each effective field, and `doctor` SHALL warn about unverified or incompatible values using stored data only.

#### Scenario: Project overrides a core agent
- **WHEN** a project config changes a core Codex agent's model or effort and the project-scoped agent is installed
- **THEN** a dispatch of that agent in the project uses the effective project choice, while its user-level file remains based on user choices

#### Scenario: Project agent already belongs to someone else
- **WHEN** a project already has a same-name agent file that canonkit does not own
- **THEN** install preserves that file and reports that it could not apply the project override

#### Scenario: Project destination is linked
- **WHEN** a project `.codex` agent destination resolves through a link or junction outside the repository
- **THEN** install refuses the write and leaves the destination unchanged

#### Scenario: Show and doctor are read-only
- **WHEN** `models show` or `doctor` examines Codex choices
- **THEN** neither command starts Codex, and both identify conflicts or unverified choices from stored data

#### Scenario: Project core file is missing or diverges
- **WHEN** a project choice requires a core agent file that is absent, unowned, edited or stale against the current choices or agent instructions
- **THEN** `models show` reports its project file status and `doctor` warns without starting Codex

#### Scenario: Project choice is cleared before reinstall
- **WHEN** a receipt-owned project core file remains after its project choice is cleared
- **THEN** `models show` reports pending removal and `doctor` warns until a project reinstall retires it

### Requirement: Recommended per-harness model setup
Canonkit SHALL define one recommended setup per supported harness, each in that harness's own model names, never mapped across vendors. Claude Code: `deep` opus/medium, `standard` sonnet/medium, `light` haiku/low. Codex: the tier rule below, with efforts medium, medium, low. A recommended value SHALL be saved only when the latest discovery lists it for that harness; otherwise that level is left unset (inherit) and reported.

#### Scenario: Recommended Claude levels
- **GIVEN** Claude Code discovery lists `opus`, `sonnet`, `haiku` and efforts `low` and `medium`
- **WHEN** the recommended setup is applied
- **THEN** the user configuration holds `deep` opus/medium, `standard` sonnet/medium and `light` haiku/low for Claude Code

#### Scenario: Recommended value not discovered
- **GIVEN** Claude Code discovery is unknown
- **WHEN** the recommended setup is applied
- **THEN** no Claude Code level is written and the output says the levels inherit the session model until `canonkit models refresh` succeeds

#### Scenario: Existing choices
- **GIVEN** a user configuration with a Claude Code override for one agent
- **WHEN** the recommended setup is applied
- **THEN** the three level choices are replaced and the agent override is kept

### Requirement: Codex recommended models follow the tier naming rule
For Codex, the recommended model of each level SHALL be the discovered model whose id matches `gpt-<version>-<tier>`, with tier `sol` for `deep`, `luna` for `standard` and `terra` for `light`, choosing the highest version compared numerically per dot-separated part. Tiers are resolved independently. A tier with no match, or whose model does not report the recommended effort, SHALL leave that field unset and be reported.

#### Scenario: Mixed versions
- **GIVEN** Codex discovery lists `gpt-6-sol`, `gpt-6.1-sol`, `gpt-6-luna`, `gpt-6.1-terra` and `gpt-5.9-terra`
- **WHEN** the recommended setup is applied
- **THEN** `deep` is `gpt-6.1-sol`, `standard` is `gpt-6-luna` and `light` is `gpt-6.1-terra`

#### Scenario: Numeric comparison
- **GIVEN** Codex discovery lists `gpt-6.9-sol` and `gpt-6.10-sol`
- **WHEN** the deep tier is resolved
- **THEN** `gpt-6.10-sol` is chosen

#### Scenario: Missing tier
- **GIVEN** Codex discovery lists no model ending in `-terra`
- **WHEN** the recommended setup is applied
- **THEN** `light` is left unset (inherit) and the output names the missing tier

#### Scenario: Effort not reported
- **GIVEN** the chosen `light` model reports efforts `medium` and `high` only
- **WHEN** the recommended setup is applied
- **THEN** `light` is saved with that model and no effort, and the output says the effort inherits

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

### Requirement: Codex dispatches do not depend on the CLI
In Codex, instructions SHALL treat the generated agent file as the authority for an agent's own model and effort, and MUST NOT require `models show` before a dispatch. Going up or down a level SHALL read that level's model and effort from the choice files directly.

#### Scenario: Codex dispatch without the CLI
- **WHEN** the lead spawns a Codex agent and canonkit cannot run
- **THEN** the agent file's model and effort apply and the dispatch is not blocked

#### Scenario: Codex up a level
- **WHEN** the lead spawns a `standard` Codex agent for a structural decision and the person configured a Codex `deep` level
- **THEN** the spawn overrides carry the `deep` level's model and effort read from the choice files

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
