# TODO

## Priorities

Updated 2026-11-14 from the handoffs in `docs/plans/` and the findings
collected along the way. P0 = do now, P4 = when there is room. Items backed by
a handoff keep their details there; items without one carry them inline.

### P2 — consistency and pending decisions

From the code-quality principles review (2026-12-06), the weak points:

- [ ] **Split `bin/cli.js` by reason to change.** It has 5,070 lines and about
  135 top-level functions (~4.4k lines in mid-November). Install, doctor, tools,
  specialists and security review change for unrelated reasons in one file.
  Extract one area at a time, behavior unchanged, starting with `doctor`
  (with `securityDiagnosis`) and then the `tool` commands. First make the tests
  in `test/e2e/` that match exact source strings in `bin/cli.js` independent of
  its text, and do "Adopt Prettier project-wide" (P3) before moving code.
  MEDIUM: Archie for the module boundaries, Bob implements.
- [ ] **Break up the longest functions in `bin/cli.js`**: `main` (~370 lines),
  `doctor` (~310) and `toolAdd` (~210). Separate argument parsing, decisions and
  output into named steps as each area is extracted, not as a separate pass.

### P3 — improvements without urgency

From the same review, the medium points. "Type checking for the CLI" and "Adopt
Prettier project-wide", below, belong to this group too.

- [ ] **Lint for the repository.** There is no linter. Add a small ESLint config
  as a devDependency: unused code, undeclared names, import cycles and a
  complexity limit for new code, without forcing a rewrite of existing code. Run
  it in `validate`/CI. Do it after Prettier. MEDIUM: Pipe for CI, Gard for the
  new packages.
- [x] **Module map for `bin/` and `hooks/`.** `docs/maintaining.md` describes only
  `stack-packs.js` and `install-manifest.js`. Add one short table: module, what
  it owns, where its tests are. Write it after the `bin/cli.js` split.

Earlier items:

- [x] **Doctor flags Bash allow rules made redundant by the sandbox**:
  `assessClaude` in `bin/security.js` (the `saved-approvals` check) only counts
  `permissions.allow` rules. With the strict sandbox and
  `autoAllowBashIfSandboxed: true`, saved `Bash(...)` approvals add nothing and
  keep pre-approving commands if the sandbox is ever turned off. Doctor could
  point them out, without deleting anything (the spec forbids touching personal
  permissions). Confidence: medium (optional idea from the exploration). Next
  step: decide whether it is wanted; if so, open an OpenSpec change for
  `security-diagnostics`.
- [x] **Type checking for the CLI** (JSDoc + `checkJs`, no build step). The CLI
  (~8.1k lines in `bin/`, `bin/cli.js` alone ~4.4k) has no static type
  checking: no `tsconfig`/`jsconfig`, and almost no JSDoc. A full `.ts`
  migration is not recommended for now: Node does not strip types inside
  `node_modules`, so a published `.ts` package would need a build step and
  `dist/`, and `hooks/` must stay plain JS. Confidence: medium (raised
  2026-11-13). Next steps:
  1. Add `jsconfig.json`/`tsconfig.json` with `checkJs`, `noEmit` and `strict`
     adopted gradually, plus `typescript` as a devDependency (`@types/prompts`
     is already there).
  2. Add `// @ts-check` file by file, starting with the smaller, contract-like
     modules: `model-config`, `install-manifest`, `security`,
     `recommended-models`. Type the core structures with `@typedef` (manifest,
     model config, security settings).
  3. Add an `npm run typecheck` script (`tsc -p . --noEmit`) and include it in
     `validate`/CI.
- [ ] **Adopt Prettier project-wide** (decided 2026-11-17). Today the repo has
  no formatter config, so an editor's format-on-save rewrites a whole file: on
  2026-11-16 one Ctrl+S turned a 51-line change to `bin/cli.js` into a
  5,200-line diff (`be964ea`, undone in `4c23dd7`). To do: add a
  `.prettierrc` matching the current style (double quotes, wide lines) and a
  `.prettierignore` (`graphify-out/`, `dashboard/dist/`, generated files);
  `prettier` as a devDependency only (the published CLI stays dependency-light);
  `npm run format` / `format:check`, with the check in `validate`/CI. Reformat
  in one dedicated commit and list it in `.git-blame-ignore-revs`. Watch: the
  post-preflight tests in `test/e2e/` count exact source strings in
  `bin/cli.js`, so reformatting breaks them; make them format-independent
  first. Confidence: high (cause confirmed by the user). MEDIUM (shared tooling
  and CI): Pipe for CI.
- [x] **Telemetry read: LOW notes from the 6.2 review** (Gard and Quinn,
  2026-11-17; OpenSpec `telemetry-sandbox-read`, approved without blockers).
  Any code change here touches sandbox permissions: Bob implements, Gard
  reviews.
  - **Doctor silent cases only unit-tested** (Quinn): ambiguous `allowRead`,
    unknown or below-floor version and a symlinked folder are proven only by
    `compileTelemetryRead` tests; the doctor wiring (`bin/cli.js` ~L2758-2765)
    is not. Add one e2e case (Claude 2.1.301, sandbox on, expect no row).
  - **"Already covered" does not check bytes** (Quinn): the e2e test asserts the
    entry is kept, not that `settings.json` is byte-identical.
  - **Test-only export** (Quinn): `applySecurityAnswer` is exported only for a
    test; mark it with a comment.
  - **Loose regex** (Quinn): the first telemetry e2e test's output regex has a
    broad `|` alternative. Harmless; tighten it.
  - **Symlink check before the prompts** (Gard): `telemetryReadSymlink` runs at
    plan time (`bin/cli.js` ~L637), not at write time. Needs same-user write
    access to `~/.claude`. Option: re-check right before applying. Same class
    (Gard, 2026-11-28, confidence medium): only `~/.claude` and the telemetry
    folder are checked, not whether the home folder or a parent is a link.
  - **Fail-closed test covers ENOTDIR only** (Gard, P3, confidence low):
    `telemetryReadSymlink` has no test for EACCES or an error without `code`
    (hard to produce as root or on Windows).
  - **Exposure sentence omits usage metadata** (Gard): the folder also holds
    tool names, token and size counts, models and timestamps. Optional
    rewording of `TELEMETRY_EXPOSURE` (and the docs that quote it verbatim).
  - **Offered when the sandbox is off** (Gard): install offers the read even
    when no scope sets `sandbox.enabled`, where it has no effect. Confusing, not
    harmful. Confidence: medium.
  - **Not done** (2026-12-11): the last bullet, because the question comes before
    the answers that decide whether the sandbox ends up on, install does not read
    every scope, and the accepted spec requires the offer; and the home/parent
    link check, because a linked home is a normal setup and `~/...` still reaches
    the folder the hooks write.
- [ ] **Graphify/OpenSpec pins and hooks**: waits for your decision and the
  ADR 0001 stability window ([handoff](docs/plans/tool-pins-update-handoff.md)).
- [ ] **Deferred ECC decisions**: generic gate for destructive commands or
  migrations, as its own change with Gard and Pipe
  ([handoff](docs/plans/ecc-skills-knowledge-groups-handoff.md), item 2).

- [ ] **Allow rules for the OpenSpec skills** (decided 2026-11-16, target the
  next release, not 3.2.1). When `canonkit tool add openspec` sets up Claude,
  write `Skill(<name>)` allow rules with exact names for the five skills
  (`openspec-propose`, `-apply-change`, `-archive-change`, `-explore`,
  `-sync-specs`) in the project's `.claude/settings.json`. Such a rule skips
  only the prompt to invoke the skill; its edits and commands still ask. This
  changes the install contract: it is the first `allow` rule canonkit writes
  (README.md:67 says it adds none). To do: confirm the native `Skill(...)`
  rule syntax (is `Skill(name:*)` valid?); record ownership in the install
  receipt so `uninstall` removes the rules and `doctor` does not count them as
  `saved-approvals` (bin/security.js:617); update the README and
  `docs/install.md`. MEDIUM: implementation by Bob, review by Gard.
  - Implemented and reverted on 2026-12-11 by user decision: all five skills declare `allowed-tools: Bash(openspec:*)`, so the rules would let openspec commands run unprompted.

- [x] **Trim subagent startup context** (discussed
  2026-11-17). `access` cut the tool-schema share; before this change, the agent
  body was 6–11 KB per file in `agents/`, and inherited instructions included
  the managed block (`reference/agents-block.md`, ~13.8 KB) and CLAUDE.md.
  Both cuts below are clear gains: no measurement needed first.
  Rejected: per-dispatch tool lists
  (the `Agent` tool takes no tools parameter) and moving whole agent bodies
  into skills (each skill load is a tool call that resends the context).
  - [x] **Rare sections into on-demand references.** Move long procedures used
    by few dispatches (e.g. Perry's measurement detail, Pipe's checklists) into
    files the agent reads only when the task needs them, as `orchestrate` does.
    The core role, risk scale and report format stay in the agent file.
  - [x] **Orchestrator-only rules out of what subagents inherit.** Moved
    dispatch details, branch handling and new-session guidance into the
    `orchestrate` skill. Kept short triggers in the managed block, plus image
    guidance and other rules that can apply to subagents. Virgo implemented;
    Spencer checked documentation drift.
  - Completed 2026-12-11: Bob, Perry and Pipe read rare procedures on demand;
    dispatch details, branch handling and new-session guidance live in
    `orchestrate`. The inherited block retains short dispatch and branch
    triggers plus rules that can apply to subagents (commit authorship, file
    tools, temporary work and images). Source text is smaller at startup;
    behavioral and token savings were not measured.
    Release-note draft for the next release (version pending): installed core
    agents now load rare procedures on demand, and the shared startup block
    delegates lead-only procedures to `orchestrate`. Reinstall to update copies.

### P4 — evaluations, user actions and cosmetics

- [ ] **Re-check the "observed, not in the docs" notes in `docs/install.md`
  "Giving a session another folder or repository"** (lead, 2026-11-29; written
  against Claude Code 2.1.332 docs). Open: why a project-scope
  `sandbox.filesystem.allowRead` is ignored (the docs say scopes merge);
  whether file tools honor a committed-project `additionalDirectories` under
  `blockReadsOutsideWorkingDirectories` (observed yes, docs say no); placeholders
  in additional directories; `/add-dir` in the VS Code extension; whether a
  user-level `sandbox.filesystem.denyWrite` overrides the write access
  `additionalDirectories` gives (would make a full read-only row possible);
  the "this project only" row (untracked `settings.local.json`), documented but
  not tested.
  Confidence: medium. Pick up on a Claude Code upgrade or a user report.

- **Optional, only if the user asks: compare the next reviewer-instruction change
  against the review-speed baseline** ([handoff](docs/plans/review-speed-handoff.md), "Linha de base
  pós-3.2.1"). The 3.2.1 before/after is impossible: telemetry starts after
  that release, so the effect of proposals 1 and 2 stays UNMEASURED. Pick this
  up only when a change to how Quinn, Gard, Archie or Perry review ships.

- **Real-model evaluations: optional, not pending work** (decided 2026-12-06).
  Run only when the user asks, once, on the affected cases. Nothing waits for them:
  - full quality corpus baseline and learning loop / stack pack effectiveness
    ([handoff](docs/plans/canonkit-improvements-handoff.md));
  - `eval:quality` for the ECC-changed agents
    ([handoff](docs/plans/ecc-skills-knowledge-groups-handoff.md));
  - Laya version check and eval rerun
    ([handoff](docs/plans/laya-eval-rerun-handoff.md)).
- [ ] **User actions**: `node bin/cli.js install` to update `~/.claude`; review
  the pending `permissions.allow` lines
  ([handoff](docs/plans/ecc-skills-knowledge-groups-handoff.md), item 1).
- [ ] **Rubric E1/E3/E4**: only with a new versioned rubric revision.
- [ ] **Batch the Windows ACL spawns** (open GitHub issue). `restrictWindows`
  in `bin/install-manifest.js` spawns one `powershell.exe` per private
  directory, plus `whoami.exe` and one `icacls.exe` per private file. With
  them stubbed, a fresh `install --claude` went from ~1.1 s to ~0.85 s (test
  runs, not real use). Suggestion: one PowerShell call per process with the
  same DACL; `test/e2e/acl-windows.test.js` already reads the result back.
  Touches a security control: Gard reviews. Confidence: cost confirmed,
  batching not investigated.
- [ ] **Doctor reads the install receipt twice**: `securityDiagnosis` in
  `bin/cli.js` builds a separate dry-run `InstallManifest` only to read the
  receipt's owned `allowRead` items, which duplicates the later `checkTracked`
  receipt load. Confidence: low (cosmetic). Next step: read the receipt once
  and pass it to both.
- [ ] **Doctor flattens nested `allowRead`**: `bin/cli.js` (~L2751) uses
  `rawReads.flat()`, so a nested `[["~/.claude/canonkit-activity"]]` would
  count as coverage. Unreachable today: `parseSecuritySettings`
  (`bin/security.js` ~L190) rejects non-string items. Confidence: low. Next
  step: harden only if the parser is relaxed.
- [ ] **Known limitations accepted in 3.1.1** (Gard, cosmetic):
  - **NVM_DIR drift:** if `NVM_DIR` differs between install and doctor (or is a
    symlink), the kit-appended nvm item is no longer recognized as kit-owned,
    and the `filesystem-exceptions` WARN comes back as noise. It fails safe.
  - **Ctrl-C newline:** after a Ctrl-C during the security review, the terminal
    gets no trailing newline.
