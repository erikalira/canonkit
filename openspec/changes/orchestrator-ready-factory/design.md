# Design

## Context

See proposal.md — Why. Current state that shapes the approach:

- `syncClaudeRouting` (`bin/cli.js:1341`) writes the routing block to
  `~/.claude/CLAUDE.md` and points at `~/AGENTS.md` in plain text, on purpose
  without `@`: a 2026-10-16 Windows session loaded it twice (import plus
  ancestor, paths differing in drive-letter case). The comment there,
  `reference/routing-block.md:4` and `docs/install.md:1438-1447` assume ancestor
  loading always happens. Claude Code's documented default
  (`claude-md-or-agents-md`) makes that false wherever a project has its own
  `CLAUDE.md`.
- User-settings changes already go through one consented plan:
  `prepareSecurity` builds USER rows from `compileNetworkSecurity`
  (`bin/security.js:715`), gated by a detected Claude Code version floor, and the
  recommended-setup answer (Yes / keep current / customize / `--recommended`)
  governs every listed row (install-guided-setup spec).
- `doctor` (`bin/doctor.js`) already has a `reference` check for the managed
  blocks and harness-specific reference checks. It is read-only.
- Orchestration guidance lives in `skills/orchestrate/SKILL.md` ("Relayed
  claims", "Parallel delegation", "Compact continuity and finalization").
- The Phase 14 coverage matrix does not exist yet (`docs/harness-coverage.md` is
  not in the tree).

Risk: HIGH. The change writes user-level Claude Code settings that change what
loads in every project, and edits the managed instruction blocks. Owners: Gard
(settings write, trust of loaded instructions), Archie (delivery mechanism across
harnesses and the managed-block contract). Independent review after the last edit.

## Goals / Non-Goals

**Goals:**
- The roster reaches Claude Code in projects with their own `CLAUDE.md`, through
  the documented setting, with the existing consent path.
- A failure to load it is visible in `doctor`, and the routing block carries a
  judgment fallback ("read `~/AGENTS.md` if the roster is not in context").
- Orchestrator guidance is text and one matrix: no code path depends on OpenBot.

**Non-Goals:**
- Writing to the user's project `CLAUDE.md` files or adding `@~/AGENTS.md` to
  them.
- Making the Stop gate recognize review from another session.
- The rest of Phase 14 (`doctor` reading the matrix, harness rows for Codex,
  OpenCode, Copilot). This change creates the matrix file with the orchestrator
  rows; Phase 14 fills in the rest from the same file.
- The `team-install-mode` change; wording here must hold in both delivery modes.

## Decisions

**1. Deliver the roster with the Project instructions setting, not an import.**
The installer adds `pluginConfigs["<id>"].options.instructionFiles =
"claude-md-and-agents-md"` to `~/.claude/settings.json` as one more USER row in
the recommended-setup plan.
- *Alternative: `@~/AGENTS.md` in the routing block.* Rejected: it loads the file
  twice in every project without a `CLAUDE.md` (the observed 2026-10-16 case) and
  dedup is not documented.
- *Alternative: doctor only, manual import per project.* Rejected by the user:
  every project with a `CLAUDE.md` stays broken until fixed by hand.
- Consequence accepted: with the setting, a project's own `AGENTS.md` also loads
  next to its `CLAUDE.md`. That is CanonKit's intent (the project `AGENTS.md`
  carries the specialist block), and doctor notes a `CLAUDE.md` that also
  imports `@AGENTS.md`, now redundant.

**2. Reuse the security plan's row machinery instead of a new prompt.** The row
is built next to `compileNetworkSecurity` with its own version floor and
`settingReason` text, so Yes, keep current, customize, dry run and
`--recommended` behave exactly as for the existing rows. It is not a security
key: the reason text says what it loads, and the prompt section heading stays
"USER". No new question is added (install-guided-setup forbids extra
questions after Yes).

**3. Plugin ID and floor from the detected version.** At or above 2.1.285 the ID is
`cc-plugin-agents-md@builtin`; from 2.1.277 up to 2.1.285 it is `agents-md@builtin`; below
2.1.277, or with no detected version, no row. If a reinstall finds the old ID
with the default value on a newer version, the row writes the new ID; an
explicit `claude-md` or `managed-only` under either ID is left alone. A dry run
does not probe the version and previews the row as conditional. From 2.1.277 up to
2.1.281 some sessions still read `CLAUDE.md` only, so the row is offered with a
warning and `doctor` does not report a load that depends on it as OK.

**4. Doctor computes "does the roster load here" from files, not from a session.**
It reads the effective value (managed over user; project and local ignored, as
Claude Code does), walks from the current directory up to, but not including, the
filesystem root looking for `CLAUDE.md`, `CLAUDE.local.md` and `.claude/CLAUDE.md`,
and checks whether any of them imports `~/AGENTS.md` (`@~/AGENTS.md` or the
absolute path). Under the default value, a blocking file with no import gives
WARN naming the file and both fixes. No paid session is run to confirm. This
follows the docs and the "No measurement as a precondition" rule.

**5. Routing block gets a condition and a fallback, not a guarantee.** Line 4
changes from "load as an ancestor" to: Claude Code loads `~/AGENTS.md` unless a
project `CLAUDE.md` blocks it and Project instructions is not
`claude-md-and-agents-md`; if the roster is not in context, read `~/AGENTS.md`
before dispatching. `validate` gains a check against the old claim.

**6. Session-level rules go into existing orchestrate sections.**
- The handoff card extends "Compact continuity and finalization". It is a field
  list of single-line values and references, short enough to fit in any
  orchestrator message (OpenBot's routine handoff caps at 8,000 characters; the
  card is a small fraction of that).
- "Agent messages never authorize" extends "Relayed claims" with OpenBot
  `origin: "agent"`, agent-teams teammates and queue items.
- Per-session writer isolation extends "Parallel delegation".
- Cross-session review by SHA goes into "Briefing a review" and the OpenSpec
  lifecycle (`tasks.md` line format), with the Stop-gate limit stated.
- `reference/agents-block.md` gets one line each for authorization and
  per-session worktrees, since sessions without the skill loaded still need them.

**7. Orchestrator guide and matrix are docs.** `docs/orchestrators.md` holds the
OpenBot section (sources dated 2026-12-03/06, re-checked at implementation) and
the two profile prompts. `docs/harness-coverage.md` starts with the orchestrator
× runtime rows. `validate` checks that the profile prompts do not contain the
roster table.

## Risks / Trade-offs

- [The setting changes loading in every project, not only CanonKit ones] →
  shown as a row with its reason, under the same consent; keep current and
  customize leave it out; `docs/install.md` explains how to undo it.
- [Plugin ID or values change in a later Claude Code release] → version-floored
  like the network rows; doctor reports an unknown or ignored value instead of
  claiming OK; the docs link the memory page.
- [Doctor's import detection misses an indirect import (a file imported by an
  imported file)] → doctor follows imports to the four-hop limit Claude Code
  documents. Anything it cannot resolve is reported as "unknown", never OK.
- [Third-party facts on OpenBot go stale] → each claim carries source and date;
  the guide says to re-check before relying on it.
- [Advisory gates under an orchestrator read as protection] → the matrix and
  the guide name them advisory, and the profile prompts tell the agent to ask
  the person before commit or push.

## Migration Plan

Ships in a minor release. Existing installs get the row on the next interactive
install or `--recommended` run; nothing changes without that answer. Rollback:
remove the `pluginConfigs` entry from `~/.claude/settings.json`
(`docs/install.md` names the key), or choose keep current. The routing block is resynced by
`canonkit reference`. Release notes name the behavior change for projects that
have both `CLAUDE.md` and `AGENTS.md`.
