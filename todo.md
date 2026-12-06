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
- [ ] **Module map for `bin/` and `hooks/`.** `docs/maintaining.md` describes only
  `stack-packs.js` and `install-manifest.js`. Add one short table: module, what
  it owns, where its tests are. Write it after the `bin/cli.js` split.
- [x] **Agents: prefer an automatic check to prose** (done 2026-12-06). Archie already proposes
  fitness functions, but Bob and Quinn have no equivalent. When a code rule keeps
  being broken and the project's linter, type checker or tests can express it,
  propose the check there. No new tool just for this, nothing at LOW.
- [x] **Agents: low cognitive complexity** (done 2026-12-06). Bob separates blocks that obscure the
  caller, but nothing covers deep nesting, tangled conditions or a function that
  mixes several levels of detail. Add it to Bob's existing "Separate a block"
  rule, not as a new one; no numeric limit and no retrofit of untouched code.
- [x] **Agents: easy to find, context near the code** (done 2026-12-06). Nothing tells Bob to put
  new code where the repository's structure would lead someone to look, to name
  files after the domain concept, or to record a non-obvious constraint (the why)
  next to the code. Add one sentence; when the explanation already lives in an
  ADR or doc, link it instead of copying it. Must not depend on Graphify.

  The three agent items change `agents/`: Virgo implements them together, within
  the 3,500-word always-loaded ceiling (agent bodies do not count toward it).

Earlier items:

- [x] **`tool add` leftover from the issue #36 review** (Gard, 2026-11-14;
  done 2026-11-29 on `chore/p3-backlog`, Bob implemented, Gard approved after
  the last edit). Decision: `AGENTS.md` and `.gitignore` stay written through
  symlinks (canonkit's own writes, not touches). `unsafeWriteRoot` now walks
  single-segment touch files and refuses a symlink (no registry entry has one
  yet); with `--with-git-hooks`, `gitHooksPreflight` refuses a `.gitattributes`
  that is a symlink or not a regular file (graphify's merge driver writes it).
- [x] **Issue #36: write roots without harness** (done 2026-11-29 on
  `chore/p3-backlog`): `tool add` checks graphify's `graphify-out/` before
  running the tool; symlink and non-directory targets are refused.
- [x] **Issue #36: FIFO reads in install and `tool list`** (done 2026-11-29):
  specialist block rebuild and install catalog use the regular-file guard for
  `AGENTS.md`; bounded CLI tests cover specialist add and tool list.
- [x] **Issue #36: preflight inspection and `.gitattributes` coverage** (done
  2026-11-29): `lstat` errors at write roots and `.gitattributes` give clean
  refusals; tests cover errors, a directory and a dangling link.
- [x] **Issue #36: WSL Git diagnosis and test seam** (done 2026-11-29): a
  Windows-only `git` is named, and `sandboxGit` accepts injected Windows roots
  for a regression test.
- [x] **Issue #36: dangling `AGENTS.md` link** (done 2026-11-29): a dangling
  link is refused and preserved; valid links to regular files remain supported.
- [x] **Issue #36: path display and environment testability** (done
  2026-11-29): reported paths replace bidi controls and Unicode line
  separators; `collectEnvironment` accepts an injected Windows-only detector.
- [x] **Issue #36: touch names with spaces or non-ASCII** (decision
  2026-11-29): no current registry entry needs these names. Keep the present
  parser and widen it when a declared touch path first requires it; rationale
  is in `openspec/changes/archive/2026-11-29-issue-36-leftovers/design.md`.
  The GitHub issue can be closed after this branch's changes are integrated.
- [x] **Always-loaded context over its 3,000-word ceiling** (decision
  2026-11-29): retain current content and raise the operational ceiling to 3,500
  words. The current Claude profile with hooks is 3,289 words: agents block
  2,208, rendered Claude routing block 725, ten core-agent descriptions 231 and
  four skill descriptions 125. Claude without hooks is 2,951; Codex 2,909;
  OpenCode 2,934. The new ceiling leaves 211 words (6.4%) for additions. The
  rubric's score curve remains unchanged. The profile guard now checks Claude
  both with and without hooks plus Codex and OpenCode. The earlier estimate
  combined the unrendered 731-word Claude source block, all 15 agent descriptions
  (including specialists), and only two model-invocable skill descriptions; its
  listed parts total 3,352, not the stated 3,331. This overlaps "Trim subagent
  startup context";
  that separate dispatch measurement remains open.
- Original notes, shell-for-files item (edits and reads):
  `reference/agents-block.md` ("Dedicated tools, not the shell", "Temporary work
  outside the repository") and the Claude Code block ("File work uses Read, Edit
  and Write") forbid shell edits and prefer the read/search tools over shell
  reads. Occurrences, all 2026-11-17:
  - futlens: Claude edited its scratchpad script with
    `sed -i ... && bash ssr-check.sh`, which triggered a permission prompt;
  - canonkit, session that archived `telemetry-sandbox-read`: the Bob subagent
    tried `sed -i` on a test file and the sandbox denied it;
  - same session: the lead ran `node -e` only to read and compare specs where
    Read sufficed; the user rejected it.
  Likely cause: Claude Code's auto-mode system prompt explicitly invites `cat`,
  `sed -n`, `grep`, heredocs and short scripts for reads and small edits, and
  the block never says it overrides that guidance, or that the scratchpad and
  subagents count. Confidence: high (three occurrences in two projects, lead and
  subagent, edit and read). Next step: run `learning-loop` on the transcripts;
  if confirmed, add one sentence to the Claude Code block: the rule holds in
  auto mode, in the scratchpad and for subagents, for reads as well as edits,
  despite harness guidance. Do not widen the hook to ask on every `sed -i`: it
  would add prompts, not remove them.
- [ ] **Doctor flags Bash allow rules made redundant by the sandbox**:
  `assessClaude` in `bin/security.js` (the `saved-approvals` check) only counts
  `permissions.allow` rules. With the strict sandbox and
  `autoAllowBashIfSandboxed: true`, saved `Bash(...)` approvals add nothing and
  keep pre-approving commands if the sandbox is ever turned off. Doctor could
  point them out, without deleting anything (the spec forbids touching personal
  permissions). Confidence: medium (optional idea from the exploration). Next
  step: decide whether it is wanted; if so, open an OpenSpec change for
  `security-diagnostics`.
- [ ] **Type checking for the CLI** (JSDoc + `checkJs`, no build step). The CLI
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
- [ ] **Telemetry read: LOW notes from the 6.2 review** (Gard and Quinn,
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

- [ ] **Trim subagent startup context, step 1: measure** (discussed
  2026-11-17). `access` cut the tool-schema share; what is left is the agent
  body (6–11 KB per file in `agents/`) and the inherited instructions,
  including the managed block (`reference/agents-block.md`, ~13.8 KB) and
  CLAUDE.md. `events.jsonl` has no dispatch token counts yet. Measure one
  `read` and one `full` dispatch, split into agent body, inherited block and
  tools, before acting on either item below. Rejected: per-dispatch tool lists
  (the `Agent` tool takes no tools parameter) and moving whole agent bodies
  into skills (each skill load is a tool call that resends the context).
  - [ ] **Rare sections into on-demand references.** Move long procedures used
    by few dispatches (e.g. Perry's measurement detail, Pipe's checklists) into
    files the agent reads only when the task needs them, as `orchestrate` does.
    The core role, risk scale and report format stay in the agent file.
  - [ ] **Orchestrator-only rules out of what subagents inherit.** Much of the
    managed block only serves the lead (dispatch rules, branches, new session,
    images). Check whether Claude Code lets a subagent skip the inherited
    instructions, or move those rules into the `orchestrate` skill so the cut
    applies to every dispatch. Changes a managed block: Virgo implements, and
    Spencer checks for doc drift.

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

- [ ] **Compare the next reviewer-instruction change against the review-speed
  baseline** ([handoff](docs/plans/review-speed-handoff.md), "Linha de base
  pós-3.2.1"). The 3.2.1 before/after is impossible: telemetry starts after
  that release, so the effect of proposals 1 and 2 stays UNMEASURED. Pick this
  up only when a change to how Quinn, Gard, Archie or Perry review ships.

- [ ] **Real-model evaluations** (spend credit; need authorization):
  - full quality corpus baseline and learning loop / stack pack effectiveness
    ([handoff](docs/plans/canonkit-improvements-handoff.md));
  - `eval:quality --runs 3` for the ECC-changed agents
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
