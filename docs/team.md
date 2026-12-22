# The team

The team has two layers. The difference is not importance — it is *when* an agent
comes in.

It is not only a conceptual difference — it is **where each layer is installed**.
Core goes to the user level and exists in every project; a specialist exists in a
project only if someone copied it there. Absence is the mechanism: an agent that
is not installed cannot be called for completeness.

## Core team

Installed at user level (`~/.claude/agents`) by
`npx canonkit install` (or, from a clone, `scripts/install.sh` on Linux/macOS and
`scripts/install.ps1` on Windows). Available for any change, in any project.

| Agent | Role |
| --- | --- |
| `product-owner` | Product — scope, acceptance criteria, metrics |
| `architect` | Architecture — boundaries, contracts, trade-offs, overengineering risk |
| `software-engineer` | Engineering — implementation, debugging, refactoring |
| `qa-reviewer` | Quality — test strategy, coverage, regression risk |
| `security-reviewer` | Security — auth, secrets, service exposure |
| `ux-reviewer` | UX — flows, UI states, accessibility, microcopy |
| `performance-reviewer` | Performance — measured budgets, measurement method, perceived speed, regressions |
| `devops` | DevOps — CI/CD, Docker, deploy readiness, observability, rollback |
| `tech-writer` | Documentation — ADRs, specs, runbooks, release notes |
| `harness-maintainer` | Maintainer — the team's configuration: agents, skills, managed blocks, which specialists a project installs |

Before 4.0 these agents had persona names (`scott`, `archie`, `bob`, `quinn`,
`gard`, `pixie`, `perry`, `pipe`, `spencer`, `virgo`). The names are public
identifiers (agent files, model choices, hook gates), so the old ones still
resolve where a name is read; see the [4.0.0 release note](release-notes/4.0.0.md)
for the full table and what `install` does with old files.

## Domain specialists

**Not installed by default.** They are versioned in this repository and copied
into the `.claude/agents/` of the project that needs them when selected in
`canonkit install` or explicitly added with `canonkit add` (see
[Specialists, per project](install.md#specialists-per-project)). They do not take
part in every change, and their absence is not a gap: it is the normal state of a
project that does not have that domain.

| Agent | Role | Install when |
| --- | --- | --- |
| `game-designer` | Game Design / Game Feel — core loop, progression, pacing, reward, difficulty, balance, economy as a game system, playtest | there is meaningful gameplay or gamification |
| `visual-designer` | UI visual design and cross-media art direction — typography, composition, spacing, colour roles, characters, environments and VFX | visual direction or coherence is at stake |
| `audio-designer` | Audio / Sound Design — sonic identity, sound palette, mix hierarchy, SFX as feedback, adaptive music, silence | sound carries meaning or identity |
| `data-analyst` | Data / Analytics / Experimentation — event taxonomy, telemetry schemas, funnels, cohorts, retention, A/B testing, guardrails | there are real users, telemetry, experiments, funnels, retention or event volume |
| `ml-engineer` | ML / Computer Vision — model, dataset, evaluation, confidence, traceability | there is extraction from unstructured data or prediction |

A specialist comes in when its domain is in play, not for completeness. Pulling
the visual-designer into a change with no visual surface, or the data-analyst
into a change with no data-backed decision, is bureaucracy — exactly what the split exists to avoid.

## Boundaries that tend to confuse

The ones that involve a specialist travel in that specialist's `description`, so
they only load in the project that installed it; the global block carries only
the boundary between core agents (devops / performance-reviewer / ux-reviewer).

- **product-owner defines what success means; data-analyst defines how to measure it correctly.**
- **ux-reviewer decides whether the interface is understandable and accessible; visual-designer
  decides whether it is coherent and recognizable.** Aesthetics never override
  accessibility.
- **ux-reviewer owns interface states; game-designer owns gameplay states when installed and applicable.**
  visual-designer defines visual expression; audio-designer defines audio expression when installed.
  An ordinary menu, form or HUD layout does not require gameplay or game-art review.
- **ux-reviewer sets task/reading priority, necessary information, responsive interaction
  and motion purpose/continuity/access requirements; visual-designer defines typography,
  scale, spacing, composition and motion language within them.** software-engineer implements,
  qa-reviewer verifies; architect retains shared contracts and performance-reviewer measurement/budgets.
  No automatic review chain follows. Optional UI/game-art packs deepen procedures
  without creating owners; established work remains possible without them. A
  missing owner for a new visual direction is disclosed, not installed implicitly.
  LOW local changes use focused checks rather than a new direction or full audit.
- **data-analyst owns product analytics; devops owns operational observability and
  everything that runs in production.**
- **devops owns whether the system is up and observable; performance-reviewer owns whether it is
  fast enough for a person.** ux-reviewer owns what the user sees; performance-reviewer, what the user
  waits for. Only performance-reviewer loosens a performance budget.

## Conventions

These are the conventions every agent file follows; `scripts/validate.sh` checks
the ones that can be checked mechanically (see [maintaining.md](maintaining.md#validation)).

- **Explicit authority.** Each agent declares what it may veto, what it may ask
  for, and what it cannot decide alone.
- **When the veto is overruled.** Agents with veto power (`architect`, `security-reviewer`,
  `qa-reviewer`, `product-owner`, `ux-reviewer`, `tech-writer`, and the specialists `game-designer`, `visual-designer`,
  `audio-designer`, `data-analyst`) also say what to do when overruled: record the open risk, the
  condition that makes it materialize, the cost of fixing it later, and the
  observable signal — then support the chosen implementation.
- **Proportionality.** Every agent classifies LOW / MEDIUM / HIGH before
  recommending, and states what *not* to do on LOW. The scale lives once, as the
  **Risk scale** in the `AGENTS.md` block; an agent file adds only what its domain
  raises.
- **Short report.** Every agent opens with its verdict, reports only the fields
  that have content, and stays under ~25 lines unless asked for more — the report
  lands in the caller's context and is re-read on every later turn.
- **No assumed context.** Agents look for existing context first and declare gaps
  explicitly instead of inventing evidence.
- **Escalation.** Agents name the owner when a decision leaves their authority.
  Because a subagent cannot spawn another, escalation surfaces in the agent's
  report for you to route.
- **Specialists on demand.** game-designer, visual-designer, audio-designer, data-analyst and ml-engineer come in by domain,
  not for completeness. They are not installed with the core and must not be
  called on LOW changes just to complete the list. The rule is held up by
  installation, not only by reading discipline: if the domain does not exist in
  the project, the agent is not there.

## Engineering delivery

software-engineer uses hypothesis-driven debugging, revisiting assumptions after repeated
failed fixes. Completion reports use the existing `orchestrate` skill's
[evidence-based completion protocol](../skills/orchestrate/SKILL.md#evidence-based-completion):
claims distinguish current evidence, incomplete checks and unresolved failures.
LOW work keeps focused validation. Offline instruction checks demonstrate
integrity, not model obedience; behavioral efficacy remains **UNMEASURED**
without model measurements.

product-owner reuses clear requirements, adding clarification only for consequential
unknowns; OpenSpec artifacts remain authoritative where present. qa-reviewer's existing
review reports requirements compliance and technical quality separately, without
adding reviewers. product-owner retains scope authority. software-engineer favors a failing regression
test before a correction when useful and practical; documentation and trivial
edits need no TDD ceremony, and unavailable pre-fix execution is stated honestly.

For a long-session handoff or finalization, use the same skill's
[compact continuity procedure](../skills/orchestrate/SKILL.md#compact-continuity-and-finalization).
Reference the existing change, known work state, evidence and next step;
implementation readiness does not grant permission to commit, merge or clean up
worktrees.

## Learning loop

For changes motivated by a mistake, harness-maintainer uses the on-demand `learning-loop`
skill to prepare a sanitized proposal and qa-reviewer reviews the eval evidence.
The [learning-loop guide](learning-loop.md) explains the proposal, authorization
and expiry rules.

## Integration Review

Specialized reviews each optimize their own dimension. That produces one specific
failure: **locally excellent, globally incoherent** — each recommendation is right
in isolation, and together they do not form a solution.

For **MEDIUM or HIGH changes that involve multiple disciplines**, after the
specialized reviews and before closing the decision, the main agent — whoever is
orchestrating, not a new agent — runs an Integration Review.

It is not an agent. It is not an artifact. It is a step of reading the whole, done
by whoever gathered the reviews. The full procedure lives in the `orchestrate`
skill; `AGENTS.md` keeps only the always-loaded line that says to run it.

1. Do the specialists' recommendations contradict each other?
2. Did any property improve by sacrificing another in an undocumented way?
3. Is the end-to-end flow still coherent?
4. Is there a gap between responsibilities/handoffs, or a risk that fell between
   two agents?
5. Is the solution still the smallest sufficient one?
6. Are product, UX, engineering, security, quality and operations still aligned?
7. Only if game-designer/visual-designer/audio-designer/data-analyst took part: is it still fun and understandable,
   coherent with the art direction, is what matters still audible, is the
   hypothesis measurable without unnecessary collection?

A LOW change does not go through an Integration Review.

When the step finds a contradiction, the result is a named escalation to the
owner of the decision — not an average of the two recommendations.
