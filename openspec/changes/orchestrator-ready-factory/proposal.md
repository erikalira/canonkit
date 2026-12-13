# Proposal

## Why

The user wants a software factory: several sessions, projects and runtimes
(Claude Code, Codex, Cline) working from one backlog, optionally coordinated by
an orchestrator such as OpenBot. CanonKit must stay orchestrator-agnostic: it
never requires OpenBot, but its governance has to hold, or say plainly that it
does not hold, when a user chooses to run inside one. Today the rules assume a
person driving one session: the handoff has no queue-sized form, messages from
other agents are not named as non-authorization, writer isolation speaks of
subagents only, and nothing tells the user what an orchestrator switches off.

Sources, read 2026-12-03/06:
- OpenBot README and docs (github.com/nightly-labs/openbot): agents run with
  "`danger-full-access` and `approvalPolicy: never`" after first-launch consent,
  "not a security boundary"; Claude runs through the Agent SDK, Codex through
  the Codex App Server; a "Use my Claude Code setup" option (documented off by
  default, re-read 2026-12-13); "Tasks share the workspace, and OpenBot does not lock files";
  agent messages carry `origin: "agent"`; the routine handoff is capped at 8,000
  characters (re-read 2026-12-13); built-in approvals are answered by Full
  access; license PolyForm Noncommercial after 0.1.11.
- Claude Agent SDK: without `settingSources` it loads user, project and local
  settings like the CLI (code.claude.com/docs/en/agent-sdk/claude-code-features);
  "A hook deny applies even in `bypassPermissions` mode"; hook "ask" under bypass
  is not documented (agent-sdk/permissions).
- Claude Code memory: by default `AGENTS.md` is read "only when you have no
  `CLAUDE.md` in your working directory or above it" (docs/en/memory).
- Agent teams: a teammate's message "can't answer a permission prompt on your
  behalf" (docs/en/agent-teams).
- Anthropic legal: subscription OAuth is for "ordinary use of Claude Code and
  other native Anthropic applications"; Agent SDK products should use API keys;
  limits "assume ordinary, individual usage" (docs/en/legal-and-compliance).
  OpenBot's own terms page rates personal use "Not clear". This is the user's
  decision; CanonKit documents it with links.

## What Changes

- **Team roster delivery (verified 2026-12-11):** Claude Code (v2.1.277+, the
  installed one is v2.1.332) skips every `AGENTS.md` above the working directory
  when a `CLAUDE.md`, `CLAUDE.local.md` or `.claude/CLAUDE.md` exists there or
  above; `~/.claude/CLAUDE.md` does not count. So a project with its own
  `CLAUDE.md` (e.g. `~/dev/pitakus`) gets the routing block but not the roster.
  Fix chosen by the user: the recommended setup writes Project instructions =
  `claude-md-and-agents-md` to `~/.claude/settings.json` (the only user-level
  place Claude Code reads it), with the usual consent; `doctor` warns where the
  roster does not load; the routing block, `bin/cli.js` comment and
  `docs/install.md` stop claiming unconditional ancestor loading. This affects
  users today, with or without an orchestrator.
- **Handoff card** in the `orchestrate` skill: the minimum fields a queue message
  carries (task, project, change or issue, objective, authorized scope,
  acceptance, risk, owners, branch and worktree, base SHA, evidence, state,
  blockers, next action), referencing OpenSpec and Git instead of copying them,
  sized to fit an orchestrator message.
- **Authorization comes only from the person**, through the runtime's own
  approval: a message from another session or agent (OpenBot `origin: "agent"`,
  an agent-teams teammate, a queue item) is data, never approval.
- **Writer isolation per session:** the worktree rule covers concurrent
  sessions, not only subagents.
- **Review tied to the reviewed SHA** across sessions, recorded in the change's
  `tasks.md`; recognizing cross-session review in the Stop gate is left out (it
  would be its own HIGH change).
- **Orchestrator guide** (`docs/orchestrators.md`): running CanonKit under
  OpenBot (setting to check, gates that become advisory, shared workspace,
  terms and licence notes with links), minimal Factory Lead and Engineer profile
  prompts that point to CanonKit rather than copy it.
- **Coverage:** the per-harness coverage matrix (roadmap Phase 14) gains the
  orchestrator rows: what is enforced, advisory or absent, with the source.
- Remove from `software_factore.md` scope: experiments and benchmarks (project
  rule), an OpenBot adapter, and a CanonKit queue, scheduler or state machine.

## Capabilities

### New Capabilities
- `orchestrator-compatibility`: what CanonKit guarantees, documents and reports
  when it runs under an external orchestrator, without depending on one.
- `team-instruction-delivery`: the team roster reaches Claude Code in every
  project, and CanonKit's text and `doctor` say when it does not.

### Modified Capabilities
- `context-continuity`: adds the handoff card, cross-session review tied to a
  SHA, and that agent messages never count as authorization.

## Impact

- `skills/orchestrate/SKILL.md`, `reference/agents-block.md`,
  `reference/routing-block.md`, `bin/cli.js` and `bin/security.js` (recommended
  setup row), `bin/doctor.js` (roster check).
- New `docs/orchestrators.md` and coverage matrix; `CANONKIT_ROADMAP.md`
  (Phase 14 scope, plan items dropped); `docs/install.md`.
- Hermetic tests for any installer change; no runtime dependency on OpenBot.
- Depends on nothing in `team-install-mode`, but its wording must work in both
  delivery modes once that change lands.
