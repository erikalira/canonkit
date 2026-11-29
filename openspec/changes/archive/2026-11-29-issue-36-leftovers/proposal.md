# Proposal

## Why

Issue #36 still has several independent edge cases in project file reads, write target checks, and WSL diagnostics. Closing them makes tool integration fail safely and gives its security behavior testable boundaries.

## What Changes

- Check declared tool write paths even when the tool has no harness.
- Refuse non-regular `AGENTS.md` reads in project installation and tool listing without hanging.
- Return actionable preflight failures for `.gitattributes` filesystem errors and invalid targets.
- Improve WSL missing-git diagnostics and make the Windows-root filter testable.
- Preserve dangling `AGENTS.md` links safely, sanitize bidi and line separators in displayed paths, and allow injection of the Windows-only binary detector.
- Keep unsupported touch names with spaces or non-ASCII deferred until a registry entry needs them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-tool-safety`: extend path checks and regular-file read guarantees to all affected integration flows.

## Impact

`bin/cli.js`, `bin/security.js`, related CLI/security tests, and the project-tool-safety specification. No dependency or public command syntax changes.
