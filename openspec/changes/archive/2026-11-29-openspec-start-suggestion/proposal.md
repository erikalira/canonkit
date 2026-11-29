# Proposal

## Why

The OpenSpec change lifecycle in the `orchestrate` skill, and the OpenSpec tool
block written into each project's `AGENTS.md`, only cover a change that is
already selected. Nothing says when to open one, so in a project that uses
OpenSpec, multi-session MEDIUM/HIGH work starts without a change and its
acceptance criteria and decisions live only in the conversation.

## What Changes

- **Start rule.** When the project already uses OpenSpec, no change is selected,
  and the work is MEDIUM/HIGH and either spans sessions or has acceptance
  criteria and decisions worth keeping, the agent asks the user whether to
  explore first (`/opsx:explore`, when the problem is still ambiguous), propose
  the change (`/opsx:propose`, when the scope is clear), or continue without a
  change. The recommended option comes first. The agent never opens a change on
  its own.
- LOW work never triggers the question, and projects without OpenSpec get no
  suggestion to adopt it.
- The rule is added to the lifecycle in `skills/orchestrate/SKILL.md`, pointed
  at from the `tools/openspec.md` body, summarized in `docs/tools.md` and
  covered by a routing eval case.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `product-discovery`: adds the requirement to suggest an OpenSpec change when
  qualifying work starts.

## Impact

- Files: `skills/orchestrate/SKILL.md`, `tools/openspec.md`, `docs/tools.md`,
  `evals/routing-cases.json`, `test/eval.test.js`.
- The repository's own `AGENTS.md` carries a generated copy of the tool block and
  needs regenerating.
- Risk: MEDIUM (team configuration shipped to every project). No auth, contract,
  migration or new service.
