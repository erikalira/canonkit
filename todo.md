# TODO

## Priorities

Updated 2026-11-14 from the handoffs in `docs/plans/` and the findings
collected along the way. P0 = do now, P4 = when there is room. Items backed by
a handoff keep their details there; items without one carry them inline.

### P0

### P1

- [ ] **Catch macOS temp-folder failures before the push** (2026-12-31; after
  PR #64 is merged, on a new branch from `main`). On macOS the temp folder is
  behind a symlink (`/var` -> `/private/var`), so a test that compares or passes
  an unresolved `mkdtemp` path passes on Linux and fails only in CI. Fixed in
  `1884d50`, came back with PR #63, fixed again in `37aea2f`.
  - Make `npm test` run with a temp folder behind a symlink on Linux and macOS,
    so the failure shows locally. Windows keeps its normal temp folder. Reverting
    `37aea2f` locally must make the suite fail (3 tests in
    `test/branch-protection.test.js`).
  - Add one line to "CI test fixtures" in `AGENTS.md`: in tests, resolve the temp
    folder with `realpath`; on macOS it is a symlink.
  - Do not rewrite the ~35 `mkdtemp` calls without `realpath`: they pass on
    macOS today. Fix only those the new check makes fail.

### P2

### P3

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

- [ ] **Allow rules for the OpenSpec skills** (decided 2026-11-16 for the next
  release, not 3.2.1; **decided and reverted 2026-12-11 by user decision**).
  The idea: when `canonkit tool add openspec` sets up Claude, write
  `Skill(<name>)` allow rules with exact names for the five skills
  (`openspec-propose`, `-apply-change`, `-archive-change`, `-explore`,
  `-sync-specs`) in the project's `.claude/settings.json`. It was implemented
  and reverted: all five skills declare `allowed-tools: Bash(openspec:*)`, so a
  `Skill` allow rule would let openspec commands run unprompted. Do not re-add
  it without Gard. Kept open only for the original open points, in case it
  returns: it would be the first `allow` rule canonkit writes (the README says
  it adds none); the native `Skill(...)` syntax is unconfirmed; the install
  receipt would need to own the rules so `uninstall` removes them and `doctor`
  does not count them as `saved-approvals`; the README and `docs/install.md`
  would change. MEDIUM: implementation by Bob, review by Gard.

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
