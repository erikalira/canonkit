# Proposal

## Why

CanonKit delivers its team only as subagents. Some harnesses have no custom
agents (Cline: subagents are generic and absent from its VS Code/JetBrains
extensions; it does support Agent Skills), and many users prefer one
conversation without subagents. Today those users get no team at all, or a
roster that tells the lead to dispatch agents it cannot start. Official
guidance also favors the main conversation for sequential work that shares
context, which is what a MEDIUM implementation is.

Sources, read 2026-12-03/06:
- Claude Code subagents: keep work in the main conversation when "Multiple
  phases share significant context", for a "quick, targeted change", or when
  "Latency matters. A subagent ... starts fresh"; subagent requests "count
  toward the same usage limits" (code.claude.com/docs/en/sub-agents). The
  `skills:` frontmatter field injects "the full content of each listed skill"
  at subagent startup.
- Claude Code skills: descriptions load every turn, bodies only when invoked
  (code.claude.com/docs/en/skills).
- Anthropic, multi-agent research system: multi-agent runs use about 15x the
  tokens of chat; "most coding tasks involve fewer truly parallelizable tasks".
- Codex subagents: they "use more tokens"; a single agent is more economical
  for simple or sequential tasks (learn.chatgpt.com/docs/agent-configuration/subagents).
- Cline: skills in `.cline/skills/`, `.claude/skills/`, `~/.cline/skills/`;
  rules from `AGENTS.md` and `~/.agents/AGENTS.md`; no user-defined agents
  (docs.cline.bot customization/skills, cline-rules, features/subagents).

No measurement precedes this change (project rule "No measurement as a
precondition").

## What Changes

- Install asks, per harness, how to deliver the team: **Agents
  (recommended)** or **Skills**. A harness without custom agents (Cline) offers
  Skills only. Non-interactive installs keep agents unless a flag selects skills.
- Skills mode generates one skill per role from the same `agents/*.md` source
  (no hand-kept copies), with the role's mission, authority, boundaries and
  procedures; procedures in `skills/orchestrate/roles/` are reused, not copied.
- Switching mode removes the previous format, so a role is never installed twice.
- The team block is written in neutral terms ("consult security-reviewer"), with one short
  paragraph per mode that defines consulting: dispatch the agent, or load the
  skill. Harness-specific blocks are generated for each mode; Cline gets its own
  target (`~/.agents/AGENTS.md` and `~/.cline/skills/`, to be confirmed in design).
- **Who implements**: at MEDIUM the lead implements inline by default; software-engineer is
  dispatched when delegation buys something concrete (parallel writers in
  separate worktrees, or work whose output would crowd the lead's context).
  HIGH keeps software-engineer. In skills mode the lead always implements, with software-engineer's skill.
- Independent review in skills mode: loading a reviewer's skill in the same
  conversation gives knowledge, not independence. A HIGH change is reviewed in
  a clean session or task carrying the diff, SHA and acceptance criteria. The
  Stop gate is adapted to require that evidence instead of a dispatched agent.
  **This part is HIGH** (gate behavior): architect and security-reviewer review it.
- Install warns, when Skills is chosen, what is lost: per-role model and effort,
  tool restriction by `access`, and same-conversation independence.

## Capabilities

### New Capabilities
- `team-role-delivery`: how the team's roles are delivered to a harness (agents
  or skills), generated from one source, one format per harness at a time, and
  how review independence is met in each format.

### Modified Capabilities
- `install-guided-setup`: adds the per-harness delivery-mode question, its
  default, the non-interactive flag and the skills-mode warning.
- `agent-tool-access`: states that `access` has no effect in skills mode and
  that install says so instead of implying a restriction.

## Impact

- `bin/cli.js` (install flow, generators, uninstall/switch), `reference/*-block.md`
  (neutral wording, mode paragraphs, Who implements), new Cline target.
- `hooks/canonkit-hook.js` Stop gate (HIGH: review evidence in skills mode).
- `agents/*.md` wording that assumes a separate context ("report to the caller").
- `evals/routing-cases.json` hermetic contract for the new Who implements rule;
  install e2e tests across Node 22/24 on Ubuntu, macOS and Windows.
- `docs/install.md`, `docs/team.md`, `README.md`, release notes (tech-writer).
- Out of scope: orchestrators and the factory handoff (change
  `orchestrator-ready-factory`); per-role mixing of formats.
