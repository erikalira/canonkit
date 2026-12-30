# Harness coverage

Owner: canonkit maintainers (tech-writer). Last reviewed: 2026-12-13.

Which CanonKit controls act in a given environment. It covers orchestrator and
runtime pairs only; rows for the harnesses without an orchestrator are roadmap
Phase 14. Until then, see [hooks.md](hooks.md#codex-and-opencode). How to run
under an orchestrator is in [orchestrators.md](orchestrators.md).

| Status | Meaning |
| --- | --- |
| enforced | The mechanism acts without the model's cooperation, according to the cited source. |
| advisory | Do not rely on it: it holds only as instruction text, or no source shows the mechanism acting here. |
| absent | It is not offered or not loaded. |

No row was verified by running CanonKit inside OpenBot. "Enforced" means
documented, and "inferred" marks a conclusion the source does not state outright.
Both tables assume hooks wired with `--wire-hooks` at user level; without that,
no hook row applies.

## Sources

All read 2026-12-13.

| Id | Source |
| --- | --- |
| R | [OpenBot README](https://github.com/nightly-labs/openbot) |
| P | [OpenBot providers](https://github.com/nightly-labs/openbot/blob/main/docs/architecture/providers.md) |
| A | [OpenBot agents](https://github.com/nightly-labs/openbot/blob/main/docs/architecture/agents.md) |
| S | [Agent SDK permissions](https://code.claude.com/docs/en/agent-sdk/permissions) |
| F | [Claude Code features in the Agent SDK](https://code.claude.com/docs/en/agent-sdk/claude-code-features) |
| M | [Claude Code permission modes](https://code.claude.com/docs/en/permission-modes) |
| H | [CanonKit hooks and gates](hooks.md#codex-and-opencode) |

## OpenBot + Claude Code

"Setup" is OpenBot's "Use my Claude Code setup", off by default (P). With it off,
OpenBot copies only the `env` of your Claude settings (P), so what depends on
your user settings is inferred to be missing.

| Control | Setup on | Setup off | Basis |
| --- | --- | --- | --- |
| `git-bypass` block | enforced | absent (inferred) | A hook deny applies under `bypassPermissions` (S); filesystem hooks load with their settings source (F) |
| `secret-block` | enforced | absent (inferred) | Same (S, F) |
| `shell-file-access`: deny file reads and writes through the shell | enforced | absent (inferred) | Same (S, F). A tripwire, not a sandbox (H) |
| `git`: confirm commit and push | advisory | absent (inferred) | A hook `ask` under bypass is not documented (S, M) |
| `gh`: confirm commands that change GitHub state | advisory | absent (inferred) | Same (S, M). Not a security boundary (H) |
| `secret-ask` | advisory | absent (inferred) | Same (S, M) |
| `high-risk-surface`: edits and shell writes | advisory | absent (inferred) | Same (S, M) |
| `perf-budget`: edits, and only performance-reviewer loosens a budget | advisory | absent (inferred) | Same (S, M) |
| `definition-of-done`: no self-merge on HIGH | enforced (inferred) | absent (inferred) | A Stop hook is not a permission decision, and hooks still run under bypass (S, F). A review from another session is not recognized |
| `dispatch-log` | enforced (inferred) | absent (inferred) | Hooks still run under bypass (S, F) |
| `context-size`: context reminder | enforced (inferred) | absent (inferred) | Same (S, F) |
| Instructions, roster, agents and skills | advisory | absent (inferred) | Text the model follows; user files need their settings source (F, P) |
| CanonKit's sandbox and permission settings | advisory | advisory | "not a security boundary" (R). The source does not say whether project settings load with setup off |

## OpenBot + Codex

OpenBot drives Codex through the Codex App Server (R). The pages read do not say
whether it runs the hooks in `$CODEX_HOME/hooks.json`. Codex also skips a new or
changed hook until you trust it in `/hooks` (H).

| Control | Status | Basis |
| --- | --- | --- |
| `git-bypass` block | advisory | Native Codex denies (H); not documented under OpenBot (R, P) |
| `secret-block` | advisory | Same (H, R, P) |
| `shell-file-access` | absent | Not offered in Codex (H) |
| `git`: confirm commit and push | advisory | The Codex adapter cannot ask (H); `approvalPolicy: never` (R) |
| `gh`: confirm commands that change GitHub state | advisory | By judgment in Codex (H). Not a security boundary |
| `secret-ask` | advisory | By judgment in Codex (H) |
| `high-risk-surface` | advisory | By judgment in Codex (H) |
| `perf-budget`: including only performance-reviewer loosens a budget | advisory | By judgment in Codex (H) |
| `definition-of-done`: no self-merge on HIGH | absent | Not offered in Codex (H) |
| `dispatch-log` | absent | Not offered in Codex (H) |
| `context-size` | absent | Not offered in Codex (H) |
| Instructions and skills | advisory | Text the model follows; how OpenBot loads them is not documented (P) |
| Sandbox and permission restrictions | absent | CanonKit writes none for Codex (H), and agents run with `danger-full-access` (R) |

## Neither runtime

GitHub Copilot has no canonkit hook, so no gate applies there, the `gh` one
included. The `gh` gate is a command-pattern tripwire, **not a security
boundary**, in every harness ([what it does not see](hooks.md#gh-commands-that-change-github)).

OpenBot does not lock files and its tasks share the workspace (A). Worktree
isolation is an instruction, so it is advisory.
