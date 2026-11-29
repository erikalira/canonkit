# Design

## Boundaries

Keep the checks local to existing CLI helpers. Use the regular-file reader already used by tool add/remove for the two project `AGENTS.md` reads. Catch its expected unreadable-file error at the command boundary so the CLI prints a concise error and returns failure.

Run `unsafeWriteRoot` for tool-level `touches` regardless of whether a harness was selected; only harness-specific touches depend on chosen keys. Preserve the deliberate `AGENTS.md` symlink write-through behavior, while ensuring a dangling link is treated as an existing link and rejected by the reader instead of replaced.

The WSL diagnostics and detector changes are narrow seams: pass the Windows-root reader/detector through optional dependencies in the existing helpers, with production defaults unchanged. Extend path sanitization for bidi controls and Unicode line separators.

## Deferred touch names

`unsafeWriteRoot` currently parses a conservative ASCII path subset. No current registry entry uses a name containing spaces or non-ASCII characters, so widening the grammar is deferred until a real declared touch path requires it; do not weaken parsing speculatively.

## Failure handling

Non-ENOENT errors from write-root and `.gitattributes` inspection become concise refusals that identify the path and error code without exposing OS detail or a stack trace. A directory, symlink, or dangling symlink at `.gitattributes` remains a clear refusal. Unexpected failures continue to propagate where they are not part of those filesystem inspections.
