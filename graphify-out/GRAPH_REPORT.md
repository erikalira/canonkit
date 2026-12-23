# Graph Report - canonkit  (2026-12-23)

## Corpus Check
- 241 files · ~512,632 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 8, .jsonc 1, .css 1)

## Summary
- 2991 nodes · 5804 edges · 201 communities (173 shown, 28 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 229 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1d10b26f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- model-discovery.js
- package.json
- tools.js
- Subagents
- with
- Requirements
- stack-packs.js
- canonkit-hook.js
- serve.js
- hook-wiring.js
- eval-quality.mjs
- publish
- uninstall.test.js
- decide
- eval-laya.mjs
- addSpecialists
- software_factore.md
- dashboard/package.json
- hooks/package.json
- 3. Princípios arquiteturais
- add-specialist.sh
- install-reference.sh
- install.sh script
- 10. Matriz de capacidades do OpenBot
- routing-block.md
- PARTE IV — MVP DA FÁBRICA DE SOFTWARE
- Q: Como avaliar de 0 a 10 a qualidade e o ROI das instrucoes instaladas pelo canonkit?
- hook-core.test.js
- hook-opencode.test.js
- models-command.js
- PARTE V — EVOLUÇÃO SKILL-FIRST DO CANONKIT
- PARTE IX — ROADMAP INCREMENTAL
- 58. Relatório final
- Requirement: Doctor reports whether the roster reaches Claude Code
- eslint-no-import-cycle.mjs
- rowText
- Requirements
- 40. Dashboard existente
- PARTE X — IMPLEMENTAÇÃO, TESTES E ENTREGA
- updates
- Requirements
- doctor.js
- Requirements
- canonkit
- roster-check.js
- exec.js
- toolPreflight
- Requirements
- security-cli.test.js
- data-analyst.md
- doctor
- Requirement: Person chooses from the discovered list
- cli-install.test.js
- configFor
- graph-model.d.ts
- cli-tools.test.js
- data-analyst.agent.md
- Requirements
- audio-designer.md
- ADR 0001 — `canonkit tool`: um namespace próprio, que só integra
- Orchestrate
- Learning loop
- shellFileAccess
- Requirements
- execution-model.js
- managed-files.js
- planInstall
- Requirements
- PARTE VI — GOVERNANÇA E EXECUÇÃO MULTIAGENTE
- Requirement: The approved strict network setting has trusted global scope
- Requirements
- software-engineer.md
- dashboard.test.js
- architect.md
- Swift
- tech-writer.md
- performance-reviewer.md
- qa-reviewer.md
- Game art direction
- game-designer.md
- main.tsx
- Requirements
- validate.mjs
- repository
- ml-engineer.md
- Q: quais desses ajustes ainda fazem sentido?
- Q: agora falta o passo 9 do handoff!
- Requirements
- hook-codex.test.js
- cli.js
- ref_node_path
- visual-designer.md
- security-reviewer.md
- Requirement: Capability-based environment selection
- Requirement: User and project configuration with override
- Requirements
- sandbox-files.js
- ADR 0008 — `tool add openspec --harness`: o usuário escolhe para quais harnesses o openspec é configurado
- copilot-setup-steps
- Requirement: Codex setup ties effort to the chosen model
- Requirement: Telemetry read stays outside the recommended set
- Requirements
- models-command.test.js
- Requirements
- devops.md
- product-owner.md
- ux-reviewer.md
- .github/skills/openspec-explore/SKILL.md
- highRisk
- validate-python.py
- .opencode/skills/openspec-explore/SKILL.md
- Requirement: Every segment of a write target is checked
- OpenSpec Agent
- opsx-explore.prompt.md
- Requirement: Suggest an OpenSpec change when qualifying work starts
- Requirement: Telemetry read exception is opt-in and confirmed
- Quickstart
- Requirement: Strict sandbox configuration preserves explicit requirements
- agents.js
- devops: operational checklists
- Rendered interface review
- ref_node_module
- performance-reviewer: measurement procedure
- Requirements
- Requirement: Restrictive and reversible installation lifecycle
- check-enforced.mjs
- config.yaml
- canonkit-codex.js
- canonkit-hook.test.js
- software-engineer-screens.md
- agentName
- FORMER_NAMES
- context
- roleOf
- Interface design
- install-report.js
- model-discovery.test.js
- parseSecuritySettings
- run-laya-cases.py
- harness-maintainer.md
- Branch review
- Requirement: Repository data boundary and limited exceptions
- ADR 0003 — `tool add` escreve um bloco no `.gitignore`
- agent-access.test.js
- Requirement: Codex discovery reports models and their own efforts
- _check_routing.py
- Requirement: Codex dispatches do not depend on the CLI
- Requirement: Native approval modes remain authoritative
- C# / .NET
- ADR 0005 — Contexto inflado se resolve com handoff manual
- README.md
- renderDoctorReport
- Go
- React
- Go
- validate.sh script
- Requirements
- num
- ADR 0006 — Modelo e effort escolhidos pela pessoa, a partir do que o harness informa
- Security policy
- PROVENANCE.md
- InstallManifest
- Requirement: Read model classifies recent session activity
- scripts
- main
- canonkit-opencode.js
- security.js
- Kotlin
- allowRead
- Requirement: Weaker repository values require confirmation
- compilerOptions
- devDependencies
- Java
- Requirement: Security changes follow the install's recommended-setup answer
- Backlog cycle
- Python
- React
- Rust
- Frontend third-party notices
- src/package.json
- TypeScript
- fmtDate
- human
- observationNodeId
- recentSelection
- short
- showAllRecent
- stableLaneOrder
- timelineAgents
- globList
- Requirement: Network authorization remains outside repository control
- Requirement: Reinstallation migrates attributable legacy Claude hooks
- Requirement: Unreadable choice files degrade to the agent file
- Requirement: Codex recommended models follow the tier naming rule
- Context tune
- Requirement: Recommended per-harness model setup
- Requirement: Claude Code dispatches carry the effective choice

## God Nodes (most connected - your core abstractions)
1. `doctor()` - 68 edges
2. `installDistribution()` - 36 edges
3. `InstallManifest` - 31 edges
4. `App()` - 31 edges
5. `planInstall()` - 29 edges
6. `decide()` - 29 edges
7. `addSpecialists()` - 28 edges
8. `readAgents()` - 26 edges
9. `plain()` - 24 edges
10. `runCli()` - 24 edges

## Surprising Connections (you probably didn't know these)
- `Check for context` --references--> `context()`  [INFERRED]
  .github/prompts/opsx-explore.prompt.md → bin/cli.js
- `Check for context` --references--> `context()`  [INFERRED]
  .github/skills/openspec-explore/SKILL.md → bin/cli.js
- `Check for context` --references--> `context()`  [INFERRED]
  .opencode/skills/openspec-explore/SKILL.md → bin/cli.js
- `Commands` --references--> `doctor()`  [INFERRED]
  README.md → bin/doctor.js
- `Verify installation` --references--> `doctor()`  [INFERRED]
  README.md → bin/doctor.js

## Import Cycles
- None detected.

## Communities (201 total, 28 thin omitted)

### Community 0 - "model-discovery.js"
Cohesion: 0.13
Nodes (16): availableModelsIn(), CLAUDE_DOCUMENTED_ALIASES, claudeModelPolicy(), discover(), HARNESSES, inside(), optionText(), parseClaudeHelp() (+8 more)

### Community 1 - "package.json"
Cohesion: 0.07
Nodes (29): author, bin, canonkit, bugs, url, dependencies, prompts, description (+21 more)

### Community 2 - "tools.js"
Cohesion: 0.12
Nodes (30): display(), shortPath(), PROJECT_TOOLS, TOOLS_DIR, CLAUDE_MD, confirm(), describeBinary(), describeCompact() (+22 more)

### Community 3 - "Subagents"
Cohesion: 0.13
Nodes (14): Branches, Commit authorship, Core team — installed at user level (`~/.claude/agents`), Dedicated tools, not the shell, Domain specialists — installed per project (the repository's `.claude/agents/`), Durable preferences, HIGH-risk surfaces and who owns them, Images (+6 more)

### Community 4 - "with"
Cohesion: 0.05
Nodes (40): concurrency, cancel-in-progress, group, run, SHA256, VERSION, jobs, secrets (+32 more)

### Community 5 - "Requirements"
Cohesion: 0.06
Nodes (30): install-unified-catalog Specification, Purpose, Requirement: Dry run previews the whole flow, Requirement: Install output makes tool actions and outcomes clear, Requirement: Non-interactive install is unchanged unless asked, Requirement: Project items are offered only against a valid project, Requirement: Selection happens before any write, and cancelling writes nothing, Requirement: Selections reuse the existing installers (+22 more)

### Community 6 - "stack-packs.js"
Cohesion: 0.19
Nodes (11): absent(), bytes(), catalog(), digest(), exists(), object(), PACKAGE_ROOT, safePath() (+3 more)

### Community 7 - "canonkit-hook.js"
Cohesion: 0.08
Nodes (25): CATCH_ALL_SAMPLES, CLAUDE_GATE_MODES, CMD_PREFIX, CMD_PREFIX_VALUE, CONFIG_KEYS, DEFAULT_BANDS, fs, GATE_KINDS (+17 more)

### Community 8 - "serve.js"
Cohesion: 0.10
Nodes (31): ACTIVITY_HTML, addTo(), agentStatus(), allowedRequest(), contextContributors(), dispatches(), { executionSnapshot }, FORMER_NAMES (+23 more)

### Community 9 - "hook-wiring.js"
Cohesion: 0.05
Nodes (107): core(), isCanonicalClaudeHook(), mentionsKit(), migrateClaudeHooks(), object(), installDashboard(), installDistribution(), installSkills() (+99 more)

### Community 10 - "eval-quality.mjs"
Cohesion: 0.13
Nodes (33): parseAgent(), readStackPack(), STACK_PACK_IDS, validateStackPacks(), agentDefinition(), CASES, EXPECT_KEYS, judgeReport() (+25 more)

### Community 11 - "publish"
Cohesion: 0.07
Nodes (27): concurrency, cancel-in-progress, group, jobs, publish, test, name, on (+19 more)

### Community 12 - "uninstall.test.js"
Cohesion: 0.11
Nodes (18): accessOf(), assertPrivate(), fixture(), POWERSHELL, SYSTEM, win32Only, stubClaude(), stubCodex() (+10 more)

### Community 13 - "decide"
Cohesion: 0.13
Nodes (16): askFor(), cap(), decide(), denyFor(), gitBypass(), gitCalls(), handbackBudget(), includedPathReason() (+8 more)

### Community 14 - "eval-laya.mjs"
Cohesion: 0.05
Nodes (43): ADR 0010 — Nomes de papel como identificadores públicos dos agentes; migração sem apagar o que a pessoa escreveu, Alternativas avaliadas, Consequências aceitas, Contexto, Decisão, Lacunas registradas, Revisitar quando, contract() (+35 more)

### Community 15 - "addSpecialists"
Cohesion: 0.14
Nodes (26): specialists(), addSpecialists(), changeProject(), currentNames(), dropStraySpecialists(), installCodex(), installCopilot(), installOpencode() (+18 more)

### Community 16 - "software_factore.md"
Cohesion: 0.15
Nodes (12): 1. Missão, 34. Padrões adotados, 35. Uso real como sinal, 36. Evals com modelo real, 37. Testes determinísticos, 38. Critérios para adotar uma mudança, 6. Auditoria obrigatória do repositório atual, 7. Respeitar o roadmap (+4 more)

### Community 19 - "3. Princípios arquiteturais"
Cohesion: 0.15
Nodes (13): 2. Estado conhecido do CanonKit, 3. Princípios arquiteturais, 4. Separação de responsabilidades, 5. Restrições inegociáveis, Agent-on-Demand, Continuous Learning, Decisão técnica direta, Governance-First (+5 more)

### Community 23 - "10. Matriz de capacidades do OpenBot"
Cohesion: 0.17
Nodes (12): 10. Matriz de capacidades do OpenBot, 11. Investigar a configuração dos runtimes, 12. Matriz de compatibilidade CanonKit × OpenBot, 13. Gate de segurança da integração, 9. Investigar o OpenBot atual, Agentes, Governança e segurança, Observabilidade (+4 more)

### Community 25 - "PARTE IV — MVP DA FÁBRICA DE SOFTWARE"
Cohesion: 0.17
Nodes (12): 14. Modelo operacional inicial, 15. Preservar os agentes atuais do CanonKit, 16. Workflow de desenvolvimento, 17. Contrato mínimo de handoff, 18. Estados operacionais, 19. Seleção de provedor e uso das assinaturas, 20. Piloto de integração, Engineer A — Codex (+4 more)

### Community 26 - "Q: Como avaliar de 0 a 10 a qualidade e o ROI das instrucoes instaladas pelo canonkit?"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: Como avaliar de 0 a 10 a qualidade e o ROI das instrucoes instaladas pelo canonkit?, Source Nodes

### Community 27 - "hook-core.test.js"
Cohesion: 0.09
Nodes (15): ADAPTER_KINDS, ADAPTERS, ENV_KEYS, { evaluate, GATE_KINDS, RECORD_KINDS }, FS_CALLBACK_WRITES, FS_PROMISE_WRITES, FS_WRITES, fx (+7 more)

### Community 28 - "hook-opencode.test.js"
Cohesion: 0.11
Nodes (13): adapter, call(), coreModule, denied(), FIXTURES, FIXTURES_DIR, HOOKS_DIR, ocEvent() (+5 more)

### Community 29 - "models-command.js"
Cohesion: 0.12
Nodes (42): installProjectCodex(), runModels(), agentEntry(), APPLIED, checkEntry(), empty(), HONORED_FIELDS, projectConfigPath() (+34 more)

### Community 30 - "PARTE V — EVOLUÇÃO SKILL-FIRST DO CANONKIT"
Cohesion: 0.22
Nodes (9): 21. Auditoria dos agentes atuais, 22. Decisão: delegação seletiva para software-engineer, 23. Próxima mudança: conhecimento compartilhado do security-reviewer, 24. Candidatos posteriores, 25. Progressive disclosure, 26. Fonte canônica de conhecimento, 27. Separar seleção de conhecimento de delegação, 28. Perfis genéricos de execução (+1 more)

### Community 31 - "PARTE IX — ROADMAP INCREMENTAL"
Cohesion: 0.17
Nodes (12): 42. P0 — Diagnóstico e integração segura, 43. P1 — MVP operacional, 44. P2 — Primeiras mudanças Skill-First, 45. P3 — Evolução incremental do CanonKit, 46. P4 — Integração opcional automatizada, 47. P5 — Fábrica multiprojeto, 48. P6 — Automação orientada por eventos, 49. P7 — Otimização de contexto e modelos (+4 more)

### Community 32 - "58. Relatório final"
Cohesion: 0.20
Nodes (10): 58. Relatório final, A. Estado encontrado, B. Compatibilidade com OpenBot, C. Arquitetura, D. Decisões, E. Efeito esperado, F. Mudanças realizadas, G. Validação (+2 more)

### Community 33 - "Requirement: Doctor reports whether the roster reaches Claude Code"
Cohesion: 0.07
Nodes (29): Purpose, Requirement: An explicit user choice of instruction files is preserved, Requirement: Doctor reports whether the roster reaches Claude Code, Requirement: Instruction text describes loading as it is, Requirement: The recommended setup loads AGENTS.md alongside CLAUDE.md, Requirement: Uninstall undoes the setting CanonKit wrote, Requirements, Scenario: Customize (+21 more)

### Community 34 - "eslint-no-import-cycle.mjs"
Cohesion: 0.21
Nodes (9): node, eslint, chainTo(), isFile(), linter, loadTimeSpecifiers(), parsed, resolveRelative() (+1 more)

### Community 35 - "rowText"
Cohesion: 0.22
Nodes (14): cell(), MARKERS, paddedRows(), renderChangeBlocks(), renderChangeRows(), rowText(), shorten(), applyRecommendedChoices() (+6 more)

### Community 36 - "Requirements"
Cohesion: 0.09
Nodes (22): laya-advisory-assessment Specification, Purpose, Requirement: HIGH handoff signals identify missing details for manual inspection, Requirement: Large candidate sets do not automate owner assignment, Requirement: Laya cannot replace Canonkit governance or direct evidence, Requirement: Laya receives only minimized task-relevant content, Requirement: Long-text assessment preserves uncertainty and attribution, Requirement: Practical adoption prioritizes quality without additional benchmark campaigns (+14 more)

### Community 37 - "40. Dashboard existente"
Cohesion: 0.22
Nodes (9): 39. Evolução da telemetria, 40. Dashboard existente, 41. Learning Loop, PARTE VIII — OBSERVABILIDADE E LEARNING LOOP, Visão da fábrica, Visão de eficiência, Visão de execução, Visão multiprovedor (+1 more)

### Community 38 - "PARTE X — IMPLEMENTAÇÃO, TESTES E ENTREGA"
Cohesion: 0.25
Nodes (8): 53. Escopo a executar agora, 54. Testes obrigatórios quando aplicáveis, 55. Migração e rollback, 56. Definition of Done do MVP, 57. Definition of Done da evolução arquitetural, 59. Ordem de execução, 60. Resultado desejado, PARTE X — IMPLEMENTAÇÃO, TESTES E ENTREGA

### Community 39 - "updates"
Cohesion: 0.14
Nodes (13): patterns, prefix, default-days, actions, interval, updates, commit-message, cooldown (+5 more)

### Community 40 - "Requirements"
Cohesion: 0.05
Nodes (41): interface-design-workflow Specification, Purpose, Requirement: Composite-control inspection follows a reported risk, Requirement: Content states and flow outcomes are explicit, Requirement: Design decisions follow the product and existing direction, Requirement: Design handoffs are implementable and proportionate, Requirement: Interface skills are independently opt-in, Requirement: Motion preserves purpose access and stability (+33 more)

### Community 41 - "doctor.js"
Cohesion: 0.14
Nodes (29): prepareSecurity(), absentFile(), checkClaudeControls(), checkClaudeVersion(), checkContainment(), checkDesiredProjectControls(), checkOtherHarnessConfigs(), checkReceipts() (+21 more)

### Community 42 - "Requirements"
Cohesion: 0.04
Nodes (44): install-guided-setup Specification, Purpose, Requirement: Current and recommended values share one format, Requirement: Declining the project limits writes to the user level, Requirement: Every interactive install question uses one menu pattern, Requirement: Install output names the level of every write, Requirement: Keep current and customize preserve today's choices, Requirement: The answer governs every listed security change (+36 more)

### Community 43 - "canonkit"
Cohesion: 0.12
Nodes (17): Add, inspect and remove packs, Add project specialists, canonkit, Commands, Documentation, FAQ, How it decides: LOW vs HIGH, If no gate ever fires (+9 more)

### Community 44 - "roster-check.js"
Cohesion: 0.12
Nodes (31): autoLoadedAgentsFiles(), BLOCKING, blockingFiles(), diagnoseRoster(), effectiveInstructionFiles(), findImport(), fixes(), fold() (+23 more)

### Community 45 - "exec.js"
Cohesion: 0.24
Nodes (21): binVersion(), childEnv(), commandFor(), danglingHits(), isExecutable(), isFile(), onWindows(), pathFor() (+13 more)

### Community 46 - "toolPreflight"
Cohesion: 0.16
Nodes (20): readInstallCatalog(), toolCommand(), toolList(), readProjectAgents(), toolExec(), activeTools(), composeSetup(), forbiddenStep() (+12 more)

### Community 47 - "Requirements"
Cohesion: 0.08
Nodes (25): Purpose, Requirement: Absent strict keys and unconfigured projects are diagnosed, Requirement: Actionable native remediation and honest entry-point scope, Requirement: Diagnostic severity preserves the existing exit contract, Requirement: Read-only multi-harness diagnosis, Requirement: Report effective conflicts without granting access, Requirement: Separate configuration from evidence, Requirements (+17 more)

### Community 48 - "security-cli.test.js"
Cohesion: 0.09
Nodes (13): answerModelPrompt(), capable(), customize(), customizePrompt(), fixture(), INSTALL, interactive(), MODEL_SETUP_PROMPTS (+5 more)

### Community 49 - "data-analyst.md"
Cohesion: 0.13
Nodes (14): Anti-patterns to avoid, Authority, Boundaries, Collaboration, Context rules, Data quality checklist, Expected output, Experiment protocol (+6 more)

### Community 50 - "doctor"
Cohesion: 0.13
Nodes (23): checkLog(), checkModels(), doctor(), Achado incidental (não tratado aqui), ADR 0007 — `git-ignore-sandbox-files`: esconder os placeholders do sandbox em `.git/info/exclude`, Alternativas consideradas, Consequências aceitas, Contexto (+15 more)

### Community 51 - "Requirement: Person chooses from the discovered list"
Cohesion: 0.33
Nodes (6): Requirement: Person chooses from the discovered list, Scenario: Assign a level for Claude Code, Scenario: Choices are menus of what was discovered, Scenario: Nothing is written before confirmation, Scenario: Offered during the interactive install, Scenario: Setup shows current and recommended

### Community 52 - "cli-install.test.js"
Cohesion: 0.13
Nodes (26): copilotAgent(), HARNESSES, POSIX, asThreeFour(), FORMATS, manifestFile(), projectWithOverrides(), readManifest() (+18 more)

### Community 53 - "configFor"
Cohesion: 0.27
Nodes (12): configFor(), isObj(), isWithin(), loadConfig(), locateConfig(), normalizePath(), onProject(), projectConfig() (+4 more)

### Community 54 - "graph-model.d.ts"
Cohesion: 0.15
Nodes (12): Dispatch, GraphNode, GraphNodeData, GraphView, Observation, PanelEntry, RecentActivity, RecentSession (+4 more)

### Community 55 - "cli-tools.test.js"
Cohesion: 0.08
Nodes (28): home, dangling(), setup(), wsl(), FAKE_MOUNTS, wsl(), block(), CATALOG (+20 more)

### Community 56 - "data-analyst.agent.md"
Cohesion: 0.13
Nodes (14): Anti-patterns to avoid, Authority, Boundaries, Collaboration, Context rules, Data quality checklist, Expected output, Experiment protocol (+6 more)

### Community 57 - "Requirements"
Cohesion: 0.06
Nodes (30): agent-tool-access Specification, Purpose, Requirement: Absent access preserves current behavior, Requirement: Access is not a security boundary, Requirement: Claude Code translation, Requirement: Effective access is inspectable, Requirement: Harness field names reserved, Requirement: Other harnesses unaffected (+22 more)

### Community 58 - "audio-designer.md"
Cohesion: 0.14
Nodes (13): Analysis protocol, Anti-patterns to avoid, Audibility checklist, Authority, Boundaries, Collaboration, Context rules, Expected output (+5 more)

### Community 59 - "ADR 0001 — `canonkit tool`: um namespace próprio, que só integra"
Cohesion: 0.20
Nodes (10): ADR 0001 — `canonkit tool`: um namespace próprio, que só integra, Alternativas consideradas, Consequências aceitas, Contexto, Decisão, Emenda 2026-11-12 (2) — o mesmo filtro em mais três resolvedores, Emenda 2026-11-12 — WSL: o resolvedor ignora binários do lado Windows, Publisher e pin — o que foi verificado (2026-10-19) (+2 more)

### Community 60 - "Orchestrate"
Cohesion: 0.06
Nodes (28): Before dispatch and after return, Invocation evidence and learning from use, Laya advice in practical HIGH handoffs, Requests, Tools for matching inputs, Choose the destination, Incidental findings and the project backlog, Obtain authorization and write (+20 more)

### Community 61 - "Learning loop"
Cohesion: 0.22
Nodes (7): Learning proposal, Evaluate and decide, General contributions, Investigate, Learning loop, Privacy, Review and expiry

### Community 62 - "shellFileAccess"
Cohesion: 0.32
Nodes (8): commandIndex(), headTailFiles(), isDevicePath(), isNullSink(), psPaths(), redirectsOf(), sedAccess(), shellFileAccess()

### Community 63 - "Requirements"
Cohesion: 0.08
Nodes (25): Purpose, Requirement: ACL stubbing is test-only and absent from shipped code, Requirement: CLI spawns go through the shared harness, Requirement: Deterministic runtime discovery in CLI tests, Requirement: Fast tier for the inner loop, Requirement: Full suite remains the publish gate, Requirement: No wall-clock test budget, Requirement: Real ACL coverage is retained on Windows (+17 more)

### Community 64 - "execution-model.js"
Cohesion: 0.47
Nodes (4): EVENTS, executionSnapshot(), finite(), normalizeEvent()

### Community 65 - "managed-files.js"
Cohesion: 0.27
Nodes (14): checkHookFile(), applyBlock(), applyBlockLf(), esc(), readOwned(), readProjectBlock(), readRegularText(), replaceProjectBlock() (+6 more)

### Community 66 - "planInstall"
Cohesion: 0.22
Nodes (18): actionRowText(), applyClaudeUserPlan(), planInstall(), readProjectLocalSandbox(), recheckTelemetryRead(), safeAgentPath(), uninstallProject(), wrapText() (+10 more)

### Community 67 - "Requirements"
Cohesion: 0.12
Nodes (16): engineering-delivery Specification, Purpose, Requirement: Evidence-qualified completion, Requirement: Honest offline evidence, Requirement: Hypothesis-driven debugging, Requirement: Selective regression-first testing, Requirement: Two aspects within existing review, Requirements (+8 more)

### Community 68 - "PARTE VI — GOVERNANÇA E EXECUÇÃO MULTIAGENTE"
Cohesion: 0.33
Nodes (6): 29. Autoridade e independência, 30. Revisão após a última alteração, 31. Paralelismo e worktrees, 32. Loops, retries e bloqueios, 33. Autorização humana, PARTE VI — GOVERNANÇA E EXECUÇÃO MULTIAGENTE

### Community 69 - "Requirement: The approved strict network setting has trusted global scope"
Cohesion: 0.40
Nodes (5): Requirement: The approved strict network setting has trusted global scope, Scenario: Existing strict network setting, Scenario: Other harnesses selected, Scenario: Strict network configuration without hook wiring, Scenario: Unsupported or unknown version

### Community 70 - "Requirements"
Cohesion: 0.09
Nodes (22): Purpose, Requirement: Composite controls preserve one interaction target, Requirement: Interface and gameplay states remain distinct, Requirement: LOW changes remain proportionate, Requirement: Shared decisions have distinct owners, Requirement: Skills do not create authority or mandatory dependencies, Requirement: ux-reviewer owns UX and accessibility, Requirement: visual-designer provides UI-first visual direction (+14 more)

### Community 71 - "software-engineer.md"
Cohesion: 0.14
Nodes (13): Authority, Boundaries, Collaboration, Context Rules, Debugging, Expected output, How to Handle Handoffs, Implementation Protocol (+5 more)

### Community 72 - "dashboard.test.js"
Cohesion: 0.10
Nodes (5): { contextContributors, retainedTotals, allowedRequest, localHost, server }, HOOK, { normalizeEvent, executionSnapshot }, { RECENT_ACTIVITY_WINDOW_MS }, SERVER

### Community 73 - "architect.md"
Cohesion: 0.15
Nodes (12): Analysis protocol, Anti-patterns, Authority, Boundaries, Collaboration, Expected output, Mission, Pre-report gate (+4 more)

### Community 74 - "Swift"
Cohesion: 0.29
Nodes (6): Establish the project, Implementation and diagnosis, Security when relevant, Swift, Team boundary, Verify the changed boundary

### Community 75 - "tech-writer.md"
Cohesion: 0.14
Nodes (13): Approach, Authority, Boundaries, Collaboration, Context rules, Documentation protocol, Expected output, Installation and operational guides (+5 more)

### Community 76 - "performance-reviewer.md"
Cohesion: 0.15
Nodes (12): Analysis protocol, Boundaries, Collaboration, Context rules, Expected output, Measurement procedure, Mission, Operational authority (+4 more)

### Community 77 - "qa-reviewer.md"
Cohesion: 0.15
Nodes (12): Analysis protocol, Authority, Boundaries, Collaboration, Edge-case checklist, Expected output, Mission, Pre-report gate (+4 more)

### Community 78 - "Game art direction"
Cohesion: 0.33
Nodes (5): Authority and scope, Establish the direction and viewing context, Findings and evidence, Game art direction, Review the relevant surfaces

### Community 79 - "game-designer.md"
Cohesion: 0.15
Nodes (12): Analysis protocol, Anti-patterns to avoid, Authority, Boundaries, Collaboration, Context rules, Expected output, Mission (+4 more)

### Community 80 - "main.tsx"
Cohesion: 0.07
Nodes (57): addSelection(), agentName(), arrangeGraph(), byRecency(), fmtDate(), FORMER_NAMES, graphFor(), human() (+49 more)

### Community 81 - "Requirements"
Cohesion: 0.12
Nodes (16): game-art-direction Specification, Purpose, Requirement: Game-art knowledge is an optional project skill, Requirement: Game-art procedures load only for relevant surfaces, Requirement: Game-art procedures preserve domain boundaries, Requirement: Game-art review uses surface-specific visual criteria, Requirement: Knowledge availability does not fabricate a specialist, Requirements (+8 more)

### Community 82 - "validate.mjs"
Cohesion: 0.15
Nodes (35): accessProblem(), checkBashScript(), filesIn(), findBash(), findPython(), frontmatterField(), frontmatterLines(), gitResult() (+27 more)

### Community 83 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 84 - "ml-engineer.md"
Cohesion: 0.18
Nodes (10): Authority, Boundaries, Collaboration, Context rules, Expected output, Mission, Modeling protocol, Non-negotiable principle (+2 more)

### Community 85 - "Q: quais desses ajustes ainda fazem sentido?"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: quais desses ajustes ainda fazem sentido?, Source Nodes

### Community 86 - "Q: agora falta o passo 9 do handoff!"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: agora falta o passo 9 do handoff!, Source Nodes

### Community 87 - "Requirements"
Cohesion: 0.12
Nodes (16): Purpose, Requirement: A pack owns one skill copy per fixed project target, Requirement: An unowned destination at any target is a collision, Requirement: Downgrade guidance names every pack the newer CLI wrote, Requirement: Re-adding a legacy pack completes it without altering existing copies, Requirement: Receipts from the two-target CLI are read without migration, Requirement: Unknown receipt entries are still rejected, Requirements (+8 more)

### Community 88 - "hook-codex.test.js"
Cohesion: 0.14
Nodes (10): bash(), codexInput(), { evaluate, GATE_KINDS }, FIXTURES, FIXTURES_DIR, HOOKS_DIR, { normalizeCodex, parsePatch, codexOutput, CODEX_GATE_MODES }, patch() (+2 more)

### Community 89 - "cli.js"
Cohesion: 0.07
Nodes (60): allSecurityRows(), applyInstall(), askInstallChoice(), askRecommendedSetup(), bufferInstallReport(), chooseProjectItems(), chooseProjectScope(), chooseTargets() (+52 more)

### Community 90 - "ref_node_path"
Cohesion: 0.06
Nodes (23): readAgents(), FORMER, RENAMES, BIN, sources, REPO, SCRIPT, repo (+15 more)

### Community 91 - "visual-designer.md"
Cohesion: 0.20
Nodes (9): Analysis protocol, Authority, Boundaries, Collaboration, Context rules, Expected output, Mission, Responsibilities (+1 more)

### Community 92 - "security-reviewer.md"
Cohesion: 0.15
Nodes (12): Analysis protocol, Authority, Boundaries, Collaboration, Expected output, Mission, Pre-report gate, Reading code and diffs (+4 more)

### Community 93 - "Requirement: Capability-based environment selection"
Cohesion: 0.50
Nodes (4): Requirement: Capability-based environment selection, Scenario: Container and WSL evidence overlap, Scenario: Marker or dependency is insufficient, Scenario: Native Windows remains usable

### Community 94 - "Requirement: User and project configuration with override"
Cohesion: 0.50
Nodes (4): Requirement: User and project configuration with override, Scenario: Nothing configured, Scenario: Project overrides a level, Scenario: Project raises only effort

### Community 95 - "Requirements"
Cohesion: 0.15
Nodes (12): orchestrator-compatibility Specification, Purpose, Requirement: Coverage under orchestrators is explicit, Requirement: No dependency on an orchestrator, Requirement: Orchestrator guide, Requirement: Profile prompts point to CanonKit, Requirements, Scenario: Gate under OpenBot full access (+4 more)

### Community 96 - "sandbox-files.js"
Cohesion: 0.30
Nodes (15): plain(), addressedNames(), dropSandboxBlock(), gitIgnoreSandboxFiles(), observeSandboxPlaceholders(), readExclude(), SANDBOX_MARKERS, SANDBOX_PLACEHOLDERS (+7 more)

### Community 97 - "ADR 0008 — `tool add openspec --harness`: o usuário escolhe para quais harnesses o openspec é configurado"
Cohesion: 0.14
Nodes (11): ADR 0002 — Hooks Git do Graphify por opt-in, Compatibilidade e migração, Decisão, Evidência upstream, Validação e limites, ADR 0008 — `tool add openspec --harness`: o usuário escolhe para quais harnesses o openspec é configurado, Alternativas consideradas, Consequências aceitas (+3 more)

### Community 100 - "copilot-setup-steps"
Cohesion: 0.11
Nodes (17): permissions, runs-on, steps, timeout-minutes, jobs, copilot-setup-steps, name, on (+9 more)

### Community 101 - "Requirement: Codex setup ties effort to the chosen model"
Cohesion: 0.50
Nodes (4): Requirement: Codex setup ties effort to the chosen model, Scenario: Existing effort conflicts with a new model, Scenario: Model has fewer effort levels, Scenario: Setup is cancelled

### Community 102 - "Requirement: Telemetry read stays outside the recommended set"
Cohesion: 0.50
Nodes (4): Requirement: Telemetry read stays outside the recommended set, Scenario: Entry removed by hand, Scenario: No terminal, --yes or dry run, Scenario: Recommended setup accepted

### Community 103 - "Requirements"
Cohesion: 0.05
Nodes (37): context-continuity Specification, Purpose, Requirement: Agent messages never authorize, Requirement: Compact resumable handoff, Requirement: Cross-session review tied to the reviewed revision, Requirement: Handoff card for queue messages, Requirement: One writer per worktree across sessions, Requirement: Review brief with resolved diff scope (+29 more)

### Community 104 - "models-command.test.js"
Cohesion: 0.28
Nodes (6): claudeRunner(), codexRunner(), HELP, NOW, ok(), recordingClaude()

### Community 105 - "Requirements"
Cohesion: 0.09
Nodes (22): model-selection Specification, Purpose, Requirement: Discovery is explicit and contained, Requirement: Doctor reports drift without failing, Requirement: Inspect effective choices, Requirement: Install applies resolved choices where verified, Requirement: Need levels are the recommended path, Requirement: No shipped cross-vendor equivalence (+14 more)

### Community 106 - "devops.md"
Cohesion: 0.18
Nodes (10): Boundaries, Collaboration, Conservative production approach, Context rules, Expected output, Mission, Operational analysis protocol, Operational authority (+2 more)

### Community 107 - "product-owner.md"
Cohesion: 0.18
Nodes (10): Analysis protocol, Authority, Boundaries, Collaboration, Context rules, Expected output, Mission, Responsibilities (+2 more)

### Community 108 - "ux-reviewer.md"
Cohesion: 0.18
Nodes (10): Analysis protocol, Authority, Boundaries, Checklist WCAG AA, Collaboration, Composite-control invariant, Expected output, Mission (+2 more)

### Community 109 - ".github/skills/openspec-explore/SKILL.md"
Cohesion: 0.18
Nodes (10): Check for context, Ending Discovery, Guardrails, Handling Different Entry Points, OpenSpec Awareness, Planning a Change, The Stance, What You Don't Have To Do (+2 more)

### Community 110 - "highRisk"
Cohesion: 0.38
Nodes (7): highRisk(), isAbsolutePath(), isNoise(), isPerfBudget(), isTestFile(), namesAuth(), projectAdds()

### Community 111 - "validate-python.py"
Cohesion: 0.24
Nodes (10): agent_pattern(), main(), validate_codex_toml(), validate_escalation(), validate_python_syntax(), validate_role_procedures(), validate_shared_sections(), validate_skills() (+2 more)

### Community 112 - ".opencode/skills/openspec-explore/SKILL.md"
Cohesion: 0.18
Nodes (10): Check for context, Ending Discovery, Guardrails, Handling Different Entry Points, OpenSpec Awareness, Planning a Change, The Stance, What You Don't Have To Do (+2 more)

### Community 113 - "Requirement: Every segment of a write target is checked"
Cohesion: 0.08
Nodes (23): project-tool-safety Specification, Purpose, Requirement: Every segment of a write target is checked, Requirement: Git in the project runs without repository-chosen code, Requirement: Project files are read only when they are regular files, Requirement: Tool diagnostics identify skipped Windows binaries and sanitize paths, Requirements, Scenario: A FIFO AGENTS.md does not hang project specialist changes (+15 more)

### Community 114 - "OpenSpec Agent"
Cohesion: 0.20
Nodes (9): Agent-Compatible CLI Commands (prefer `--json` for structured output), Available Commands, Best Practices, Creating New Changes, Interactive CLI Commands (use when prompted by the user), Key Directories, OpenSpec Agent, What is OpenSpec? (+1 more)

### Community 115 - "opsx-explore.prompt.md"
Cohesion: 0.20
Nodes (9): Check for context, Ending Discovery, Guardrails, OpenSpec Awareness, Planning a Change, The Stance, What You Don't Have To Do, What You Might Do (+1 more)

### Community 116 - "Requirement: Suggest an OpenSpec change when qualifying work starts"
Cohesion: 0.13
Nodes (14): product-discovery Specification, Purpose, Requirement: Existing requirements stay authoritative, Requirement: Proportional product clarification, Requirement: Suggest an OpenSpec change when qualifying work starts, Requirements, Scenario: Change already selected, Scenario: Clear small request (+6 more)

### Community 117 - "Requirement: Telemetry read exception is opt-in and confirmed"
Cohesion: 0.20
Nodes (10): Requirement: Telemetry read exception is opt-in and confirmed, Scenario: Already covered, Scenario: Enter or closed input keeps it closed, Scenario: Folder becomes a link after the choice, Scenario: Linked home folder, Scenario: Offered in the customize review, Scenario: Person opts in, Scenario: Re-install after opt-in (+2 more)

### Community 118 - "Quickstart"
Cohesion: 0.20
Nodes (10): Check Claude Code, Choose models, Install, Install without the runtime menu, Preview an install, Quickstart, Start the optional dashboard in Windows PowerShell, Start the optional dashboard on Linux, macOS or Git Bash (+2 more)

### Community 119 - "Requirement: Strict sandbox configuration preserves explicit requirements"
Cohesion: 0.33
Nodes (6): Requirement: Strict sandbox configuration preserves explicit requirements, Scenario: Diagnostics for automatic approval, Scenario: Existing strict policy on native Windows, Scenario: Marker or dependency is insufficient, Scenario: Missing dependency or unknown effective override, Scenario: Sandbox-capable platform

### Community 120 - "agents.js"
Cohesion: 0.13
Nodes (19): ACCESS_LEVELS, claudeRestriction(), describeRestriction(), READ_TOOLS, RESERVED_KEYS, reservedKeyOf(), AUTHORITIES, choiceFor() (+11 more)

### Community 121 - "devops: operational checklists"
Cohesion: 0.29
Nodes (6): Deployment and rollback, devops: operational checklists, Incidents and runbooks, Jobs and queues, Reliability and observability standards, Support services

### Community 122 - "Rendered interface review"
Cohesion: 0.22
Nodes (8): Choose the relevant checks, Composite controls when the risk calls for it, Evidence, verdict and recheck, M1 — Inspect the intended visual language, M2 — Exercise applicable states and outcomes, M3 — Rendered content, access and failures, M4 — Motion, geometry and continuity, Rendered interface review

### Community 123 - "ref_node_module"
Cohesion: 0.29
Nodes (6): require, setup(), warn(), fake(), marked(), wrap()

### Community 124 - "performance-reviewer: measurement procedure"
Cohesion: 0.50
Nodes (3): Measurement discipline, performance-reviewer: measurement procedure, When the budget itself is the question

### Community 125 - "Requirements"
Cohesion: 0.10
Nodes (20): environment-security-policy Specification, Purpose, Requirement: Automatic installation of supported restrictions, Requirement: Native configuration is not shell authorization, Requirement: No implicit machine provisioning, Requirement: Sandbox auto-approval requires the full effective sandbox profile, Requirement: Unapplied strict keys are reported, never claimed, Requirement: What is shown is what is written (+12 more)

### Community 126 - "Requirement: Restrictive and reversible installation lifecycle"
Cohesion: 0.25
Nodes (8): Requirement: Restrictive and reversible installation lifecycle, Scenario: Broken settings in a mixed-target installation, Scenario: Dry run, Scenario: Empty settings file, Scenario: Ordinary global removal, Scenario: Project-only reversal, Scenario: Reinstallation or environment change, Scenario: User edits settings after installation

### Community 127 - "check-enforced.mjs"
Cohesion: 0.14
Nodes (9): adapters, BLOCKS, { GATE_KINDS, RECORD_KINDS }, known, listed, out, REPO, requireCjs (+1 more)

### Community 128 - "config.yaml"
Cohesion: 0.50
Nodes (3): githubCopilot, cloudAgent, schema

### Community 129 - "canonkit-codex.js"
Cohesion: 0.18
Nodes (16): CODEX_GATE_MODES, codexEnv(), codexOutput(), core(), fs, isObj(), main(), normalizeCodex() (+8 more)

### Community 130 - "canonkit-hook.test.js"
Cohesion: 0.19
Nodes (15): canonkit — OpenCode specifics, activity(), decide(), edit(), HOOK, hookEnv(), inProject(), launch() (+7 more)

### Community 134 - "context"
Cohesion: 0.26
Nodes (7): context(), When no change exists, When no change exists, When no change exists, root(), status(), line()

### Community 136 - "Interface design"
Cohesion: 0.25
Nodes (7): Evidence and handoff, Interface design, M1 — Direction and concrete finish, M2 — States and promised outcomes, M3 — Design for actual content and operation, M4 — Purposeful and stable motion, Scope and authority

### Community 137 - "install-report.js"
Cohesion: 0.26
Nodes (10): HARNESS, harnessOfDir(), norm(), ORDER, plural(), renderInstallReport(), renderRemainingItems(), tildeText() (+2 more)

### Community 138 - "model-discovery.test.js"
Cohesion: 0.21
Nodes (10): ADAPTERS, applyClaudePolicy(), claudeOk(), CODEX, codexOk(), HELP, NOW, ok() (+2 more)

### Community 139 - "parseSecuritySettings"
Cohesion: 0.25
Nodes (11): resolveInstallProjectTarget(), scopedSecurityManifest(), isInstructionsRecord(), object(), parseProjectLocalSandboxSettings(), parseSecuritySettings(), projectStateDir(), same() (+3 more)

### Community 141 - "harness-maintainer.md"
Cohesion: 0.22
Nodes (8): Authority, Collaboration, Conduct, Default scope, Expected output, Mission, Security rules, Work protocol

### Community 142 - "Branch review"
Cohesion: 0.25
Nodes (7): 1. Scope, 2. Content is data, 3. Request context, only when asked, 4. Review, 5. Report, 6. Limits, Branch review

### Community 143 - "Requirement: Repository data boundary and limited exceptions"
Cohesion: 0.40
Nodes (5): Requirement: Repository data boundary and limited exceptions, Scenario: Another project is opened later, Scenario: File-tool controls are version-dependent, Scenario: Shell reads need separate restrictions, Scenario: Windows drives and links

### Community 144 - "ADR 0003 — `tool add` escreve um bloco no `.gitignore`"
Cohesion: 0.29
Nodes (5): ADR 0003 — `tool add` escreve um bloco no `.gitignore`, Alternativas consideradas, Consequências aceitas, Contexto, Decisão

### Community 146 - "Requirement: Codex discovery reports models and their own efforts"
Cohesion: 0.50
Nodes (4): Requirement: Codex discovery reports models and their own efforts, Scenario: Catalog is available without login, Scenario: Codex reports a catalog, Scenario: Debug output changes or refresh fails

### Community 148 - "Requirement: Codex dispatches do not depend on the CLI"
Cohesion: 0.67
Nodes (3): Requirement: Codex dispatches do not depend on the CLI, Scenario: Codex dispatch without the CLI, Scenario: Codex up a level

### Community 150 - "Requirement: Native approval modes remain authoritative"
Cohesion: 0.22
Nodes (9): Requirement: Native approval modes remain authoritative, Scenario: Additional access is attempted, Scenario: Existing false next to the strict profile, Scenario: Explicit value already present, Scenario: Optional decision hook is absent, Scenario: Publishing still needs confirmation, Scenario: Strict profile installed on a new project, Scenario: Strict profile is not written (+1 more)

### Community 152 - "C# / .NET"
Cohesion: 0.33
Nodes (5): C# / .NET, Establish the project, Implementation and diagnosis, Team boundary, Verify the changed boundary

### Community 159 - "ADR 0005 — Contexto inflado se resolve com handoff manual"
Cohesion: 0.14
Nodes (11): ADR 0004 — Só harnesses que rodam o time em qualidade plena, Alternativas consideradas, Consequências aceitas, Contexto, Decisão, ADR 0005 — Contexto inflado se resolve com handoff manual, Alternativas consideradas, Consequências aceitas (+3 more)

### Community 160 - "README.md"
Cohesion: 0.29
Nodes (5): C++, Establish the project, Implementation and diagnosis, Team boundary, Verify the changed boundary

### Community 161 - "renderDoctorReport"
Cohesion: 0.33
Nodes (8): printReport(), clip(), label(), mark(), renderDoctorReport(), wrap(), rows, scoped

### Community 164 - "Go"
Cohesion: 0.29
Nodes (6): Establish the project, Go, Implementation and diagnosis, Security when relevant, Team boundary, Verify the changed boundary

### Community 166 - "React"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, React, Team boundary, Verify the changed boundary

### Community 167 - "Go"
Cohesion: 0.29
Nodes (6): Establish the project, Go, Implementation and diagnosis, Security when relevant, Team boundary, Verify the changed boundary

### Community 173 - "Requirements"
Cohesion: 0.05
Nodes (38): observability-dashboard Specification, Purpose, Requirement: Dashboard communicates stale and unknown data, Requirement: Dashboard is passive and locally secured, Requirement: Dashboard lists recently active sessions together, Requirement: Dashboard presents observed graph and conditional routes separately, Requirement: Graph shows the selected sessions together, Requirement: Selection and layout survive polling (+30 more)

### Community 181 - "num"
Cohesion: 0.32
Nodes (8): awaitHandback(), contextBands(), contextReminder(), currentContextTokens(), num(), scanTranscript(), transcriptUsage(), usageTotals()

### Community 189 - "ADR 0006 — Modelo e effort escolhidos pela pessoa, a partir do que o harness informa"
Cohesion: 0.12
Nodes (16): Responsibilities, Adendo: Codex (2026-11-10), Adendo: recomendações por harness (2026-11-13), ADR 0006 — Modelo e effort escolhidos pela pessoa, a partir do que o harness informa, Alternativas consideradas, Consequências aceitas, Contexto, Decisão (+8 more)

### Community 190 - "Security policy"
Cohesion: 0.29
Nodes (6): In scope, Out of scope, Reporting a vulnerability, Security policy, Supported versions, Verifying a release

### Community 193 - "InstallManifest"
Cohesion: 0.17
Nodes (17): absent(), atomic(), digest(), exclusivePrivate(), InstallManifest, read(), regularPath(), removeManagedBlock() (+9 more)

### Community 195 - "Requirement: Read model classifies recent session activity"
Cohesion: 0.10
Nodes (20): execution-observability Specification, Purpose, Requirement: Dispatch aggregation respects observed identity and time, Requirement: Gate observations separate kind from decision, Requirement: Read model classifies recent session activity, Requirement: Runtime observations preserve evidence boundaries, Requirements, Scenario: Agent type is not observed (+12 more)

### Community 196 - "scripts"
Cohesion: 0.10
Nodes (20): scripts, dashboard:build, dashboard:typecheck, eval, eval:quality, format, format:check, lint (+12 more)

### Community 197 - "main"
Cohesion: 0.25
Nodes (8): allow(), claudeEnv(), claudeOutput(), evaluate(), main(), normalizeClaude(), run(), writeLog()

### Community 200 - "canonkit-opencode.js"
Cohesion: 0.23
Nodes (11): core, inputOf(), isObj(), normalizeOpencode(), onExecuteBefore(), onShellCreate(), OPENCODE_GATE_MODES, opencodeDecision() (+3 more)

### Community 207 - "security.js"
Cohesion: 0.09
Nodes (37): applySecurityAnswer(), compileUserSettings(), ALLOW_READ, applyRuntimeReads(), assessClaude(), atLeast(), compileInstructionFiles(), compileNetworkSecurity() (+29 more)

### Community 209 - "Kotlin"
Cohesion: 0.29
Nodes (6): Establish the project, Framework boundaries when present, Implementation and diagnosis, Kotlin, Team boundary, Verify the changed boundary

### Community 210 - "allowRead"
Cohesion: 0.13
Nodes (19): Requirement: Detected runtime read exceptions in user settings, Requirement: Recommended runtime reads stay narrow, Requirement: Telemetry read exception stays narrow, Scenario: Ambiguous user settings, Scenario: Broader entry already present, Scenario: Everything already covered, Scenario: Look-alike paths, Scenario: Missing item confirmed interactively (+11 more)

### Community 212 - "Requirement: Weaker repository values require confirmation"
Cohesion: 0.29
Nodes (7): Requirement: Weaker repository values require confirmation, Scenario: Closed input or interrupt, Scenario: Enter accepts the recommended answer, Scenario: Nothing weaker, Scenario: Weaker value in local settings, Scenario: Weaker values in the repository settings, Scenario: Weaker values without a terminal

### Community 216 - "compilerOptions"
Cohesion: 0.17
Nodes (11): compilerOptions, jsx, lib, module, moduleResolution, noEmit, skipLibCheck, strict (+3 more)

### Community 220 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, eslint, prettier, react, react-dom, @types/node, @types/prompts, @types/react (+5 more)

### Community 226 - "Java"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, Java, Team boundary, Verify the changed boundary

### Community 227 - "Requirement: Security changes follow the install's recommended-setup answer"
Cohesion: 0.40
Nodes (5): Requirement: Security changes follow the install's recommended-setup answer, Scenario: Customize keeps the explicit review, Scenario: Keep current leaves absent strict keys unset, Scenario: Recommended accepted in a terminal, Scenario: --recommended without a terminal

### Community 236 - "Backlog cycle"
Cohesion: 0.17
Nodes (11): 1. Pick and confirm, 2. Classify and size the ceremony, 3. Stop for approval, 4. Implement, 5. Verify before review, 6. Review, 7. Close out, 8. Commit decision (+3 more)

### Community 240 - "Python"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, Python, Team boundary, Verify the changed boundary

### Community 247 - "React"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, React, Team boundary, Verify the changed boundary

### Community 255 - "Rust"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, Rust, Team boundary, Verify the changed boundary

### Community 258 - "Frontend third-party notices"
Cohesion: 0.40
Nodes (4): BSD 3-Clause License, Frontend third-party notices, ISC License, MIT License

### Community 266 - "TypeScript"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, Team boundary, TypeScript, Verify the changed boundary

### Community 280 - "globList"
Cohesion: 0.50
Nodes (5): globList(), globMatcher(), isCatchAll(), matchSegment(), matchSegments()

### Community 282 - "Requirement: Network authorization remains outside repository control"
Cohesion: 0.40
Nodes (5): Requirement: Network authorization remains outside repository control, Scenario: A dependency registry is suggested, Scenario: Harness merges a repository expansion, Scenario: Strict sandbox network configuration, Scenario: Unsandboxed or separate network tool

### Community 283 - "Requirement: Reinstallation migrates attributable legacy Claude hooks"
Cohesion: 0.40
Nodes (5): Requirement: Reinstallation migrates attributable legacy Claude hooks, Scenario: Existing user upgrades to native defaults, Scenario: Explicit optional hooks and subsequent removal, Scenario: Mixed or ambiguous integrations, Scenario: Project declined

### Community 286 - "Requirement: Unreadable choice files degrade to the agent file"
Cohesion: 0.50
Nodes (4): Requirement: Unreadable choice files degrade to the agent file, Scenario: Linked project file, Scenario: Newer file version, Scenario: Sandbox hides the user file

### Community 290 - "Requirement: Codex recommended models follow the tier naming rule"
Cohesion: 0.40
Nodes (5): Requirement: Codex recommended models follow the tier naming rule, Scenario: Effort not reported, Scenario: Missing tier, Scenario: Mixed versions, Scenario: Numeric comparison

### Community 293 - "Context tune"
Cohesion: 0.22
Nodes (8): classifyEnvironment(), 1. Measure the baseline, 2. Separate signal from noise, 3. Silence it where the setting stays saved, in this order, 4. What not to do, 5. Measure again and report, Context tune, env()

### Community 297 - "Requirement: Recommended per-harness model setup"
Cohesion: 0.50
Nodes (4): Requirement: Recommended per-harness model setup, Scenario: Existing choices, Scenario: Recommended Claude levels, Scenario: Recommended value not discovered

### Community 300 - "Requirement: Claude Code dispatches carry the effective choice"
Cohesion: 0.29
Nodes (7): Requirement: Claude Code dispatches carry the effective choice, Scenario: Choice changed after the last install, Scenario: CLI unavailable inside the sandbox, Scenario: Dispatch in a project with a deep override, Scenario: Going up a level, Scenario: Model value is not an alias, Scenario: Nothing configured

## Knowledge Gaps
- **1287 isolated node(s):** `READ_TOOLS`, `AUTHORITIES`, `NEEDS`, `MARKERS`, `DEFAULT_TARGETS` (+1282 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1480 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **28 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Work-memory lessons

**Known dead ends** — questions that led nowhere; don't re-derive.
- "quais desses ajustes ainda fazem sentido?" -> `scanTranscript()`, `transcriptUsage()`
- "agora falta o passo 9 do handoff!" -> `Hooks`, `HOOK`

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `doctor()` connect `doctor` to `context`, `hook-wiring.js`, `addSpecialists`, `renderDoctorReport`, `doctor.js`, `canonkit`, `Requirements`, `cli-install.test.js`, `ADR 0001 — `canonkit tool`: um namespace próprio, que só integra`, `ADR 0006 — Modelo e effort escolhidos pela pessoa, a partir do que o harness informa`, `managed-files.js`, `allowRead`, `cli.js`, `sandbox-files.js`, `Requirements`, `.github/skills/openspec-explore/SKILL.md`, `.opencode/skills/openspec-explore/SKILL.md`, `opsx-explore.prompt.md`, `Quickstart`, `agents.js`?**
  _High betweenness centrality (0.163) - this node is a cross-community bridge._
- **Are the 43 inferred relationships involving `doctor()` (e.g. with `copilotAgent()` and `opencodeAgent()`) actually correct?**
  _`doctor()` has 43 INFERRED edges - model-reasoned connections that need verification._
- **What connects `READ_TOOLS`, `AUTHORITIES`, `NEEDS` to the rest of the system?**
  _1287 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `model-discovery.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13450292397660818 - nodes in this community are weakly interconnected._
- **Why does `prompts` connect `cli.js` to `package.json`, `cli-install.test.js`, `models-command.js`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `Quickstart` connect `Quickstart` to `canonkit`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._