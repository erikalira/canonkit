## ADDED Requirements

### Requirement: Bash approvals made redundant by the sandbox are reported
When the platform can run the sandbox and the observed Claude settings enable it with `failIfUnavailable: true`, `allowUnsandboxedCommands: false` and `autoAllowBashIfSandboxed: true`, `doctor` SHALL report, per settings scope, how many `Bash` or `Bash(...)` allow rules it holds, as rules that add no approval to most sandboxed commands in Manual or acceptEdits mode, that auto mode, plan mode and commands auto-allow still asks about can still use, and that would still pre-approve commands if the sandbox were turned off. It SHALL NOT display rule values, edit or delete permissions, or change its exit status for this report.

#### Scenario: Saved Bash approvals under the strict sandbox
- **GIVEN** the strict sandbox with automatic approval and no `sandbox.excludedCommands`
- **WHEN** a settings scope holds Bash allow rules
- **THEN** doctor reports WARN with that scope and the number of Bash rules, and says no excluded command was observed
- **AND** no settings file is changed

#### Scenario: Overlap with saved approvals
- **WHEN** a scope holds Bash allow rules and the existing `saved-approvals` WARN also fires for it
- **THEN** both lines are reported: `saved-approvals` counts every explicit allow rule of the scope and `redundant-approvals` counts the Bash subset of that count, so the numbers describe the same rules and are not added together

#### Scenario: Commands excluded from the sandbox
- **WHEN** an observed scope configures `sandbox.excludedCommands`
- **THEN** the report says to keep the rules for those commands, which run outside the sandbox and still use them

#### Scenario: Rules that still decide something
- **WHEN** the sandbox profile is not strict, automatic approval is not explicitly enabled, the platform cannot run the sandbox, or a settings scope cannot be read
- **THEN** doctor reports nothing about redundant Bash approvals
