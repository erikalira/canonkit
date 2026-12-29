# Proposal

## Why

With the strict sandbox and `sandbox.autoAllowBashIfSandboxed: true`, a saved
`Bash(...)` allow rule adds no approval to most sandboxed commands in Manual or
acceptEdits mode. Auto mode, plan mode and commands auto-allow still asks about
can still use it, and it stays in the settings and would pre-approve commands
again if the sandbox were ever turned off. `doctor` only counts allow rules, so
nobody learns this.

## What Changes

- `canonkit doctor` reports a WARN per Claude settings scope that holds `Bash` or
  `Bash(...)` allow rules, only when the observed settings give the strict sandbox
  with automatic approval and the platform can run the sandbox.
- The message says when `sandbox.excludedCommands` is configured: those commands
  run outside the sandbox and still use the rules, so their rules are kept.
- Doctor reports counts only. It never edits, deletes or displays a permission.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `security-diagnostics`: adds the redundant Bash approval report.

## Impact

- `bin/security.js` (`assessClaude`) and its unit tests.
- `docs/install.md`, the doctor description.
- No settings, dependency or CLI flag change. The exit contract is unchanged.
