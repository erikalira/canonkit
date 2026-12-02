# Evidence

## 5.1 Manual resolution against `models show` (2026-12-02)

The resolution was done in a sandboxed Claude Code session (2.1.332), in `/home/lira/dev/canonkit`, following
only the new `orchestrate` text, with no CLI call:

| Step | Observation |
|---|---|
| Repo root | `git rev-parse --show-toplevel` → `/home/lira/dev/canonkit` |
| Project file | `.canonkit/models.json` missing (not a link) → project layers skipped |
| User file | `~/.canonkit/models.json` readable under the sandbox, `"version": 1`, no `agents` entries |
| bob | `need: standard` (`~/.claude/agents/bob.md`) → user level `standard`: `sonnet` / `medium` |
| archie | `need: deep` (`~/.claude/agents/archie.md`) → user level `deep`: `opus` / `medium` |
| Alias check | `sonnet` and `opus` are Agent tool aliases → both passed as `model` |

`canonkit models show --json` gave the same values: bob `sonnet`/`medium` and archie `opus`/`medium`, each from the user level. The
two paths agree.

Limits:

- `canonkit` is on this machine's PATH, so the CLI was available. The check proves that the text is enough without
  calling it, not that `npx` fails in the sandbox; that failure is the reported motivation, not a reproduction.
- The project layer and the error paths (a version other than 1, a linked file) were checked by reading the text,
  not by running them.
