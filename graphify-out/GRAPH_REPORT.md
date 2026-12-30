# Graph Report - canonkit  (2026-12-29)

## Corpus Check
- 274 files · ~561,598 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 13 file(s) not represented in the graph (top: (none) 9, .jsonc 1, .css 1)

## Summary
- 3630 nodes · 7623 edges · 225 communities (188 shown, 37 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 260 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3000a4cb`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- hook-wiring.js
- ref_node_url
- main.tsx
- Requirements
- InstallManifest
- security.js
- tests/run.sh
- tools.js
- cli-install.test.js
- ref_node_path
- Requirements
- Requirements
- validate.mjs
- models-command.js
- Broker
- Requirements
- Requirements
- roster-check.js
- validate-python.py
- serve.js
- dashboard.test.js
- security-cli.test.js
- package.json
- Requirements
- Requirements
- install-catalog.js
- Requirement: User-invoked branch review
- Requirement: Doctor reports whether the roster reaches Claude Code
- uninstall.test.js
- ADR 0001 — `canonkit tool`: um namespace próprio, que só integra
- canonkit-hook.js
- Requirements
- Requirements
- Requirements
- installDistribution
- StackPackStore
- doctor
- Requirement: Every segment of a write target is checked
- cli-tools.test.js
- model-config.js
- Requirements
- Requirements
- hook-core.test.js
- hook-opencode.test.js
- Requirements
- Requirement: Read model classifies recent session activity
- repositoryRoot
- scripts
- context
- canonkit-codex.js
- allowRead
- canonkit-hook.test.js
- recommended-models.test.js
- model-discovery.js
- Orchestrate
- hook-codex.test.js
- Requirements
- Requirements
- canonkit
- managed-files.js
- decide
- data-analyst.md
- data-analyst.agent.md
- Requirement: Suggest an OpenSpec change when qualifying work starts
- Subagents
- audio-designer.md
- software-engineer.md
- tech-writer.md
- Requirement: The final call is waited for or flagged
- install-report.js
- canonkit-opencode.js
- check-enforced.mjs
- architect.md
- game-designer.md
- ADR 0006 — Modelo e effort escolhidos pela pessoa, a partir do que o harness informa
- performance-reviewer.md
- qa-reviewer.md
- security-reviewer.md
- cli.js
- graph-model.d.ts
- eslint-no-import-cycle.mjs
- Requirements
- devDependencies
- software_factore.md
- 3. Princípios arquiteturais
- factory_broker.py
- compilerOptions
- configFor
- Backlog cycle
- 10. Matriz de capacidades do OpenBot
- PARTE IV — MVP DA FÁBRICA DE SOFTWARE
- PARTE IX — ROADMAP INCREMENTAL
- devops.md
- ml-engineer.md
- product-owner.md
- ux-reviewer.md
- .github/skills/openspec-explore/SKILL.md
- .opencode/skills/openspec-explore/SKILL.md
- visual-designer.md
- sandbox-files.js
- OpenSpec Agent
- opsx-explore.prompt.md
- pipeline.sh
- doctor.js
- 58. Relatório final
- harness-maintainer.md
- ADDED Requirements
- Requirement: Native approval modes remain authoritative
- Learning loop
- PARTE V — EVOLUÇÃO SKILL-FIRST DO CANONKIT
- 40. Dashboard existente
- Rendered interface review
- ADR 0005 — Contexto inflado se resolve com handoff manual
- main
- scanTranscript
- ghMutation
- Requirement: Restrictive and reversible installation lifecycle
- Branch review
- main
- PARTE X — IMPLEMENTAÇÃO, TESTES E ENTREGA
- Interface design
- claude-hooks.js
- highRisk
- Requirement: Weaker repository values require confirmation
- Requirement: Claude Code dispatches carry the effective choice
- README.md
- Security policy
- devops: operational checklists
- Go
- Kotlin
- Swift
- Go
- Q: Como avaliar de 0 a 10 a qualidade e o ROI das instrucoes instaladas pelo canonkit?
- execution-model.js
- repo.sh
- Requirement: Strict sandbox configuration preserves explicit requirements
- Requirement: Person chooses from the discovered list
- Context tune
- PARTE VI — GOVERNANÇA E EXECUÇÃO MULTIAGENTE
- C# / .NET
- Game art direction
- Java
- Python
- React
- Rust
- TypeScript
- React
- Frontend third-party notices
- globList
- Requirement: Network authorization remains outside repository control
- broker/factory-gh
- Requirement: Repository data boundary and limited exceptions
- Requirement: Security changes follow the install's recommended-setup answer
- Requirement: The approved strict network setting has trusted global scope
- Requirement: Codex recommended models follow the tier naming rule
- .task
- test_broker.py
- Requirement: Capability-based environment selection
- Requirement: Telemetry read stays outside the recommended set
- Requirement: Codex discovery reports models and their own efforts
- scheduler.sh
- Requirement: Codex setup ties effort to the chosen model
- Requirement: Recommended per-harness model setup
- Requirement: Unreadable choice files degrade to the agent file
- Requirement: User choices have a copy the file tools can read
- performance-reviewer: measurement procedure
- Backlog da fábrica
- readBash
- Requirement: Telemetry read exception is opt-in and confirmed
- repository
- dashboard/package.json
- src/package.json
- Q: quais desses ajustes ainda fazem sentido?
- hooks/package.json
- routing-block.md
- add-specialist.sh
- install-reference.sh
- install.sh script
- validate.sh script
- software-engineer-screens.md
- PROVENANCE.md
- agentName
- fmtDate
- FORMER_NAMES
- human
- observationNodeId
- recentSelection
- roleOf
- short
- showAllRecent
- stableLaneOrder
- timelineAgents
- Q: agora falta o passo 9 do handoff!
- common.sh
- Requirement: User and project configuration with override
- Design
- Quickstart
- rowText
- json
- .request
- sandbox.sh
- sh
- FakeGitHub
- Wire
- guard.sh
- Fábrica de software
- Base
- compileRuntimeReads
- Proposal
- Broker de credenciais
- prompt.md
- PullRequestTests
- .check_workflows_current
- setup.sh
- agent-access.js
- Requirement: Reinstallation migrates attributable legacy Claude hooks
- Requirement: Actionable native remediation and honest entry-point scope
- opencode-plugin.mjs
- Requirement: Codex dispatches do not depend on the CLI

## God Nodes (most connected - your core abstractions)
1. `new_project()` - 97 edges
2. `factory()` - 95 edges
3. `eq()` - 91 edges
4. `doctor()` - 74 edges
5. `has()` - 51 edges
6. `Broker` - 50 edges
7. `installDistribution()` - 37 edges
8. `mode()` - 33 edges
9. `InstallManifest` - 31 edges
10. `App()` - 31 edges

## Surprising Connections (you probably didn't know these)
- `Check for context` --references--> `context()`  [INFERRED]
  .github/prompts/opsx-explore.prompt.md → bin/cli.js
- `Check for context` --references--> `context()`  [INFERRED]
  .github/skills/openspec-explore/SKILL.md → bin/cli.js
- `Check for context` --references--> `context()`  [INFERRED]
  .opencode/skills/openspec-explore/SKILL.md → bin/cli.js
- `Scenario: Missing or outdated copy` --references--> `doctor()`  [INFERRED]
  openspec/specs/model-selection/spec.md → bin/doctor.js
- `Commands` --references--> `doctor()`  [INFERRED]
  README.md → bin/doctor.js

## Import Cycles
- None detected.

## Communities (225 total, 37 thin omitted)

### Community 0 - "hook-wiring.js"
Cohesion: 0.09
Nodes (66): uninstallGlobal(), asksByHand(), asksNotInEffect(), checkClaudeWiring(), checkCodexHook(), checkCodexHookFiles(), checkCodexHookWiring(), checkForwarder() (+58 more)

### Community 1 - "ref_node_url"
Cohesion: 0.12
Nodes (35): parseAgent(), PACKAGE_ROOT, readStackPack(), STACK_PACK_IDS, TARGETS, validateStackPacks(), agentDefinition(), CASES (+27 more)

### Community 2 - "main.tsx"
Cohesion: 0.07
Nodes (57): addSelection(), agentName(), arrangeGraph(), byRecency(), fmtDate(), FORMER_NAMES, graphFor(), human() (+49 more)

### Community 3 - "Requirements"
Cohesion: 0.09
Nodes (21): agent-naming Specification, Purpose, Requirement: A file CanonKit does not own is not overwritten, Requirement: Agents are identified by role, Requirement: Model choices under old names still apply, Requirement: Old names remain recognized in evidence, Requirement: Old specialist names are accepted by add and remove, Requirement: Upgrade retires owned old-named files (+13 more)

### Community 4 - "InstallManifest"
Cohesion: 0.08
Nodes (39): absent(), atomic(), digest(), exclusivePrivate(), InstallManifest, read(), regularPath(), removeManagedBlock() (+31 more)

### Community 5 - "security.js"
Cohesion: 0.07
Nodes (46): applySecurityAnswer(), compileUserSettings(), resolveInstallProjectTarget(), settingReason(), scopedSecurityManifest(), ALLOW_READ, applyRuntimeReads(), assessClaude() (+38 more)

### Community 6 - "tests/run.sh"
Cohesion: 0.07
Nodes (131): add_hook(), blocked_by(), cfg_edit(), check(), ci_fails(), conflict_setup(), eq(), factory() (+123 more)

### Community 7 - "tools.js"
Cohesion: 0.08
Nodes (51): readInstallCatalog(), toolList(), binVersion(), display(), refuseOpencodeBelow2(), readProjectAgents(), plain(), toolExec() (+43 more)

### Community 8 - "cli-install.test.js"
Cohesion: 0.12
Nodes (30): copilotAgent(), HOOK_FILES, fixture(), HARNESSES, POSIX, asThreeFour(), FORMATS, manifestFile() (+22 more)

### Community 9 - "ref_node_path"
Cohesion: 0.06
Nodes (24): agent(), src(), BIN, sources, REPO, SCRIPT, repo, accessOf() (+16 more)

### Community 10 - "Requirements"
Cohesion: 0.04
Nodes (44): install-guided-setup Specification, Purpose, Requirement: Current and recommended values share one format, Requirement: Declining the project limits writes to the user level, Requirement: Every interactive install question uses one menu pattern, Requirement: Install output names the level of every write, Requirement: Keep current and customize preserve today's choices, Requirement: The answer governs every listed security change (+36 more)

### Community 11 - "Requirements"
Cohesion: 0.05
Nodes (41): interface-design-workflow Specification, Purpose, Requirement: Composite-control inspection follows a reported risk, Requirement: Content states and flow outcomes are explicit, Requirement: Design decisions follow the product and existing direction, Requirement: Design handoffs are implementable and proportionate, Requirement: Interface skills are independently opt-in, Requirement: Motion preserves purpose access and stability (+33 more)

### Community 12 - "validate.mjs"
Cohesion: 0.15
Nodes (35): accessProblem(), checkBashScript(), filesIn(), findBash(), findPython(), frontmatterField(), frontmatterLines(), gitResult() (+27 more)

### Community 13 - "models-command.js"
Cohesion: 0.16
Nodes (27): checkClaudeAgents(), checkModels(), agentEntry(), projectConfigPath(), projectRoot(), readChoices(), resolve(), userConfigPath() (+19 more)

### Community 14 - "Broker"
Cohesion: 0.10
Nodes (9): Broker, state(), BrokerError, check_branch(), check_ref(), Denied, GitHubError, NotFound (+1 more)

### Community 15 - "Requirements"
Cohesion: 0.05
Nodes (38): observability-dashboard Specification, Purpose, Requirement: Dashboard communicates stale and unknown data, Requirement: Dashboard is passive and locally secured, Requirement: Dashboard lists recently active sessions together, Requirement: Dashboard presents observed graph and conditional routes separately, Requirement: Graph shows the selected sessions together, Requirement: Selection and layout survive polling (+30 more)

### Community 16 - "Requirements"
Cohesion: 0.05
Nodes (37): context-continuity Specification, Purpose, Requirement: Agent messages never authorize, Requirement: Compact resumable handoff, Requirement: Cross-session review tied to the reviewed revision, Requirement: Handoff card for queue messages, Requirement: One writer per worktree across sessions, Requirement: Review brief with resolved diff scope (+29 more)

### Community 17 - "roster-check.js"
Cohesion: 0.11
Nodes (33): autoLoadedAgentsFiles(), BLOCKING, blockingFiles(), diagnoseRoster(), effectiveInstructionFiles(), findImport(), fixes(), fold() (+25 more)

### Community 18 - "validate-python.py"
Cohesion: 0.18
Nodes (13): Responsibilities, agent_text(), tier(), agent_pattern(), main(), validate_codex_toml(), validate_escalation(), validate_python_syntax() (+5 more)

### Community 19 - "serve.js"
Cohesion: 0.10
Nodes (31): ACTIVITY_HTML, addTo(), agentStatus(), allowedRequest(), contextContributors(), dispatches(), { executionSnapshot }, FORMER_NAMES (+23 more)

### Community 20 - "dashboard.test.js"
Cohesion: 0.07
Nodes (14): { contextContributors, retainedTotals, allowedRequest, localHost, server }, HOOK, { normalizeEvent, executionSnapshot }, { RECENT_ACTIVITY_WINDOW_MS }, SERVER, asks(), { evaluate }, passes() (+6 more)

### Community 21 - "security-cli.test.js"
Cohesion: 0.09
Nodes (12): answerModelPrompt(), capable(), customize(), customizePrompt(), fixture(), INSTALL, interactive(), MODEL_SETUP_PROMPTS (+4 more)

### Community 22 - "package.json"
Cohesion: 0.07
Nodes (29): author, bin, canonkit, bugs, url, dependencies, prompts, description (+21 more)

### Community 23 - "Requirements"
Cohesion: 0.06
Nodes (30): agent-tool-access Specification, Purpose, Requirement: Absent access preserves current behavior, Requirement: Access is not a security boundary, Requirement: Claude Code translation, Requirement: Effective access is inspectable, Requirement: Harness field names reserved, Requirement: Other harnesses unaffected (+22 more)

### Community 24 - "Requirements"
Cohesion: 0.06
Nodes (30): install-unified-catalog Specification, Purpose, Requirement: Dry run previews the whole flow, Requirement: Install output makes tool actions and outcomes clear, Requirement: Non-interactive install is unchanged unless asked, Requirement: Project items are offered only against a valid project, Requirement: Selection happens before any write, and cancelling writes nothing, Requirement: Selections reuse the existing installers (+22 more)

### Community 25 - "install-catalog.js"
Cohesion: 0.10
Nodes (31): installDashboard(), installSkills(), list(), syncReference(), checkGeneratedAgents(), checkHarnessReferences(), relevantRows(), dashboardDistributionFiles() (+23 more)

### Community 26 - "Requirement: User-invoked branch review"
Cohesion: 0.07
Nodes (29): engineering-delivery Specification, Purpose, Requirement: Evidence-qualified completion, Requirement: Honest offline evidence, Requirement: Hypothesis-driven debugging, Requirement: Selective regression-first testing, Requirement: Two aspects within existing review, Requirement: User-invoked branch review (+21 more)

### Community 27 - "Requirement: Doctor reports whether the roster reaches Claude Code"
Cohesion: 0.07
Nodes (29): Purpose, Requirement: An explicit user choice of instruction files is preserved, Requirement: Doctor reports whether the roster reaches Claude Code, Requirement: Instruction text describes loading as it is, Requirement: The recommended setup loads AGENTS.md alongside CLAUDE.md, Requirement: Uninstall undoes the setting CanonKit wrote, Requirements, Scenario: Customize (+21 more)

### Community 28 - "uninstall.test.js"
Cohesion: 0.10
Nodes (19): stubClaude(), stubCodex(), installedWithRuntimeReads(), manifest(), manifestFile(), markers, opencodeBin(), put() (+11 more)

### Community 29 - "ADR 0001 — `canonkit tool`: um namespace próprio, que só integra"
Cohesion: 0.07
Nodes (25): ADR 0001 — `canonkit tool`: um namespace próprio, que só integra, Alternativas consideradas, Consequências aceitas, Contexto, Decisão, Emenda 2026-11-12 — WSL: o resolvedor ignora binários do lado Windows, Publisher e pin — o que foi verificado (2026-10-19), Revisar quando (+17 more)

### Community 30 - "canonkit-hook.js"
Cohesion: 0.07
Nodes (35): CATCH_ALL_SAMPLES, CLAUDE_GATE_MODES, CMD_PREFIX, CMD_PREFIX_VALUE, CONFIG_KEYS, DEFAULT_BANDS, fs, GATE_KINDS (+27 more)

### Community 31 - "Requirements"
Cohesion: 0.09
Nodes (22): model-selection Specification, Purpose, Requirement: Discovery is explicit and contained, Requirement: Doctor reports drift without failing, Requirement: Inspect effective choices, Requirement: Install applies resolved choices where verified, Requirement: Need levels are the recommended path, Requirement: No shipped cross-vendor equivalence (+14 more)

### Community 32 - "Requirements"
Cohesion: 0.08
Nodes (25): Purpose, Requirement: Absent strict keys and unconfigured projects are diagnosed, Requirement: Bash approvals made redundant by the sandbox are reported, Requirement: Diagnostic severity preserves the existing exit contract, Requirement: Read-only multi-harness diagnosis, Requirement: Report effective conflicts without granting access, Requirement: Separate configuration from evidence, Requirements (+17 more)

### Community 33 - "Requirements"
Cohesion: 0.08
Nodes (25): Purpose, Requirement: ACL stubbing is test-only and absent from shipped code, Requirement: CLI spawns go through the shared harness, Requirement: Deterministic runtime discovery in CLI tests, Requirement: Fast tier for the inner loop, Requirement: Full suite remains the publish gate, Requirement: No wall-clock test budget, Requirement: Real ACL coverage is retained on Windows (+17 more)

### Community 34 - "installDistribution"
Cohesion: 0.10
Nodes (47): reservedKeyOf(), AUTHORITIES, choiceFor(), claudeAgent(), codexAgent(), codexChoiceFor(), core(), NEEDS (+39 more)

### Community 35 - "StackPackStore"
Cohesion: 0.20
Nodes (9): absent(), bytes(), catalog(), digest(), exists(), object(), safePath(), samePath() (+1 more)

### Community 36 - "doctor"
Cohesion: 0.12
Nodes (25): checkCodexOverride(), checkHookFile(), checkLog(), doctor(), Achado incidental (não tratado aqui), ADR 0007 — `git-ignore-sandbox-files`: esconder os placeholders do sandbox em `.git/info/exclude`, Alternativas consideradas, Consequências aceitas (+17 more)

### Community 37 - "Requirement: Every segment of a write target is checked"
Cohesion: 0.08
Nodes (23): project-tool-safety Specification, Purpose, Requirement: Every segment of a write target is checked, Requirement: Git in the project runs without repository-chosen code, Requirement: Project files are read only when they are regular files, Requirement: Tool diagnostics identify skipped Windows binaries and sanitize paths, Requirements, Scenario: A FIFO AGENTS.md does not hang project specialist changes (+15 more)

### Community 38 - "cli-tools.test.js"
Cohesion: 0.08
Nodes (26): home, dangling(), setup(), wsl(), FAKE_MOUNTS, wsl(), block(), CATALOG (+18 more)

### Community 39 - "model-config.js"
Cohesion: 0.15
Nodes (19): checkChoicesCopy(), APPLIED, checkEntry(), claudeCopyPath(), empty(), HONORED_FIELDS, inspectChoicesCopy(), lstatOrNull() (+11 more)

### Community 40 - "Requirements"
Cohesion: 0.09
Nodes (22): laya-advisory-assessment Specification, Purpose, Requirement: HIGH handoff signals identify missing details for manual inspection, Requirement: Large candidate sets do not automate owner assignment, Requirement: Laya cannot replace Canonkit governance or direct evidence, Requirement: Laya receives only minimized task-relevant content, Requirement: Long-text assessment preserves uncertainty and attribution, Requirement: Practical adoption prioritizes quality without additional benchmark campaigns (+14 more)

### Community 41 - "Requirements"
Cohesion: 0.09
Nodes (22): Purpose, Requirement: Composite controls preserve one interaction target, Requirement: Interface and gameplay states remain distinct, Requirement: LOW changes remain proportionate, Requirement: Shared decisions have distinct owners, Requirement: Skills do not create authority or mandatory dependencies, Requirement: ux-reviewer owns UX and accessibility, Requirement: visual-designer provides UI-first visual direction (+14 more)

### Community 42 - "hook-core.test.js"
Cohesion: 0.09
Nodes (15): ADAPTER_KINDS, ADAPTERS, ENV_KEYS, { evaluate, GATE_KINDS, RECORD_KINDS }, FS_CALLBACK_WRITES, FS_PROMISE_WRITES, FS_WRITES, fx (+7 more)

### Community 43 - "hook-opencode.test.js"
Cohesion: 0.11
Nodes (14): OPENCODE_PLUGIN, adapter, call(), coreModule, denied(), FIXTURES, FIXTURES_DIR, HOOKS_DIR (+6 more)

### Community 44 - "Requirements"
Cohesion: 0.10
Nodes (20): environment-security-policy Specification, Purpose, Requirement: Automatic installation of supported restrictions, Requirement: Native configuration is not shell authorization, Requirement: No implicit machine provisioning, Requirement: Sandbox auto-approval requires the full effective sandbox profile, Requirement: Unapplied strict keys are reported, never claimed, Requirement: What is shown is what is written (+12 more)

### Community 45 - "Requirement: Read model classifies recent session activity"
Cohesion: 0.10
Nodes (20): execution-observability Specification, Purpose, Requirement: Dispatch aggregation respects observed identity and time, Requirement: Gate observations separate kind from decision, Requirement: Read model classifies recent session activity, Requirement: Runtime observations preserve evidence boundaries, Requirements, Scenario: Agent type is not observed (+12 more)

### Community 46 - "repositoryRoot"
Cohesion: 0.29
Nodes (12): readProjectLocalSandbox(), uninstallProject(), checkOtherHarnessConfigs(), readClaudeSources(), optionalBytes(), absent(), inspectCodex(), inspectOpencode() (+4 more)

### Community 47 - "scripts"
Cohesion: 0.10
Nodes (20): scripts, dashboard:build, dashboard:typecheck, eval, eval:quality, format, format:check, lint (+12 more)

### Community 48 - "context"
Cohesion: 0.26
Nodes (7): context(), When no change exists, When no change exists, When no change exists, root(), status(), line()

### Community 49 - "canonkit-codex.js"
Cohesion: 0.18
Nodes (16): CODEX_GATE_MODES, codexEnv(), codexOutput(), core(), fs, isObj(), main(), normalizeCodex() (+8 more)

### Community 50 - "allowRead"
Cohesion: 0.13
Nodes (19): Requirement: Detected runtime read exceptions in user settings, Requirement: Recommended runtime reads stay narrow, Requirement: Telemetry read exception stays narrow, Scenario: Ambiguous user settings, Scenario: Broader entry already present, Scenario: Everything already covered, Scenario: Look-alike paths, Scenario: Missing item confirmed interactively (+11 more)

### Community 51 - "canonkit-hook.test.js"
Cohesion: 0.20
Nodes (14): canonkit — OpenCode specifics, activity(), decide(), edit(), HOOK, hookEnv(), inProject(), launch() (+6 more)

### Community 52 - "recommended-models.test.js"
Cohesion: 0.36
Nodes (7): applyRecommendedChoices(), applyRecommendedForHarness(), codexTiers(), compareVersions(), NEEDS, PRESETS, resolveRecommended()

### Community 53 - "model-discovery.js"
Cohesion: 0.10
Nodes (31): ADAPTERS, applyClaudePolicy(), availableModelsIn(), CLAUDE_DOCUMENTED_ALIASES, claudeModelPolicy(), discover(), HARNESSES, inside() (+23 more)

### Community 54 - "Orchestrate"
Cohesion: 0.06
Nodes (28): Before dispatch and after return, Invocation evidence and learning from use, Laya advice in practical HIGH handoffs, Requests, Tools for matching inputs, Choose the destination, Incidental findings and the project backlog, Obtain authorization and write (+20 more)

### Community 55 - "hook-codex.test.js"
Cohesion: 0.14
Nodes (10): bash(), codexInput(), { evaluate, GATE_KINDS }, FIXTURES, FIXTURES_DIR, HOOKS_DIR, { normalizeCodex, parsePatch, codexOutput, CODEX_GATE_MODES }, patch() (+2 more)

### Community 56 - "Requirements"
Cohesion: 0.12
Nodes (16): game-art-direction Specification, Purpose, Requirement: Game-art knowledge is an optional project skill, Requirement: Game-art procedures load only for relevant surfaces, Requirement: Game-art procedures preserve domain boundaries, Requirement: Game-art review uses surface-specific visual criteria, Requirement: Knowledge availability does not fabricate a specialist, Requirements (+8 more)

### Community 57 - "Requirements"
Cohesion: 0.12
Nodes (16): Purpose, Requirement: A pack owns one skill copy per fixed project target, Requirement: An unowned destination at any target is a collision, Requirement: Downgrade guidance names every pack the newer CLI wrote, Requirement: Re-adding a legacy pack completes it without altering existing copies, Requirement: Receipts from the two-target CLI are read without migration, Requirement: Unknown receipt entries are still rejected, Requirements (+8 more)

### Community 58 - "canonkit"
Cohesion: 0.12
Nodes (17): Add, inspect and remove packs, Add project specialists, canonkit, Commands, Documentation, FAQ, How it decides: LOW vs HIGH, If no gate ever fires (+9 more)

### Community 59 - "managed-files.js"
Cohesion: 0.28
Nodes (14): renderRoutingBlock(), syncClaudeRouting(), applyBlock(), applyBlockLf(), copyKeepingLocal(), esc(), readOwned(), readProjectBlock() (+6 more)

### Community 60 - "decide"
Cohesion: 0.13
Nodes (16): askFor(), cap(), decide(), denyFor(), gitBypass(), gitCalls(), handbackBudget(), includedPathReason() (+8 more)

### Community 61 - "data-analyst.md"
Cohesion: 0.13
Nodes (14): Anti-patterns to avoid, Authority, Boundaries, Collaboration, Context rules, Data quality checklist, Expected output, Experiment protocol (+6 more)

### Community 62 - "data-analyst.agent.md"
Cohesion: 0.13
Nodes (14): Anti-patterns to avoid, Authority, Boundaries, Collaboration, Context rules, Data quality checklist, Expected output, Experiment protocol (+6 more)

### Community 63 - "Requirement: Suggest an OpenSpec change when qualifying work starts"
Cohesion: 0.13
Nodes (14): product-discovery Specification, Purpose, Requirement: Existing requirements stay authoritative, Requirement: Proportional product clarification, Requirement: Suggest an OpenSpec change when qualifying work starts, Requirements, Scenario: Change already selected, Scenario: Clear small request (+6 more)

### Community 64 - "Subagents"
Cohesion: 0.13
Nodes (14): Branches, Commit authorship, Core team — installed at user level (`~/.claude/agents`), Dedicated tools, not the shell, Domain specialists — installed per project (the repository's `.claude/agents/`), Durable preferences, HIGH-risk surfaces and who owns them, Images (+6 more)

### Community 65 - "audio-designer.md"
Cohesion: 0.14
Nodes (13): Analysis protocol, Anti-patterns to avoid, Audibility checklist, Authority, Boundaries, Collaboration, Context rules, Expected output (+5 more)

### Community 66 - "software-engineer.md"
Cohesion: 0.14
Nodes (13): Authority, Boundaries, Collaboration, Context Rules, Debugging, Expected output, How to Handle Handoffs, Implementation Protocol (+5 more)

### Community 67 - "tech-writer.md"
Cohesion: 0.14
Nodes (13): Approach, Authority, Boundaries, Collaboration, Context rules, Documentation protocol, Expected output, Installation and operational guides (+5 more)

### Community 68 - "Requirement: The final call is waited for or flagged"
Cohesion: 0.12
Nodes (15): dispatch-metrics Specification, Purpose, Requirement: Brief and resume sizes are recorded as lengths, Requirement: Cache writes are split by lifetime, Requirement: The cold-start floor is recorded apart, Requirement: The final call is waited for or flagged, Requirements, Scenario: Dispatch with a prompt (+7 more)

### Community 69 - "install-report.js"
Cohesion: 0.25
Nodes (11): HARNESS, harnessOfDir(), norm(), ORDER, plural(), renderInstallReport(), renderRemainingItems(), shortPath() (+3 more)

### Community 70 - "canonkit-opencode.js"
Cohesion: 0.23
Nodes (11): core, inputOf(), isObj(), normalizeOpencode(), onExecuteBefore(), onShellCreate(), OPENCODE_GATE_MODES, opencodeDecision() (+3 more)

### Community 71 - "check-enforced.mjs"
Cohesion: 0.14
Nodes (9): adapters, BLOCKS, { GATE_KINDS, RECORD_KINDS }, known, listed, out, REPO, requireCjs (+1 more)

### Community 72 - "architect.md"
Cohesion: 0.15
Nodes (12): Analysis protocol, Anti-patterns, Authority, Boundaries, Collaboration, Expected output, Mission, Pre-report gate (+4 more)

### Community 73 - "game-designer.md"
Cohesion: 0.15
Nodes (12): Analysis protocol, Anti-patterns to avoid, Authority, Boundaries, Collaboration, Context rules, Expected output, Mission (+4 more)

### Community 74 - "ADR 0006 — Modelo e effort escolhidos pela pessoa, a partir do que o harness informa"
Cohesion: 0.13
Nodes (15): Adendo: Codex (2026-11-10), Adendo: recomendações por harness (2026-11-13), ADR 0006 — Modelo e effort escolhidos pela pessoa, a partir do que o harness informa, Alternativas consideradas, Consequências aceitas, Contexto, Decisão, Quando reavaliar (+7 more)

### Community 75 - "performance-reviewer.md"
Cohesion: 0.15
Nodes (12): Analysis protocol, Boundaries, Collaboration, Context rules, Expected output, Measurement procedure, Mission, Operational authority (+4 more)

### Community 76 - "qa-reviewer.md"
Cohesion: 0.15
Nodes (12): Analysis protocol, Authority, Boundaries, Collaboration, Edge-case checklist, Expected output, Mission, Pre-report gate (+4 more)

### Community 77 - "security-reviewer.md"
Cohesion: 0.15
Nodes (12): Analysis protocol, Authority, Boundaries, Collaboration, Expected output, Mission, Pre-report gate, Reading code and diffs (+4 more)

### Community 78 - "cli.js"
Cohesion: 0.07
Nodes (67): warnIgnoredCodexModel(), actionRowText(), allSecurityRows(), applyClaudeUserPlan(), applyInstall(), askInstallChoice(), askRecommendedSetup(), bufferInstallReport() (+59 more)

### Community 79 - "graph-model.d.ts"
Cohesion: 0.15
Nodes (12): Dispatch, GraphNode, GraphNodeData, GraphView, Observation, PanelEntry, RecentActivity, RecentSession (+4 more)

### Community 80 - "eslint-no-import-cycle.mjs"
Cohesion: 0.21
Nodes (9): node, eslint, chainTo(), isFile(), linter, loadTimeSpecifiers(), parsed, resolveRelative() (+1 more)

### Community 81 - "Requirements"
Cohesion: 0.15
Nodes (12): orchestrator-compatibility Specification, Purpose, Requirement: Coverage under orchestrators is explicit, Requirement: No dependency on an orchestrator, Requirement: Orchestrator guide, Requirement: Profile prompts point to CanonKit, Requirements, Scenario: Gate under OpenBot full access (+4 more)

### Community 82 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, eslint, prettier, react, react-dom, @types/node, @types/prompts, @types/react (+5 more)

### Community 83 - "software_factore.md"
Cohesion: 0.15
Nodes (12): 1. Missão, 34. Padrões adotados, 35. Uso real como sinal, 36. Evals com modelo real, 37. Testes determinísticos, 38. Critérios para adotar uma mudança, 6. Auditoria obrigatória do repositório atual, 7. Respeitar o roadmap (+4 more)

### Community 84 - "3. Princípios arquiteturais"
Cohesion: 0.15
Nodes (13): 2. Estado conhecido do CanonKit, 3. Princípios arquiteturais, 4. Separação de responsabilidades, 5. Restrições inegociáveis, Agent-on-Demand, Continuous Learning, Decisão técnica direta, Governance-First (+5 more)

### Community 85 - "factory_broker.py"
Cohesion: 0.08
Nodes (12): check_app(), host_problems(), is_protected(), main(), merge_policy(), _NoRedirect, parse_policy(), need() (+4 more)

### Community 86 - "compilerOptions"
Cohesion: 0.17
Nodes (11): compilerOptions, jsx, lib, module, moduleResolution, noEmit, skipLibCheck, strict (+3 more)

### Community 87 - "configFor"
Cohesion: 0.27
Nodes (12): configFor(), isObj(), isWithin(), loadConfig(), locateConfig(), normalizePath(), onProject(), projectConfig() (+4 more)

### Community 88 - "Backlog cycle"
Cohesion: 0.17
Nodes (11): 1. Pick and confirm, 2. Classify and size the ceremony, 3. Stop for approval, 4. Implement, 5. Verify before review, 6. Review, 7. Close out, 8. Commit decision (+3 more)

### Community 89 - "10. Matriz de capacidades do OpenBot"
Cohesion: 0.17
Nodes (12): 10. Matriz de capacidades do OpenBot, 11. Investigar a configuração dos runtimes, 12. Matriz de compatibilidade CanonKit × OpenBot, 13. Gate de segurança da integração, 9. Investigar o OpenBot atual, Agentes, Governança e segurança, Observabilidade (+4 more)

### Community 90 - "PARTE IV — MVP DA FÁBRICA DE SOFTWARE"
Cohesion: 0.17
Nodes (12): 14. Modelo operacional inicial, 15. Preservar os agentes atuais do CanonKit, 16. Workflow de desenvolvimento, 17. Contrato mínimo de handoff, 18. Estados operacionais, 19. Seleção de provedor e uso das assinaturas, 20. Piloto de integração, Engineer A — Codex (+4 more)

### Community 91 - "PARTE IX — ROADMAP INCREMENTAL"
Cohesion: 0.17
Nodes (12): 42. P0 — Diagnóstico e integração segura, 43. P1 — MVP operacional, 44. P2 — Primeiras mudanças Skill-First, 45. P3 — Evolução incremental do CanonKit, 46. P4 — Integração opcional automatizada, 47. P5 — Fábrica multiprojeto, 48. P6 — Automação orientada por eventos, 49. P7 — Otimização de contexto e modelos (+4 more)

### Community 92 - "devops.md"
Cohesion: 0.18
Nodes (10): Boundaries, Collaboration, Conservative production approach, Context rules, Expected output, Mission, Operational analysis protocol, Operational authority (+2 more)

### Community 93 - "ml-engineer.md"
Cohesion: 0.18
Nodes (10): Authority, Boundaries, Collaboration, Context rules, Expected output, Mission, Modeling protocol, Non-negotiable principle (+2 more)

### Community 94 - "product-owner.md"
Cohesion: 0.18
Nodes (10): Analysis protocol, Authority, Boundaries, Collaboration, Context rules, Expected output, Mission, Responsibilities (+2 more)

### Community 95 - "ux-reviewer.md"
Cohesion: 0.18
Nodes (10): Analysis protocol, Authority, Boundaries, Checklist WCAG AA, Collaboration, Composite-control invariant, Expected output, Mission (+2 more)

### Community 96 - ".github/skills/openspec-explore/SKILL.md"
Cohesion: 0.18
Nodes (10): Check for context, Ending Discovery, Guardrails, Handling Different Entry Points, OpenSpec Awareness, Planning a Change, The Stance, What You Don't Have To Do (+2 more)

### Community 97 - ".opencode/skills/openspec-explore/SKILL.md"
Cohesion: 0.18
Nodes (10): Check for context, Ending Discovery, Guardrails, Handling Different Entry Points, OpenSpec Awareness, Planning a Change, The Stance, What You Don't Have To Do (+2 more)

### Community 98 - "visual-designer.md"
Cohesion: 0.20
Nodes (9): Analysis protocol, Authority, Boundaries, Collaboration, Context rules, Expected output, Mission, Responsibilities (+1 more)

### Community 99 - "sandbox-files.js"
Cohesion: 0.06
Nodes (64): branchProtectionRow(), classicRules(), evaluateProtection(), get(), inNodeModules(), isObject(), parseRemote(), printable() (+56 more)

### Community 100 - "OpenSpec Agent"
Cohesion: 0.20
Nodes (9): Agent-Compatible CLI Commands (prefer `--json` for structured output), Available Commands, Best Practices, Creating New Changes, Interactive CLI Commands (use when prompted by the user), Key Directories, OpenSpec Agent, What is OpenSpec? (+1 more)

### Community 101 - "opsx-explore.prompt.md"
Cohesion: 0.20
Nodes (9): Check for context, Ending Discovery, Guardrails, OpenSpec Awareness, Planning a Change, The Stance, What You Don't Have To Do, What You Might Do (+1 more)

### Community 102 - "pipeline.sh"
Cohesion: 0.19
Nodes (33): broker_refused(), build_prompt(), candidate_files(), claude_config_clean(), cleanup_task(), commit_recorded(), dirty_list(), guard_base() (+25 more)

### Community 103 - "doctor.js"
Cohesion: 0.12
Nodes (34): prepareSecurity(), absentFile(), checkClaudeControls(), checkClaudeVersion(), checkContainment(), checkDesiredProjectControls(), checkProjectConfig(), checkReceipts() (+26 more)

### Community 104 - "58. Relatório final"
Cohesion: 0.20
Nodes (10): 58. Relatório final, A. Estado encontrado, B. Compatibilidade com OpenBot, C. Arquitetura, D. Decisões, E. Efeito esperado, F. Mudanças realizadas, G. Validação (+2 more)

### Community 105 - "harness-maintainer.md"
Cohesion: 0.22
Nodes (8): Authority, Collaboration, Conduct, Default scope, Expected output, Mission, Security rules, Work protocol

### Community 106 - "ADDED Requirements"
Cohesion: 0.07
Nodes (27): ADDED Requirements, Purpose, Requirement: Credentials stay in the broker, Requirement: Existing factory behavior is preserved, Requirement: Factory and broker agree on the protocol, Requirement: Installation refuses a user that can become root, Requirement: No fallback to personal credentials, Requirement: Only allow-listed repositories (+19 more)

### Community 107 - "Requirement: Native approval modes remain authoritative"
Cohesion: 0.22
Nodes (9): Requirement: Native approval modes remain authoritative, Scenario: Additional access is attempted, Scenario: Existing false next to the strict profile, Scenario: Explicit value already present, Scenario: Optional decision hook is absent, Scenario: Publishing still needs confirmation, Scenario: Strict profile installed on a new project, Scenario: Strict profile is not written (+1 more)

### Community 108 - "Learning loop"
Cohesion: 0.22
Nodes (7): Learning proposal, Evaluate and decide, General contributions, Investigate, Learning loop, Privacy, Review and expiry

### Community 109 - "PARTE V — EVOLUÇÃO SKILL-FIRST DO CANONKIT"
Cohesion: 0.22
Nodes (9): 21. Auditoria dos agentes atuais, 22. Decisão: delegação seletiva para software-engineer, 23. Próxima mudança: conhecimento compartilhado do security-reviewer, 24. Candidatos posteriores, 25. Progressive disclosure, 26. Fonte canônica de conhecimento, 27. Separar seleção de conhecimento de delegação, 28. Perfis genéricos de execução (+1 more)

### Community 110 - "40. Dashboard existente"
Cohesion: 0.22
Nodes (9): 39. Evolução da telemetria, 40. Dashboard existente, 41. Learning Loop, PARTE VIII — OBSERVABILIDADE E LEARNING LOOP, Visão da fábrica, Visão de eficiência, Visão de execução, Visão multiprovedor (+1 more)

### Community 111 - "Rendered interface review"
Cohesion: 0.22
Nodes (8): Choose the relevant checks, Composite controls when the risk calls for it, Evidence, verdict and recheck, M1 — Inspect the intended visual language, M2 — Exercise applicable states and outcomes, M3 — Rendered content, access and failures, M4 — Motion, geometry and continuity, Rendered interface review

### Community 112 - "ADR 0005 — Contexto inflado se resolve com handoff manual"
Cohesion: 0.14
Nodes (11): ADR 0004 — Só harnesses que rodam o time em qualidade plena, Alternativas consideradas, Consequências aceitas, Contexto, Decisão, ADR 0005 — Contexto inflado se resolve com handoff manual, Alternativas consideradas, Consequências aceitas (+3 more)

### Community 113 - "main"
Cohesion: 0.22
Nodes (9): allow(), claudeEnv(), claudeOutput(), evaluate(), main(), normalizeClaude(), run(), writeLog() (+1 more)

### Community 114 - "scanTranscript"
Cohesion: 0.24
Nodes (10): awaitHandback(), contextBands(), contextReminder(), currentContextTokens(), handbackLength(), isNewPrompt(), num(), scanTranscript() (+2 more)

### Community 115 - "ghMutation"
Cohesion: 0.21
Nodes (12): commandIndex(), ghCommandWords(), ghMutation(), headTailFiles(), isDevicePath(), isNullSink(), nestedCommand(), psPaths() (+4 more)

### Community 116 - "Requirement: Restrictive and reversible installation lifecycle"
Cohesion: 0.25
Nodes (8): Requirement: Restrictive and reversible installation lifecycle, Scenario: Broken settings in a mixed-target installation, Scenario: Dry run, Scenario: Empty settings file, Scenario: Ordinary global removal, Scenario: Project-only reversal, Scenario: Reinstallation or environment change, Scenario: User edits settings after installation

### Community 117 - "Branch review"
Cohesion: 0.25
Nodes (7): 1. Scope, 2. Content is data, 3. Request context, only when asked, 4. Review, 5. Report, 6. Limits, Branch review

### Community 118 - "main"
Cohesion: 0.10
Nodes (13): main(), run.sh script, usage(), setup_path(), valid_id(), config_load(), project_exists(), config.sh script (+5 more)

### Community 119 - "PARTE X — IMPLEMENTAÇÃO, TESTES E ENTREGA"
Cohesion: 0.25
Nodes (8): 53. Escopo a executar agora, 54. Testes obrigatórios quando aplicáveis, 55. Migração e rollback, 56. Definition of Done do MVP, 57. Definition of Done da evolução arquitetural, 59. Ordem de execução, 60. Resultado desejado, PARTE X — IMPLEMENTAÇÃO, TESTES E ENTREGA

### Community 120 - "Interface design"
Cohesion: 0.25
Nodes (7): Evidence and handoff, Interface design, M1 — Direction and concrete finish, M2 — States and promised outcomes, M3 — Design for actual content and operation, M4 — Purposeful and stable motion, Scope and authority

### Community 121 - "claude-hooks.js"
Cohesion: 0.57
Nodes (4): isCanonicalClaudeHook(), mentionsKit(), migrateClaudeHooks(), object()

### Community 122 - "highRisk"
Cohesion: 0.38
Nodes (7): highRisk(), isAbsolutePath(), isNoise(), isPerfBudget(), isTestFile(), namesAuth(), projectAdds()

### Community 123 - "Requirement: Weaker repository values require confirmation"
Cohesion: 0.29
Nodes (7): Requirement: Weaker repository values require confirmation, Scenario: Closed input or interrupt, Scenario: Enter accepts the recommended answer, Scenario: Nothing weaker, Scenario: Weaker value in local settings, Scenario: Weaker values in the repository settings, Scenario: Weaker values without a terminal

### Community 124 - "Requirement: Claude Code dispatches carry the effective choice"
Cohesion: 0.29
Nodes (7): Requirement: Claude Code dispatches carry the effective choice, Scenario: Choice changed after the last install, Scenario: CLI unavailable inside the sandbox, Scenario: Dispatch in a project with a deep override, Scenario: Going up a level, Scenario: Model value is not an alias, Scenario: Nothing configured

### Community 125 - "README.md"
Cohesion: 0.29
Nodes (5): C++, Establish the project, Implementation and diagnosis, Team boundary, Verify the changed boundary

### Community 126 - "Security policy"
Cohesion: 0.29
Nodes (6): In scope, Out of scope, Reporting a vulnerability, Security policy, Supported versions, Verifying a release

### Community 127 - "devops: operational checklists"
Cohesion: 0.29
Nodes (6): Deployment and rollback, devops: operational checklists, Incidents and runbooks, Jobs and queues, Reliability and observability standards, Support services

### Community 128 - "Go"
Cohesion: 0.29
Nodes (6): Establish the project, Go, Implementation and diagnosis, Security when relevant, Team boundary, Verify the changed boundary

### Community 129 - "Kotlin"
Cohesion: 0.29
Nodes (6): Establish the project, Framework boundaries when present, Implementation and diagnosis, Kotlin, Team boundary, Verify the changed boundary

### Community 130 - "Swift"
Cohesion: 0.29
Nodes (6): Establish the project, Implementation and diagnosis, Security when relevant, Swift, Team boundary, Verify the changed boundary

### Community 131 - "Go"
Cohesion: 0.29
Nodes (6): Establish the project, Go, Implementation and diagnosis, Security when relevant, Team boundary, Verify the changed boundary

### Community 132 - "Q: Como avaliar de 0 a 10 a qualidade e o ROI das instrucoes instaladas pelo canonkit?"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: Como avaliar de 0 a 10 a qualidade e o ROI das instrucoes instaladas pelo canonkit?, Source Nodes

### Community 133 - "execution-model.js"
Cohesion: 0.47
Nodes (4): EVENTS, executionSnapshot(), finite(), normalizeEvent()

### Community 134 - "repo.sh"
Cohesion: 0.12
Nodes (18): broker(), broker_json(), broker_require(), clone_dir(), clone_git(), default_branch(), ensure_clone(), git_safe() (+10 more)

### Community 135 - "Requirement: Strict sandbox configuration preserves explicit requirements"
Cohesion: 0.33
Nodes (6): Requirement: Strict sandbox configuration preserves explicit requirements, Scenario: Diagnostics for automatic approval, Scenario: Existing strict policy on native Windows, Scenario: Marker or dependency is insufficient, Scenario: Missing dependency or unknown effective override, Scenario: Sandbox-capable platform

### Community 136 - "Requirement: Person chooses from the discovered list"
Cohesion: 0.33
Nodes (6): Requirement: Person chooses from the discovered list, Scenario: Assign a level for Claude Code, Scenario: Choices are menus of what was discovered, Scenario: Nothing is written before confirmation, Scenario: Offered during the interactive install, Scenario: Setup shows current and recommended

### Community 137 - "Context tune"
Cohesion: 0.22
Nodes (8): classifyEnvironment(), 1. Measure the baseline, 2. Separate signal from noise, 3. Silence it where the setting stays saved, in this order, 4. What not to do, 5. Measure again and report, Context tune, env()

### Community 138 - "PARTE VI — GOVERNANÇA E EXECUÇÃO MULTIAGENTE"
Cohesion: 0.33
Nodes (6): 29. Autoridade e independência, 30. Revisão após a última alteração, 31. Paralelismo e worktrees, 32. Loops, retries e bloqueios, 33. Autorização humana, PARTE VI — GOVERNANÇA E EXECUÇÃO MULTIAGENTE

### Community 139 - "C# / .NET"
Cohesion: 0.33
Nodes (5): C# / .NET, Establish the project, Implementation and diagnosis, Team boundary, Verify the changed boundary

### Community 140 - "Game art direction"
Cohesion: 0.33
Nodes (5): Authority and scope, Establish the direction and viewing context, Findings and evidence, Game art direction, Review the relevant surfaces

### Community 141 - "Java"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, Java, Team boundary, Verify the changed boundary

### Community 142 - "Python"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, Python, Team boundary, Verify the changed boundary

### Community 143 - "React"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, React, Team boundary, Verify the changed boundary

### Community 144 - "Rust"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, Rust, Team boundary, Verify the changed boundary

### Community 145 - "TypeScript"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, Team boundary, TypeScript, Verify the changed boundary

### Community 146 - "React"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, React, Team boundary, Verify the changed boundary

### Community 147 - "Frontend third-party notices"
Cohesion: 0.40
Nodes (4): BSD 3-Clause License, Frontend third-party notices, ISC License, MIT License

### Community 148 - "globList"
Cohesion: 0.50
Nodes (5): globList(), globMatcher(), isCatchAll(), matchSegment(), matchSegments()

### Community 149 - "Requirement: Network authorization remains outside repository control"
Cohesion: 0.40
Nodes (5): Requirement: Network authorization remains outside repository control, Scenario: A dependency registry is suggested, Scenario: Harness merges a repository expansion, Scenario: Strict sandbox network configuration, Scenario: Unsandboxed or separate network tool

### Community 151 - "Requirement: Repository data boundary and limited exceptions"
Cohesion: 0.40
Nodes (5): Requirement: Repository data boundary and limited exceptions, Scenario: Another project is opened later, Scenario: File-tool controls are version-dependent, Scenario: Shell reads need separate restrictions, Scenario: Windows drives and links

### Community 152 - "Requirement: Security changes follow the install's recommended-setup answer"
Cohesion: 0.40
Nodes (5): Requirement: Security changes follow the install's recommended-setup answer, Scenario: Customize keeps the explicit review, Scenario: Keep current leaves absent strict keys unset, Scenario: Recommended accepted in a terminal, Scenario: --recommended without a terminal

### Community 153 - "Requirement: The approved strict network setting has trusted global scope"
Cohesion: 0.40
Nodes (5): Requirement: The approved strict network setting has trusted global scope, Scenario: Existing strict network setting, Scenario: Other harnesses selected, Scenario: Strict network configuration without hook wiring, Scenario: Unsupported or unknown version

### Community 154 - "Requirement: Codex recommended models follow the tier naming rule"
Cohesion: 0.40
Nodes (5): Requirement: Codex recommended models follow the tier naming rule, Scenario: Effort not reported, Scenario: Missing tier, Scenario: Mixed versions, Scenario: Numeric comparison

### Community 156 - "test_broker.py"
Cohesion: 0.10
Nodes (3): inprocess_client(), load_script(), SetupTests

### Community 157 - "Requirement: Capability-based environment selection"
Cohesion: 0.50
Nodes (4): Requirement: Capability-based environment selection, Scenario: Container and WSL evidence overlap, Scenario: Marker or dependency is insufficient, Scenario: Native Windows remains usable

### Community 158 - "Requirement: Telemetry read stays outside the recommended set"
Cohesion: 0.50
Nodes (4): Requirement: Telemetry read stays outside the recommended set, Scenario: Entry removed by hand, Scenario: No terminal, --yes or dry run, Scenario: Recommended setup accepted

### Community 159 - "Requirement: Codex discovery reports models and their own efforts"
Cohesion: 0.50
Nodes (4): Requirement: Codex discovery reports models and their own efforts, Scenario: Catalog is available without login, Scenario: Codex reports a catalog, Scenario: Debug output changes or refresh fails

### Community 160 - "scheduler.sh"
Cohesion: 0.16
Nodes (17): adopt_pr(), approval_ok(), ci_log_tail(), cmd_approve(), cmd_link(), cmd_retry(), dependency_done(), deps_ok() (+9 more)

### Community 161 - "Requirement: Codex setup ties effort to the chosen model"
Cohesion: 0.50
Nodes (4): Requirement: Codex setup ties effort to the chosen model, Scenario: Existing effort conflicts with a new model, Scenario: Model has fewer effort levels, Scenario: Setup is cancelled

### Community 162 - "Requirement: Recommended per-harness model setup"
Cohesion: 0.50
Nodes (4): Requirement: Recommended per-harness model setup, Scenario: Existing choices, Scenario: Recommended Claude levels, Scenario: Recommended value not discovered

### Community 163 - "Requirement: Unreadable choice files degrade to the agent file"
Cohesion: 0.50
Nodes (4): Requirement: Unreadable choice files degrade to the agent file, Scenario: Linked project file, Scenario: Newer file version, Scenario: Sandbox hides the user file

### Community 164 - "Requirement: User choices have a copy the file tools can read"
Cohesion: 0.50
Nodes (4): Requirement: User choices have a copy the file tools can read, Scenario: Choices saved, Scenario: Copy cannot be written, Scenario: Missing or outdated copy

### Community 165 - "performance-reviewer: measurement procedure"
Cohesion: 0.50
Nodes (3): Measurement discipline, performance-reviewer: measurement procedure, When the budget itself is the question

### Community 167 - "readBash"
Cohesion: 0.22
Nodes (11): closeSingle(), ghSource(), heredocBodies(), heredocEnd(), heredocOf(), heredocSubstitutions(), lexBash(), lineEnd() (+3 more)

### Community 168 - "Requirement: Telemetry read exception is opt-in and confirmed"
Cohesion: 0.20
Nodes (10): Requirement: Telemetry read exception is opt-in and confirmed, Scenario: Already covered, Scenario: Enter or closed input keeps it closed, Scenario: Folder becomes a link after the choice, Scenario: Linked home folder, Scenario: Offered in the customize review, Scenario: Person opts in, Scenario: Re-install after opt-in (+2 more)

### Community 169 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 172 - "Q: quais desses ajustes ainda fazem sentido?"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: quais desses ajustes ainda fazem sentido?, Source Nodes

### Community 195 - "Q: agora falta o passo 9 do handoff!"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: agora falta o passo 9 do handoff!, Source Nodes

### Community 196 - "common.sh"
Cohesion: 0.12
Nodes (11): append_log(), die(), GH_CONFIG_DIR, GIT_ALLOW_PROTOCOL, GIT_TERMINAL_PROMPT, log(), redact(), REPORT_DIR (+3 more)

### Community 197 - "Requirement: User and project configuration with override"
Cohesion: 0.50
Nodes (4): Requirement: User and project configuration with override, Scenario: Nothing configured, Scenario: Project overrides a level, Scenario: Project raises only effort

### Community 198 - "Design"
Cohesion: 0.13
Nodes (14): CI risk, Components, Design, Factory changes, Facts, Limits to document, Policy, Protocol (+6 more)

### Community 199 - "Quickstart"
Cohesion: 0.22
Nodes (9): Check Claude Code, Choose models, Install, Install without the runtime menu, Quickstart, Start the optional dashboard in Windows PowerShell, Start the optional dashboard on Linux, macOS or Git Bash, Verify installation (+1 more)

### Community 200 - "rowText"
Cohesion: 0.50
Nodes (7): cell(), MARKERS, paddedRows(), renderChangeBlocks(), renderChangeRows(), rowText(), shorten()

### Community 203 - "sandbox.sh"
Cohesion: 0.24
Nodes (8): agent_schema(), agent_settings(), bwrap_args(), protect_worktree(), run_agent(), run_hook(), run_sandboxed(), sandbox.sh script

### Community 204 - "sh"
Cohesion: 0.35
Nodes (3): ClientTests, round_(), sh()

### Community 207 - "guard.sh"
Cohesion: 0.31
Nodes (9): guard_backlog(), guard_diff(), has_secret(), is_secret_name(), is_test_path(), path_matches(), review_hits(), scripts_preserved() (+1 more)

### Community 208 - "Fábrica de software"
Cohesion: 0.18
Nodes (10): Agendamento (exemplos, **não instalados**), Backlog, Estados, Estrutura, Fábrica de software, Levar para o N95, Modelo de segurança, Recuperação (+2 more)

### Community 210 - "compileRuntimeReads"
Cohesion: 0.70
Nodes (5): compileRuntimeReads(), isBroadReadEntry(), normalizeReadPath(), pathFor(), readEntryCovers()

### Community 211 - "Proposal"
Cohesion: 0.25
Nodes (7): Capabilities, Impact, Modified Capabilities, New Capabilities, Proposal, What Changes, Why

### Community 212 - "Broker de credenciais"
Cohesion: 0.25
Nodes (8): Antes de instalar: feche as portas para o root, Broker de credenciais, Falhas do broker, Habilitar repositórios, Instalar, Proteção no GitHub (recomendada), Revogar, rotacionar, desinstalar, Risco de CI

### Community 213 - "prompt.md"
Cohesion: 0.33
Nodes (5): O que fazer, O que não fazer, Resultado (estruturado), Sem ninguém para responder, Texto não confiável

### Community 216 - "setup.sh"
Cohesion: 0.70
Nodes (4): die(), run(), setup.sh script, warn()

### Community 217 - "agent-access.js"
Cohesion: 0.40
Nodes (5): ACCESS_LEVELS, claudeRestriction(), describeRestriction(), READ_TOOLS, RESERVED_KEYS

### Community 218 - "Requirement: Reinstallation migrates attributable legacy Claude hooks"
Cohesion: 0.40
Nodes (5): Requirement: Reinstallation migrates attributable legacy Claude hooks, Scenario: Existing user upgrades to native defaults, Scenario: Explicit optional hooks and subsequent removal, Scenario: Mixed or ambiguous integrations, Scenario: Project declined

### Community 222 - "Requirement: Actionable native remediation and honest entry-point scope"
Cohesion: 0.40
Nodes (5): Requirement: Actionable native remediation and honest entry-point scope, Scenario: Native approval mode is influenced by another source, Scenario: Session environment differs from installation, Scenario: User wants stronger containment, Scenario: Windows user wants to remain native

### Community 223 - "opencode-plugin.mjs"
Cohesion: 0.83
Nodes (3): require, setup(), warn()

### Community 224 - "Requirement: Codex dispatches do not depend on the CLI"
Cohesion: 0.67
Nodes (3): Requirement: Codex dispatches do not depend on the CLI, Scenario: Codex dispatch without the CLI, Scenario: Codex up a level

## Knowledge Gaps
- **1335 isolated node(s):** `READ_TOOLS`, `AUTHORITIES`, `NEEDS`, `MARKERS`, `DEFAULT_TARGETS` (+1330 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1642 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **37 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Work-memory lessons

**Known dead ends** — questions that led nowhere; don't re-derive.
- "quais desses ajustes ainda fazem sentido?" -> `scanTranscript()`, `transcriptUsage()`
- "agora falta o passo 9 do handoff!" -> `Hooks`, `HOOK`

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `doctor()` connect `doctor` to `hook-wiring.js`, `cli-install.test.js`, `models-command.js`, `install-catalog.js`, `Requirements`, `Requirements`, `installDistribution`, `Requirement: User choices have a copy the file tools can read`, `model-config.js`, `context`, `allowRead`, `canonkit`, `Quickstart`, `ADR 0006 — Modelo e effort escolhidos pela pessoa, a partir do que o harness informa`, `cli.js`, `.github/skills/openspec-explore/SKILL.md`, `.opencode/skills/openspec-explore/SKILL.md`, `sandbox-files.js`, `opsx-explore.prompt.md`, `doctor.js`?**
  _High betweenness centrality (0.164) - this node is a cross-community bridge._
- **Are the 46 inferred relationships involving `doctor()` (e.g. with `copilotAgent()` and `opencodeAgent()`) actually correct?**
  _`doctor()` has 46 INFERRED edges - model-reasoned connections that need verification._
- **What connects `READ_TOOLS`, `AUTHORITIES`, `NEEDS` to the rest of the system?**
  _1335 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `hook-wiring.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09045680687471733 - nodes in this community are weakly interconnected._
- **Why does `Quickstart` connect `Quickstart` to `main`, `canonkit`?**
  _High betweenness centrality (0.094) - this node is a cross-community bridge._
- **Should `ref_node_url` be split into smaller, more focused modules?**
  _Cohesion score 0.12179487179487179 - nodes in this community are weakly interconnected._
- **Why does `Preview an install` connect `main` to `Quickstart`?**
  _High betweenness centrality (0.093) - this node is a cross-community bridge._