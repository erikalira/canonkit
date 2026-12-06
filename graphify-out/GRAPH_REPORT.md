# Graph Report - canonkit  (2026-12-06)

## Corpus Check
- 204 files · ~465,082 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 5, .jsonc 1, .css 1)

## Summary
- 2524 nodes · 4791 edges · 167 communities (141 shown, 26 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 232 edges (avg confidence: 0.91)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7f0f2152`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- model-discovery.js
- package.json
- addSpecialists
- Subagents
- with
- Requirements
- security-cli.test.js
- canonkit-hook.js
- serve.js
- installDistribution
- eval-quality.mjs
- publish
- main
- decide
- eval-laya.mjs
- git-ignore-sandbox-files.test.js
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
- Quickstart
- PARTE VII — EXPERIMENTAÇÃO E BENCHMARKS
- ref_node_fs
- Requirements
- 40. Dashboard existente
- PARTE X — IMPLEMENTAÇÃO, TESTES E ENTREGA
- updates
- Requirements
- Requirement: Codex project choices reach project dispatches
- Requirements
- canonkit
- 34. Desenho experimental
- uninstall.test.js
- Requirement: Actionable native remediation and honest entry-point scope
- Requirements
- Requirement: Capability-based environment selection
- Requirement: Runtime read coverage is diagnosed
- Requirement: ACL stubbing is test-only and absent from shipped code
- install
- cli-install.test.js
- configFor
- graph-model.d.ts
- model-selection Specification
- Requirements
- Pipe — DevOps / Platform / Operations Agent
- Orchestrate
- Learning loop
- Requirements
- execution-model.js
- Requirements
- Requirements
- dashboard.test.js
- install-report.js
- Swift
- doctor
- Game art direction
- main.tsx
- Requirements
- validate.mjs
- Q: quais desses ajustes ainda fazem sentido?
- Q: agora falta o passo 9 do handoff!
- Requirements
- hook-codex.test.js
- ADR 0009 — Canais de instalação: npm (via `npx` ou global) agora; Homebrew, WinGet e script avulso adiados
- ref_node_path
- cli.js
- ADR 0002 — Hooks Git do Graphify por opt-in
- copilot-setup-steps
- Requirement: User-invoked backlog-item session cycle
- Requirements
- highRisk
- validate-python.py
- Requirement: Every segment of a write target is checked
- OpenSpec Agent
- Requirement: Suggest an OpenSpec change when qualifying work starts
- Rendered interface review
- Requirements
- Requirement: Restrictive and reversible installation lifecycle
- config.yaml
- canonkit-codex.js
- context
- Interface design
- ADR 0008 — `tool add openspec --harness`: o usuário escolhe para quais harnesses o openspec é configurado
- cli-tools.test.js
- Requirement: Repository data boundary and limited exceptions
- Requirement: Native approval modes remain authoritative
- Requirement: Strict sandbox configuration preserves explicit requirements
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
- Requirement: Codex discovery reports models and their own efforts
- Requirement: User and project configuration with override
- vite.config.mts
- Backlog cycle
- Python
- migrateClaudeHooks
- React
- Requirement: Discovery degrades to unknown, never to failure
- repository
- Rust
- bugs
- Frontend third-party notices
- src/package.json
- dependencies
- Requirement: Telemetry read stays outside the recommended set
- TypeScript
- engines
- fmtDate
- human
- observationNodeId
- recentSelection
- short
- showAllRecent
- stableLaneOrder
- timelineAgents
- globList
- Requirement: Person chooses from the discovered list
- Requirement: Network authorization remains outside repository control
- Requirement: Reinstallation migrates attributable legacy Claude hooks
- opencode-plugin.mjs
- Requirement: Unreadable choice files degrade to the agent file
- Requirement: Codex recommended models follow the tier naming rule
- Context tune
- Requirement: Codex dispatches do not depend on the CLI
- Requirement: Recommended per-harness model setup
- Requirement: Claude Code dispatches carry the effective choice
- Requirement: Vendor-neutral agent need level

## God Nodes (most connected - your core abstractions)
1. `doctor()` - 77 edges
2. `main()` - 38 edges
3. `securityDiagnosis()` - 35 edges
4. `installDistribution()` - 34 edges
5. `toolAdd()` - 33 edges
6. `App()` - 30 edges
7. `planInstall()` - 28 edges
8. `decide()` - 28 edges
9. `InstallManifest` - 27 edges
10. `addSpecialists()` - 22 edges

## Surprising Connections (you probably didn't know these)
- `Adendo: recomendações por harness (2026-11-13)` --references--> `install()`  [INFERRED]
  docs/adr/0006-runtime-model-discovery.md → bin/cli.js
- `Alternativas consideradas` --references--> `install()`  [INFERRED]
  docs/adr/0007-sandbox-placeholder-exclude.md → bin/cli.js
- `Scenario: Offered during the interactive install` --references--> `install()`  [INFERRED]
  openspec/specs/model-selection/spec.md → bin/cli.js
- `Scenario: Project choice is cleared before reinstall` --references--> `doctor()`  [INFERRED]
  openspec/specs/model-selection/spec.md → bin/cli.js
- `Scenario: Project core file is missing or diverges` --references--> `doctor()`  [INFERRED]
  openspec/specs/model-selection/spec.md → bin/cli.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Agents holding domain veto authority** — agents_archie_archie, agents_gard_gard, agents_scott_scott, agents_pixie_pixie, agents_quinn_quinn, agents_spencer_spencer, agents_dana_dana, agents_maya_maya, agents_nova_nova, agents_echo_echo [EXTRACTED 1.00]
- **Smallest-sufficient-solution doctrine across domains** — agents_archie_smallest_sufficient_architecture, agents_bob_smallest_correct_change, agents_scott_mvp, agents_gard_mitigation_priority, agents_dana_governing_principle, agents_spencer_minimum_structures [INFERRED 0.85]
- **Shared LOW/MEDIUM/HIGH risk triage protocol** — agents_archie_risk_classification, agents_bob_implementation_protocol, agents_gard_mitigation_priority, agents_quinn_test_strategy, agents_pipe_rollback_plan, agents_dana_experiment_protocol, agents_maya_core_loop, agents_nova_visual_language, agents_echo_mix_hierarchy, agents_pixie_interface_states [INFERRED 0.95]

## Communities (167 total, 26 thin omitted)

### Community 0 - "model-discovery.js"
Cohesion: 0.08
Nodes (51): harnessStaticTouches(), loud(), printMissing(), refuseOpencodeBelow2(), toolAdd(), toolExec(), toolList(), warnNewClaudeMd() (+43 more)

### Community 1 - "package.json"
Cohesion: 0.10
Nodes (19): author, bin, canonkit, description, files, homepage, keywords, license (+11 more)

### Community 2 - "addSpecialists"
Cohesion: 0.14
Nodes (24): addSpecialists(), changeProject(), choiceFor(), codexAgent(), codexChoiceFor(), copilotAgent(), core(), discoverModels() (+16 more)

### Community 3 - "Subagents"
Cohesion: 0.12
Nodes (15): Branches, Commit authorship, Core team — installed at user level (`~/.claude/agents`), Dedicated tools, not the shell, Domain specialists — installed per project (the repository's `.claude/agents/`), Durable preferences, HIGH-risk surfaces and who owns them, Images (+7 more)

### Community 4 - "with"
Cohesion: 0.05
Nodes (40): concurrency, cancel-in-progress, group, run, SHA256, VERSION, jobs, secrets (+32 more)

### Community 5 - "Requirements"
Cohesion: 0.06
Nodes (30): install-unified-catalog Specification, Purpose, Requirement: Dry run previews the whole flow, Requirement: Install output makes tool actions and outcomes clear, Requirement: Non-interactive install is unchanged unless asked, Requirement: Project items are offered only against a valid project, Requirement: Selection happens before any write, and cancelling writes nothing, Requirement: Selections reuse the existing installers (+22 more)

### Community 6 - "security-cli.test.js"
Cohesion: 0.10
Nodes (14): confirm(), answerModelPrompt(), capable(), customize(), customizePrompt(), fixture(), INSTALL, interactive() (+6 more)

### Community 7 - "canonkit-hook.js"
Cohesion: 0.08
Nodes (25): CATCH_ALL_SAMPLES, CLAUDE_GATE_MODES, CMD_PREFIX, CMD_PREFIX_VALUE, CONFIG_KEYS, DEFAULT_BANDS, fs, GATE_KINDS (+17 more)

### Community 8 - "serve.js"
Cohesion: 0.10
Nodes (30): ACTIVITY_HTML, addTo(), agentStatus(), allowedRequest(), contextContributors(), dispatches(), { executionSnapshot }, fs (+22 more)

### Community 9 - "installDistribution"
Cohesion: 0.12
Nodes (34): applyBlock(), claudeHome(), codexHome(), codexHooksPath(), configuration(), copilotAgentsDir(), copilotHome(), copyKeepingLocal() (+26 more)

### Community 10 - "eval-quality.mjs"
Cohesion: 0.08
Nodes (43): absent(), bytes(), catalog(), digest(), exists(), object(), PACKAGE_ROOT, readStackPack() (+35 more)

### Community 11 - "publish"
Cohesion: 0.07
Nodes (27): concurrency, cancel-in-progress, group, jobs, publish, test, name, on (+19 more)

### Community 12 - "main"
Cohesion: 0.15
Nodes (24): allSecurityRows(), askInstallChoice(), chooseHarness(), chooseProjectItems(), chooseProjectScope(), chooseTargets(), fitMenuLine(), harnessName() (+16 more)

### Community 13 - "decide"
Cohesion: 0.13
Nodes (16): askFor(), cap(), decide(), denyFor(), gitBypass(), gitCalls(), handbackBudget(), includedPathReason() (+8 more)

### Community 14 - "eval-laya.mjs"
Cohesion: 0.16
Nodes (15): contract(), createPlan(), enTicket, ownerQuestion, prediction(), ptTicket, ticketChecks(), ticketQuestions (+7 more)

### Community 15 - "git-ignore-sandbox-files.test.js"
Cohesion: 0.18
Nodes (11): block(), CATALOG, FAKE_NULLDEV, git(), gitDir, homeFor(), HOMES, PATH (+3 more)

### Community 16 - "software_factore.md"
Cohesion: 0.15
Nodes (12): 1. Missão, 29. Autoridade e independência, 30. Revisão após a última alteração, 31. Paralelismo e worktrees, 32. Loops, retries e bloqueios, 33. Autorização humana, 6. Auditoria obrigatória do repositório atual, 7. Respeitar o roadmap e o freeze (+4 more)

### Community 19 - "3. Princípios arquiteturais"
Cohesion: 0.15
Nodes (13): 2. Estado conhecido do CanonKit, 3. Princípios arquiteturais, 4. Separação de responsabilidades, 5. Restrições inegociáveis, Agent-on-Demand, Continuous Learning, Evidence-Driven, Governance-First (+5 more)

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
Cohesion: 0.08
Nodes (17): Decisão, ADAPTER_KINDS, ADAPTERS, ENV_KEYS, { evaluate, GATE_KINDS, RECORD_KINDS }, FS_CALLBACK_WRITES, FS_PROMISE_WRITES, FS_WRITES (+9 more)

### Community 28 - "hook-opencode.test.js"
Cohesion: 0.11
Nodes (14): OPENCODE_PLUGIN, adapter, call(), coreModule, denied(), FIXTURES, FIXTURES_DIR, HOOKS_DIR (+6 more)

### Community 29 - "models-command.js"
Cohesion: 0.07
Nodes (57): ACCESS_LEVELS, claudeRestriction(), describeRestriction(), READ_TOOLS, RESERVED_KEYS, cell(), MARKERS, paddedRows() (+49 more)

### Community 30 - "PARTE V — EVOLUÇÃO SKILL-FIRST DO CANONKIT"
Cohesion: 0.17
Nodes (12): 21. Auditoria dos agentes atuais, 22. Hipótese prioritária: a delegação para Bob, 23. Hipótese prioritária: conhecimento compartilhado do Gard, 24. Hipóteses posteriores, 25. Progressive disclosure, 26. Fonte canônica de conhecimento, 27. Separar seleção de conhecimento de delegação, 28. Perfis genéricos de execução (+4 more)

### Community 31 - "PARTE IX — ROADMAP INCREMENTAL"
Cohesion: 0.17
Nodes (12): 42. P0 — Diagnóstico e integração segura, 43. P1 — MVP operacional, 44. P2 — Experimentos Skill-First, 45. P3 — Evolução incremental do CanonKit, 46. P4 — Integração opcional automatizada, 47. P5 — Fábrica multiprojeto, 48. P6 — Automação orientada por eventos, 49. P7 — Otimização de contexto e modelos (+4 more)

### Community 32 - "58. Relatório final"
Cohesion: 0.20
Nodes (10): 58. Relatório final, A. Estado encontrado, B. Compatibilidade com OpenBot, C. Arquitetura, D. Experimentos, E. Comparação, F. Mudanças realizadas, G. Validação (+2 more)

### Community 33 - "Quickstart"
Cohesion: 0.22
Nodes (9): Check Claude Code, Choose models, Install, Install without the runtime menu, Quickstart, Start the optional dashboard in Windows PowerShell, Start the optional dashboard on Linux, macOS or Git Bash, Verify installation (+1 more)

### Community 34 - "PARTE VII — EXPERIMENTAÇÃO E BENCHMARKS"
Cohesion: 0.22
Nodes (9): 35. Controle de variáveis, 36. Métricas, 37. Aproveitar os evals atuais, 38. Critérios de promoção, Automação, Eficiência, Governança, PARTE VII — EXPERIMENTAÇÃO E BENCHMARKS (+1 more)

### Community 35 - "ref_node_fs"
Cohesion: 0.11
Nodes (12): adapters, BLOCKS, { GATE_KINDS, RECORD_KINDS }, known, listed, out, REPO, requireCjs (+4 more)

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

### Community 41 - "Requirement: Codex project choices reach project dispatches"
Cohesion: 0.29
Nodes (7): Requirement: Codex project choices reach project dispatches, Scenario: Project agent already belongs to someone else, Scenario: Project choice is cleared before reinstall, Scenario: Project core file is missing or diverges, Scenario: Project destination is linked, Scenario: Project overrides a core agent, Scenario: Show and doctor are read-only

### Community 42 - "Requirements"
Cohesion: 0.04
Nodes (44): install-guided-setup Specification, Purpose, Requirement: Current and recommended values share one format, Requirement: Declining the project limits writes to the user level, Requirement: Every interactive install question uses one menu pattern, Requirement: Install output names the level of every write, Requirement: Keep current and customize preserve today's choices, Requirement: The answer governs every listed security change (+36 more)

### Community 43 - "canonkit"
Cohesion: 0.13
Nodes (15): Add, inspect and remove packs, Add project specialists, canonkit, Documentation, How it decides: LOW vs HIGH, If no gate ever fires, License, Recommended security settings (+7 more)

### Community 44 - "34. Desenho experimental"
Cohesion: 0.29
Nodes (7): 34. Desenho experimental, Experimento E1 — Overhead do OpenBot, Experimento E2 — Delegação ao Bob, Experimento E3 — Conhecimento compartilhado, Experimento E4 — Revisão cruzada, Experimento E5 — Persistência de sessão, Experimento E6 — Fábrica híbrida

### Community 45 - "uninstall.test.js"
Cohesion: 0.17
Nodes (12): stubClaude(), stubCodex(), installedWithRuntimeReads(), manifest(), manifestFile(), markers, opencodeBin(), put() (+4 more)

### Community 46 - "Requirement: Actionable native remediation and honest entry-point scope"
Cohesion: 0.40
Nodes (5): Requirement: Actionable native remediation and honest entry-point scope, Scenario: Native approval mode is influenced by another source, Scenario: Session environment differs from installation, Scenario: User wants stronger containment, Scenario: Windows user wants to remain native

### Community 47 - "Requirements"
Cohesion: 0.10
Nodes (20): Purpose, Requirement: Absent strict keys and unconfigured projects are diagnosed, Requirement: Diagnostic severity preserves the existing exit contract, Requirement: Read-only multi-harness diagnosis, Requirement: Report effective conflicts without granting access, Requirement: Separate configuration from evidence, Requirements, Scenario: Broken automatic security configuration (+12 more)

### Community 48 - "Requirement: Capability-based environment selection"
Cohesion: 0.50
Nodes (4): Requirement: Capability-based environment selection, Scenario: Container and WSL evidence overlap, Scenario: Marker or dependency is insufficient, Scenario: Native Windows remains usable

### Community 49 - "Requirement: Runtime read coverage is diagnosed"
Cohesion: 0.50
Nodes (4): Requirement: Runtime read coverage is diagnosed, Scenario: Missing runtime read exception, Scenario: Over-broad read exception, Scenario: Runtime reads covered

### Community 50 - "Requirement: ACL stubbing is test-only and absent from shipped code"
Cohesion: 0.50
Nodes (4): Requirement: ACL stubbing is test-only and absent from shipped code, Scenario: Preload applied, Scenario: Preload stops matching, Scenario: Real install

### Community 51 - "install"
Cohesion: 0.13
Nodes (16): install(), ADR 0001 — `canonkit tool`: um namespace próprio, que só integra, Alternativas consideradas, Consequências aceitas, Contexto, Emenda 2026-11-12 (2) — o mesmo filtro em mais três resolvedores, Emenda 2026-11-12 — WSL: o resolvedor ignora binários do lado Windows, Publisher e pin — o que foi verificado (2026-10-19) (+8 more)

### Community 52 - "cli-install.test.js"
Cohesion: 0.19
Nodes (23): HOOK_FILES, FAKE_MOUNTS, wsl(), backups(), claudeDir(), codexCommand(), commandsIn(), CORE (+15 more)

### Community 53 - "configFor"
Cohesion: 0.27
Nodes (12): configFor(), isObj(), isWithin(), loadConfig(), locateConfig(), normalizePath(), onProject(), projectConfig() (+4 more)

### Community 54 - "graph-model.d.ts"
Cohesion: 0.15
Nodes (12): Dispatch, GraphNode, GraphNodeData, GraphView, Observation, PanelEntry, RecentActivity, RecentSession (+4 more)

### Community 57 - "Requirements"
Cohesion: 0.06
Nodes (30): agent-tool-access Specification, Purpose, Requirement: Absent access preserves current behavior, Requirement: Access is not a security boundary, Requirement: Claude Code translation, Requirement: Effective access is inspectable, Requirement: Harness field names reserved, Requirement: Other harnesses unaffected (+22 more)

### Community 58 - "Pipe — DevOps / Platform / Operations Agent"
Cohesion: 0.05
Nodes (15): Archie — Architecture / Technical Lead Agent, Bob — Engineering / Implementation Agent, Dana — Data / Analytics / Experimentation Agent, Echo — Audio / Sound Design Agent, Gard — Security Agent, Iris — Machine Learning / Computer Vision Agent, Maya — Game Design / Game Feel Agent, Nova — Visual / Art Direction Agent (+7 more)

### Community 60 - "Orchestrate"
Cohesion: 0.07
Nodes (27): Before dispatch and after return, Invocation evidence and learning from use, Laya advice in practical HIGH handoffs, Requests, Tools for matching inputs, Choose the destination, Incidental findings and the project backlog, Obtain authorization and write (+19 more)

### Community 61 - "Learning loop"
Cohesion: 0.22
Nodes (7): Learning proposal, Evaluate and decide, General contributions, Investigate, Learning loop, Privacy, Review and expiry

### Community 63 - "Requirements"
Cohesion: 0.11
Nodes (18): Purpose, Requirement: CLI spawns go through the shared harness, Requirement: Fast tier for the inner loop, Requirement: Full suite remains the publish gate, Requirement: No wall-clock test budget, Requirement: Real ACL coverage is retained on Windows, Requirement: Real end-to-end behavior is preserved, Requirements (+10 more)

### Community 64 - "execution-model.js"
Cohesion: 0.47
Nodes (4): EVENTS, executionSnapshot(), finite(), normalizeEvent()

### Community 67 - "Requirements"
Cohesion: 0.12
Nodes (16): engineering-delivery Specification, Purpose, Requirement: Evidence-qualified completion, Requirement: Honest offline evidence, Requirement: Hypothesis-driven debugging, Requirement: Selective regression-first testing, Requirement: Two aspects within existing review, Requirements (+8 more)

### Community 70 - "Requirements"
Cohesion: 0.09
Nodes (22): Purpose, Requirement: Composite controls preserve one interaction target, Requirement: Interface and gameplay states remain distinct, Requirement: LOW changes remain proportionate, Requirement: Nova provides UI-first visual direction, Requirement: Pixie owns UX and accessibility, Requirement: Shared decisions have distinct owners, Requirement: Skills do not create authority or mandatory dependencies (+14 more)

### Community 72 - "dashboard.test.js"
Cohesion: 0.10
Nodes (5): { contextContributors, retainedTotals, allowedRequest, localHost, server }, HOOK, { normalizeEvent, executionSnapshot }, { RECENT_ACTIVITY_WINDOW_MS }, SERVER

### Community 73 - "install-report.js"
Cohesion: 0.25
Nodes (11): HARNESS, harnessOfDir(), norm(), ORDER, plural(), renderInstallReport(), renderRemainingItems(), shortPath() (+3 more)

### Community 74 - "Swift"
Cohesion: 0.29
Nodes (6): Establish the project, Implementation and diagnosis, Security when relevant, Swift, Team boundary, Verify the changed boundary

### Community 77 - "doctor"
Cohesion: 0.10
Nodes (44): asksByHand(), asksNotInEffect(), codexCommand(), codexHooksDir(), decidesShell(), deniesShell(), doctor(), installOpencodeHooks() (+36 more)

### Community 78 - "Game art direction"
Cohesion: 0.33
Nodes (5): Authority and scope, Establish the direction and viewing context, Findings and evidence, Game art direction, Review the relevant surfaces

### Community 80 - "main.tsx"
Cohesion: 0.07
Nodes (54): addSelection(), arrangeGraph(), byRecency(), fmtDate(), graphFor(), human(), isUnlinkedSignal(), labelled() (+46 more)

### Community 81 - "Requirements"
Cohesion: 0.12
Nodes (16): game-art-direction Specification, Purpose, Requirement: Game-art knowledge is an optional project skill, Requirement: Game-art procedures load only for relevant surfaces, Requirement: Game-art procedures preserve domain boundaries, Requirement: Game-art review uses surface-specific visual criteria, Requirement: Knowledge availability does not fabricate a specialist, Requirements (+8 more)

### Community 82 - "validate.mjs"
Cohesion: 0.16
Nodes (31): accessProblem(), checkBashScript(), filesIn(), findBash(), findPython(), frontmatterField(), frontmatterLines(), gitResult() (+23 more)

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

### Community 89 - "ADR 0009 — Canais de instalação: npm (via `npx` ou global) agora; Homebrew, WinGet e script avulso adiados"
Cohesion: 0.25
Nodes (7): ADR 0009 — Canais de instalação: npm (via `npx` ou global) agora; Homebrew, WinGet e script avulso adiados, Alternativas avaliadas, Consequências aceitas, Contexto, Decisão, Fontes (consultadas em 2026-11-28), Revisitar quando

### Community 90 - "ref_node_path"
Cohesion: 0.07
Nodes (21): parseAgent(), unsafeWriteRoot(), unsafeWriteRootMessage(), agent(), src(), REPO, SCRIPT, repo (+13 more)

### Community 96 - "cli.js"
Cohesion: 0.04
Nodes (81): reservedKeyOf(), activeTools(), addressedNames(), AGENTS_DIR, applyBlockLf(), AUTHORITIES, CLAUDE_MD, claudeAgent() (+73 more)

### Community 97 - "ADR 0002 — Hooks Git do Graphify por opt-in"
Cohesion: 0.13
Nodes (10): ADR 0002 — Hooks Git do Graphify por opt-in, Compatibilidade e migração, Decisão, Evidência upstream, Validação e limites, ADR 0003 — `tool add` escreve um bloco no `.gitignore`, Alternativas consideradas, Consequências aceitas (+2 more)

### Community 100 - "copilot-setup-steps"
Cohesion: 0.11
Nodes (17): permissions, runs-on, steps, timeout-minutes, jobs, copilot-setup-steps, name, on (+9 more)

### Community 103 - "Requirement: User-invoked backlog-item session cycle"
Cohesion: 0.08
Nodes (25): context-continuity Specification, Purpose, Requirement: Compact resumable handoff, Requirement: Review brief with resolved diff scope, Requirement: Safe finalization, Requirement: Task-scoped delegation, Requirement: User-invoked backlog-item session cycle, Requirements (+17 more)

### Community 105 - "Requirements"
Cohesion: 0.11
Nodes (19): Requirement: Codex setup ties effort to the chosen model, Requirement: Discovery is explicit and contained, Requirement: Doctor reports drift without failing, Requirement: Inspect effective choices, Requirement: Need levels are the recommended path, Requirement: No shipped cross-vendor equivalence, Requirement: Project configuration stays inside the project, Requirement: Runtime discovery per harness (+11 more)

### Community 110 - "highRisk"
Cohesion: 0.38
Nodes (7): highRisk(), isAbsolutePath(), isNoise(), isPerfBudget(), isTestFile(), namesAuth(), projectAdds()

### Community 111 - "validate-python.py"
Cohesion: 0.13
Nodes (12): agent_text(), tier(), load_plan(), run_suite(), main(), validate_codex_toml(), validate_escalation(), validate_python_syntax() (+4 more)

### Community 113 - "Requirement: Every segment of a write target is checked"
Cohesion: 0.08
Nodes (23): project-tool-safety Specification, Purpose, Requirement: Every segment of a write target is checked, Requirement: Git in the project runs without repository-chosen code, Requirement: Project files are read only when they are regular files, Requirement: Tool diagnostics identify skipped Windows binaries and sanitize paths, Requirements, Scenario: A FIFO AGENTS.md does not hang project specialist changes (+15 more)

### Community 114 - "OpenSpec Agent"
Cohesion: 0.20
Nodes (9): Agent-Compatible CLI Commands (prefer `--json` for structured output), Available Commands, Best Practices, Creating New Changes, Interactive CLI Commands (use when prompted by the user), Key Directories, OpenSpec Agent, What is OpenSpec? (+1 more)

### Community 116 - "Requirement: Suggest an OpenSpec change when qualifying work starts"
Cohesion: 0.13
Nodes (14): product-discovery Specification, Purpose, Requirement: Existing requirements stay authoritative, Requirement: Proportional product clarification, Requirement: Suggest an OpenSpec change when qualifying work starts, Requirements, Scenario: Change already selected, Scenario: Clear small request (+6 more)

### Community 122 - "Rendered interface review"
Cohesion: 0.22
Nodes (8): Choose the relevant checks, Composite controls when the risk calls for it, Evidence, verdict and recheck, M1 — Inspect the intended visual language, M2 — Exercise applicable states and outcomes, M3 — Rendered content, access and failures, M4 — Motion, geometry and continuity, Rendered interface review

### Community 125 - "Requirements"
Cohesion: 0.07
Nodes (27): environment-security-policy Specification, Purpose, Requirement: Automatic installation of supported restrictions, Requirement: Native configuration is not shell authorization, Requirement: No implicit machine provisioning, Requirement: Recommended runtime reads stay narrow, Requirement: Sandbox auto-approval requires the full effective sandbox profile, Requirement: The approved strict network setting has trusted global scope (+19 more)

### Community 126 - "Requirement: Restrictive and reversible installation lifecycle"
Cohesion: 0.25
Nodes (8): Requirement: Restrictive and reversible installation lifecycle, Scenario: Broken settings in a mixed-target installation, Scenario: Dry run, Scenario: Empty settings file, Scenario: Ordinary global removal, Scenario: Project-only reversal, Scenario: Reinstallation or environment change, Scenario: User edits settings after installation

### Community 128 - "config.yaml"
Cohesion: 0.50
Nodes (3): githubCopilot, cloudAgent, schema

### Community 129 - "canonkit-codex.js"
Cohesion: 0.18
Nodes (16): CODEX_GATE_MODES, codexEnv(), codexOutput(), core(), fs, isObj(), main(), normalizeCodex() (+8 more)

### Community 134 - "context"
Cohesion: 0.10
Nodes (25): context(), Check for context, Ending Discovery, Guardrails, OpenSpec Awareness, Planning a Change, The Stance, What You Don't Have To Do (+17 more)

### Community 136 - "Interface design"
Cohesion: 0.25
Nodes (7): Evidence and handoff, Interface design, M1 — Direction and concrete finish, M2 — States and promised outcomes, M3 — Design for actual content and operation, M4 — Purposeful and stable motion, Scope and authority

### Community 140 - "ADR 0008 — `tool add openspec --harness`: o usuário escolhe para quais harnesses o openspec é configurado"
Cohesion: 0.33
Nodes (6): ADR 0008 — `tool add openspec --harness`: o usuário escolhe para quais harnesses o openspec é configurado, Alternativas consideradas, Consequências aceitas, Contexto, Decisão, Revisitar quando

### Community 142 - "cli-tools.test.js"
Cohesion: 0.09
Nodes (23): home, accessOf(), assertPrivate(), fixture(), POWERSHELL, SYSTEM, win32Only, dangling() (+15 more)

### Community 143 - "Requirement: Repository data boundary and limited exceptions"
Cohesion: 0.40
Nodes (5): Requirement: Repository data boundary and limited exceptions, Scenario: Another project is opened later, Scenario: File-tool controls are version-dependent, Scenario: Shell reads need separate restrictions, Scenario: Windows drives and links

### Community 150 - "Requirement: Native approval modes remain authoritative"
Cohesion: 0.22
Nodes (9): Requirement: Native approval modes remain authoritative, Scenario: Additional access is attempted, Scenario: Existing false next to the strict profile, Scenario: Explicit value already present, Scenario: Optional decision hook is absent, Scenario: Publishing still needs confirmation, Scenario: Strict profile installed on a new project, Scenario: Strict profile is not written (+1 more)

### Community 151 - "Requirement: Strict sandbox configuration preserves explicit requirements"
Cohesion: 0.33
Nodes (6): Requirement: Strict sandbox configuration preserves explicit requirements, Scenario: Diagnostics for automatic approval, Scenario: Existing strict policy on native Windows, Scenario: Marker or dependency is insufficient, Scenario: Missing dependency or unknown effective override, Scenario: Sandbox-capable platform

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
Cohesion: 0.39
Nodes (7): clip(), label(), mark(), renderDoctorReport(), wrap(), rows, scoped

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
Cohesion: 0.13
Nodes (15): Adendo: Codex (2026-11-10), Adendo: recomendações por harness (2026-11-13), ADR 0006 — Modelo e effort escolhidos pela pessoa, a partir do que o harness informa, Alternativas consideradas, Consequências aceitas, Contexto, Decisão, Quando reavaliar (+7 more)

### Community 190 - "Security policy"
Cohesion: 0.29
Nodes (6): In scope, Out of scope, Reporting a vulnerability, Security policy, Supported versions, Verifying a release

### Community 193 - "InstallManifest"
Cohesion: 0.12
Nodes (24): absent(), atomic(), digest(), exclusivePrivate(), InstallManifest, read(), regularPath(), removeManagedBlock() (+16 more)

### Community 195 - "Requirement: Read model classifies recent session activity"
Cohesion: 0.10
Nodes (20): execution-observability Specification, Purpose, Requirement: Dispatch aggregation respects observed identity and time, Requirement: Gate observations separate kind from decision, Requirement: Read model classifies recent session activity, Requirement: Runtime observations preserve evidence boundaries, Requirements, Scenario: Agent type is not observed (+12 more)

### Community 196 - "scripts"
Cohesion: 0.13
Nodes (15): scripts, dashboard:build, dashboard:typecheck, eval, eval:quality, pack:dry, prepack, prepublishOnly (+7 more)

### Community 197 - "main"
Cohesion: 0.22
Nodes (9): allow(), claudeEnv(), claudeOutput(), evaluate(), main(), normalizeClaude(), run(), writeLog() (+1 more)

### Community 200 - "canonkit-opencode.js"
Cohesion: 0.23
Nodes (11): core, inputOf(), isObj(), normalizeOpencode(), onExecuteBefore(), onShellCreate(), OPENCODE_GATE_MODES, opencodeDecision() (+3 more)

### Community 207 - "security.js"
Cohesion: 0.09
Nodes (62): actionRowText(), applyClaudeUserPlan(), applySecurityAnswer(), optionalBytes(), planInstall(), prepareSecurity(), readProjectLocalSandbox(), resolveInstallProjectTarget() (+54 more)

### Community 209 - "Kotlin"
Cohesion: 0.29
Nodes (6): Establish the project, Framework boundaries when present, Implementation and diagnosis, Kotlin, Team boundary, Verify the changed boundary

### Community 210 - "allowRead"
Cohesion: 0.10
Nodes (26): Requirement: Detected runtime read exceptions in user settings, Requirement: Telemetry read exception is opt-in and confirmed, Requirement: Telemetry read exception stays narrow, Scenario: Already covered, Scenario: Ambiguous user settings, Scenario: Enter or closed input keeps it closed, Scenario: Everything already covered, Scenario: Look-alike paths (+18 more)

### Community 212 - "Requirement: Weaker repository values require confirmation"
Cohesion: 0.29
Nodes (7): Requirement: Weaker repository values require confirmation, Scenario: Closed input or interrupt, Scenario: Enter accepts the recommended answer, Scenario: Nothing weaker, Scenario: Weaker value in local settings, Scenario: Weaker values in the repository settings, Scenario: Weaker values without a terminal

### Community 216 - "compilerOptions"
Cohesion: 0.17
Nodes (11): compilerOptions, jsx, lib, module, moduleResolution, noEmit, skipLibCheck, strict (+3 more)

### Community 220 - "devDependencies"
Cohesion: 0.20
Nodes (10): devDependencies, react, react-dom, @types/prompts, @types/react, @types/react-dom, typescript, vite (+2 more)

### Community 226 - "Java"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, Java, Team boundary, Verify the changed boundary

### Community 227 - "Requirement: Security changes follow the install's recommended-setup answer"
Cohesion: 0.40
Nodes (5): Requirement: Security changes follow the install's recommended-setup answer, Scenario: Customize keeps the explicit review, Scenario: Keep current leaves absent strict keys unset, Scenario: Recommended accepted in a terminal, Scenario: --recommended without a terminal

### Community 230 - "Requirement: Codex discovery reports models and their own efforts"
Cohesion: 0.50
Nodes (4): Requirement: Codex discovery reports models and their own efforts, Scenario: Catalog is available without login, Scenario: Codex reports a catalog, Scenario: Debug output changes or refresh fails

### Community 232 - "Requirement: User and project configuration with override"
Cohesion: 0.50
Nodes (4): Requirement: User and project configuration with override, Scenario: Nothing configured, Scenario: Project overrides a level, Scenario: Project raises only effort

### Community 236 - "Backlog cycle"
Cohesion: 0.17
Nodes (11): 1. Pick and confirm, 2. Classify and size the ceremony, 3. Stop for approval, 4. Implement, 5. Verify before review, 6. Review, 7. Close out, 8. Commit decision (+3 more)

### Community 240 - "Python"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, Python, Team boundary, Verify the changed boundary

### Community 242 - "migrateClaudeHooks"
Cohesion: 0.57
Nodes (4): isCanonicalClaudeHook(), mentionsKit(), migrateClaudeHooks(), object()

### Community 247 - "React"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, React, Team boundary, Verify the changed boundary

### Community 248 - "Requirement: Discovery degrades to unknown, never to failure"
Cohesion: 0.67
Nodes (3): Requirement: Discovery degrades to unknown, never to failure, Scenario: Claude CLI output changed, Scenario: Harness not yet supported

### Community 253 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 255 - "Rust"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, Rust, Team boundary, Verify the changed boundary

### Community 258 - "Frontend third-party notices"
Cohesion: 0.40
Nodes (4): BSD 3-Clause License, Frontend third-party notices, ISC License, MIT License

### Community 265 - "Requirement: Telemetry read stays outside the recommended set"
Cohesion: 0.50
Nodes (4): Requirement: Telemetry read stays outside the recommended set, Scenario: Entry removed by hand, Scenario: No terminal, --yes or dry run, Scenario: Recommended setup accepted

### Community 266 - "TypeScript"
Cohesion: 0.33
Nodes (5): Establish the project, Implementation and diagnosis, Team boundary, TypeScript, Verify the changed boundary

### Community 280 - "globList"
Cohesion: 0.50
Nodes (5): globList(), globMatcher(), isCatchAll(), matchSegment(), matchSegments()

### Community 281 - "Requirement: Person chooses from the discovered list"
Cohesion: 0.33
Nodes (6): Requirement: Person chooses from the discovered list, Scenario: Assign a level for Claude Code, Scenario: Choices are menus of what was discovered, Scenario: Nothing is written before confirmation, Scenario: Offered during the interactive install, Scenario: Setup shows current and recommended

### Community 282 - "Requirement: Network authorization remains outside repository control"
Cohesion: 0.40
Nodes (5): Requirement: Network authorization remains outside repository control, Scenario: A dependency registry is suggested, Scenario: Harness merges a repository expansion, Scenario: Strict sandbox network configuration, Scenario: Unsandboxed or separate network tool

### Community 283 - "Requirement: Reinstallation migrates attributable legacy Claude hooks"
Cohesion: 0.40
Nodes (5): Requirement: Reinstallation migrates attributable legacy Claude hooks, Scenario: Existing user upgrades to native defaults, Scenario: Explicit optional hooks and subsequent removal, Scenario: Mixed or ambiguous integrations, Scenario: Project declined

### Community 284 - "opencode-plugin.mjs"
Cohesion: 0.83
Nodes (3): require, setup(), warn()

### Community 286 - "Requirement: Unreadable choice files degrade to the agent file"
Cohesion: 0.50
Nodes (4): Requirement: Unreadable choice files degrade to the agent file, Scenario: Linked project file, Scenario: Newer file version, Scenario: Sandbox hides the user file

### Community 290 - "Requirement: Codex recommended models follow the tier naming rule"
Cohesion: 0.40
Nodes (5): Requirement: Codex recommended models follow the tier naming rule, Scenario: Effort not reported, Scenario: Missing tier, Scenario: Mixed versions, Scenario: Numeric comparison

### Community 293 - "Context tune"
Cohesion: 0.29
Nodes (6): 1. Measure the baseline, 2. Separate signal from noise, 3. Silence it where the setting stays saved, in this order, 4. What not to do, 5. Measure again and report, Context tune

### Community 294 - "Requirement: Codex dispatches do not depend on the CLI"
Cohesion: 0.67
Nodes (3): Requirement: Codex dispatches do not depend on the CLI, Scenario: Codex dispatch without the CLI, Scenario: Codex up a level

### Community 297 - "Requirement: Recommended per-harness model setup"
Cohesion: 0.50
Nodes (4): Requirement: Recommended per-harness model setup, Scenario: Existing choices, Scenario: Recommended Claude levels, Scenario: Recommended value not discovered

### Community 300 - "Requirement: Claude Code dispatches carry the effective choice"
Cohesion: 0.29
Nodes (7): Requirement: Claude Code dispatches carry the effective choice, Scenario: Choice changed after the last install, Scenario: CLI unavailable inside the sandbox, Scenario: Dispatch in a project with a deep override, Scenario: Going up a level, Scenario: Model value is not an alias, Scenario: Nothing configured

### Community 302 - "Requirement: Vendor-neutral agent need level"
Cohesion: 0.67
Nodes (3): Requirement: Vendor-neutral agent need level, Scenario: Agent declares a need level, Scenario: Agent still names a vendor model

## Knowledge Gaps
- **1024 isolated node(s):** `READ_TOOLS`, `MARKERS`, `PACKAGE_ROOT`, `AGENTS_DIR`, `REFERENCE_DIR` (+1019 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1206 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Work-memory lessons

**Known dead ends** — questions that led nowhere; don't re-derive.
- "quais desses ajustes ainda fazem sentido?" -> `scanTranscript()`, `transcriptUsage()`
- "agora falta o passo 9 do handoff!" -> `Hooks`, `HOOK`

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `doctor()` connect `doctor` to `cli.js`, `renderDoctorReport`, `addSpecialists`, `Quickstart`, `context`, `installDistribution`, `Requirement: Codex project choices reach project dispatches`, `Requirements`, `main`, `canonkit`, `security.js`, `Requirements`, `Requirement: Runtime read coverage is diagnosed`, `allowRead`, `install`, `cli-install.test.js`, `ADR 0006 — Modelo e effort escolhidos pela pessoa, a partir do que o harness informa`, `models-command.js`?**
  _High betweenness centrality (0.150) - this node is a cross-community bridge._
- **Are the 39 inferred relationships involving `doctor()` (e.g. with `mentionsHook()` and `ruleText()`) actually correct?**
  _`doctor()` has 39 INFERRED edges - model-reasoned connections that need verification._
- **What connects `READ_TOOLS`, `MARKERS`, `PACKAGE_ROOT` to the rest of the system?**
  _1024 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `model-discovery.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07879428873611846 - nodes in this community are weakly interconnected._
- **Why does `Quickstart` connect `Quickstart` to `canonkit`, `main`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `securityDiagnosis()` (e.g. with `.load()` and `.target()`) actually correct?**
  _`securityDiagnosis()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._