# Tasks

Risk: HIGH (public contract: agent identifiers; files removed from the user's
home). Implementation by the software-engineer; the architect (contract) and the
security-reviewer (file removal, gate recognition) review after the last edit; the
qa-reviewer checks acceptance.
No paid evals.

## 1. Rename table and sources

- [x] 1.1 Add the old→new table next to the agent loader. Verify with a test that it covers every shipped agent once, with no new name equal to an old one.
  - Evidence (base 7f77f60, uncommitted): `bin/renames.js`; `node --test test/renames.test.js` 2 pass.
- [x] 1.2 Rename `agents/*.md` and their `name`, replace personas in the bodies, `skills/orchestrate/roles/` filenames and `PROJECT_CORE_NAMES`. Verify `npm run validate`.
  - Evidence: `npm run validate` passed, 15 agents, 1 warning (Bash syntax not run in portable mode).
- [x] 1.3 Replace personas in `reference/*.md`, `skills/`, `stack-packs/`, `AGENTS.md` and `scripts/validate*`. Verify `npm run validate` and that `git grep -iwE` over these paths shows only non-agent uses (stdio `pipe`, shell `echo`).
  - Evidence (HEAD 4ac9f24 + working tree): `git grep -nIiwE '<15 old names>' -- reference skills stack-packs AGENTS.md scripts/validate*` found one real leftover (`reference/canonkit.schema.json`, "only Perry", fixed) and the intended old-name fallback sentence in `skills/orchestrate/SKILL.md:40-41`. `npm run validate`: format, lint, typecheck, 15 agents, passed with 1 warning (Bash syntax not run in portable mode).
  - `scripts/validate-python.py` and `scripts/_check_routing.py` reviewed in full: not weakened (role names replace personas, whole-word hyphen-aware match, leaked-specialist and veto checks kept). Residual risk: single-word roles (`architect`, `devops`) can match ordinary prose.
  - `.claude/agents/dana.md` could not be removed (read-only in the sandbox); the other installed copies are renamed.

## 2. Upgrade path

- [x] 2.1 Keep retired descriptors for every old id (global agents, `scopedSecurityManifest` Codex overrides, renamed orchestrate role files). Verify with a committed fixture of all 3.4.0 catalog ids that `validate()` accepts.
  - Evidence: `test/renames.test.js` with `test/fixtures/catalog-ids-3.4.0.json`; passes in the full run.
- [x] 2.2 Remove owned, unchanged old-named files on install (user level and project core overrides), writing new files first; `retire()` treats `observed` as not owned. Keep and report the rest; honor dry run. Verify with hermetic fixtures for each scenario of "Upgrade retires owned old-named files", with home and harness versions set explicitly.
  - Evidence: `test/upgrade.test.js` (unchanged removed, edited kept, observed kept, unrecorded kept, dry run, new before old) and `test/e2e/cli-renamed-upgrade.test.js` (CLI level, one fixture per harness format: claude, codex, copilot, opencode; dry run; edited old file kept). Limit: the project Codex overrides are covered at unit level and by the link test, not by an old-id CLI fixture.
  - Review fix: a dry run now remembers the ids it would write (`InstallManifest.planned`), so `retireRenamed` sees a planned replacement. Test "a byte-identical unrecorded new-name file counts as the replacement" in `cli-renamed-upgrade.test.js` fails without the fix (checked) and passes with it.
  - Behavior fix found on the way: a link at a new name made the whole install refuse (`safePath` in `planInstall`, `installProjectCodex`, `uninstallProject`). Now `safeAgentPath` tolerates a link at an unrecorded agent file, keeps and reports it, and never reads or writes through it; recorded files and links in the folder path stay refused. `retireRenamed` and doctor look at the link itself (lstat), so a dangling link counts as the person's file.
- [x] 2.3 In the four user-level agent writers, skip and report an existing unrecorded file under a new name; doctor reports it. Verify with a fixture per harness format.
  - Evidence: `test/e2e/cli-renamed-links.test.js` (each of claude, codex, opencode, copilot: live and dangling link kept, reported, untouched, rest installed, repeat and dry run, uninstall leaves it; folder link and recorded-file link still refused; project Codex override link; skipped on Windows via an explicit POSIX condition) and `test/e2e/cli-doctor.test.js`.
- [x] 2.4 `add`/`remove` accept old names and delete old-named specialist copies, listing them. Verify each scenario and the dry run.
  - Evidence: `test/e2e/cli-renamed-upgrade.test.js` "specialists by either name" (add/remove by `maya`, dry run, old copy removed and listed). Review additions: the "maya is now game-designer" line, `remove game-designer` with an old-named copy present (removed and listed), dry run with an old copy ("would remove"). `node --test test/e2e/cli-renamed-upgrade.test.js`: 16 pass, 0 fail.
- [x] 2.5 Resolve old keys in model choices (`models show`, install, and one sentence in `skills/orchestrate/SKILL.md` for dispatch); setup drops the old key when it writes or clears a role. Verify each scenario, including that reads leave choice files byte-identical.
  - Evidence: `test/models-command.test.js` (27), `test/model-config.test.js`, and the byte-identical read in `cli-renamed-upgrade.test.js`. Review additions: `test/model-config.test.js` (old-only entry resolves, role entry replaces whole, set and clear drop the old key, read leaves bytes identical; 34 pass with the e2e file in one run), `models show --json` asserts the old key's `xhigh` effort and its source, and `test/model-resolution-docs.test.js` checks the `SKILL.md` old-name list against `RENAMES`.
- [x] 2.6 Keep `olderCopies`, now with exact-stem matching over new and old names from the table instead of token matching, and replace the 2.0-leftover checks (`removeAgentsLeftovers`, `bin/doctor.js`) with lookups from the table. Verify old `~/.agents/<old>.md` leftovers are still reported.
  - Evidence: `test/e2e/cli-install.test.js` (reported, none deleted, dry run) and `test/e2e/cli-doctor.test.js`. Deliberate change from the 3.x delete-if-identical behavior, per the spec.
- [x] 2.7 Verify `uninstall` and `uninstall --project` remove a mixed old and new installation by its receipts.
  - Evidence: global `uninstall` of a still-old install and of an old-plus-edited install (`cli-renamed-upgrade.test.js`), `uninstall --project` with a kept link (`cli-renamed-links.test.js`), `test/e2e/uninstall.test.js`. New: `uninstall --project` of a project whose receipt holds old-named Codex override ids (all ten old, and five old plus five new with one old file edited; unchanged removed, edited preserved and reported, dry run changes nothing), in `cli-renamed-upgrade.test.js`.
  - Command: `node --test test/e2e/cli-renamed-upgrade.test.js test/e2e/uninstall.test.js test/e2e/cli-renamed-links.test.js` -> 55 pass, 0 fail (before the final prettier reformat of the new test file; that file alone reran after: see report). `npm run validate` passes.

## 3. Gate, dashboard, evidence

- [x] 3.1 Accept new and old names in `REVIEWER` and use role names in gate messages. Verify with hook tests, including that look-alike names are still refused, and a test that the hook's names match the table.
  - Evidence: `test/dashboard.test.js` "the dashboard's, the server's and the hook's copies of the name table follow bin/renames.js" (REVIEWER holds each role and its former name; `gardener-x`, `security-reviewerx`, `qa-reviewers`, `xarchitect` refused); gate message assertions in `test/canonkit-hook.test.js` and `test/hook-core.test.js` now expect `architect/security-reviewer`.
- [x] 3.2 Group old and new names in both dashboard views (`activity.html` and `src/graph-model.js`) with the persona as label. Verify with a mixed-history fixture and `npm run dashboard:typecheck`.
  - Evidence: `test/dashboard.test.js` (43+ pass, mixed-history test; events not rewritten); `npm run dashboard:typecheck` clean. Also fixed: `dashboard/serve.js` `retainedTotals` grouped old and new names separately; it now carries a fourth copy of the table, covered by the same test.
- [x] 3.3 Update `evals/*-cases.json`, `laya-plan*.json` and the eval scripts' name matching. Verify with the eval dry runs.
  - Evidence: `node scripts/eval-routing.mjs --dry-run`, `node scripts/eval-quality.mjs --dry-run` (79 cases, nothing called), `node scripts/eval-laya.mjs --plan`; `test/eval.test.js` + `test/eval-laya.test.js` 38 pass; plan files equal `createPlan()`. Case ids keep their persona prefix by design. No paid eval was run.

## 4. Documentation and release

- [x] 4.1 Update `README.md`, `docs/` (not past release notes), `CANONKIT_ROADMAP.md`, `software_factore.md` and persona mentions in `openspec/specs/`. Verify `openspec validate --specs`.
  - Evidence: README had no persona names. Updated `docs/team.md`, `install.md`, `hooks.md`, `maintaining.md`, `evals.md` (current-practice text; measurement history kept as written), `harness-coverage.md`, `tools.md`, `learning-loop.md`, `orchestrators.md`, `out-of-scope-issues.md`, `telemetry.md`, `CANONKIT_ROADMAP.md`, `software_factore.md`, `openspec/specs/*`. ADRs, `docs/plans/` and past release notes left as history. `openspec validate --specs`: 20 passed, 0 failed.
- [x] 4.2 Write the 4.0.0 release note with the table, user actions and rollback order, and bump the version at release preparation. Verify the documented commands with `--dry-run`.
  - Written: `docs/release-notes/4.0.0.md`. Commands checked with `--dry-run` in a disposable HOME (`install`, `add game-designer visual-designer`, `uninstall`, `uninstall --project`; the last two exit 1 only because that home has no receipt). Version bumped with `npm version major --no-git-tag-version`: `package.json` and `package-lock.json` (both occurrences) read 4.0.0; no tag, commit or publish.
- [x] 4.4 The tech-writer writes the ADR (role names as public identifiers, retired descriptors, the `observed` limit). Verify it links this change.
  - Evidence: `docs/adr/0010-role-names-as-agent-identifiers.md` (status: proposed until 5.2 closes); links this change by path and the 4.0.0 release notes.
- [ ] 4.3 Revise `team-install-mode` wording to the new names. Verify `openspec validate` for that change.
  - Wording revised in `openspec/changes/team-install-mode/proposal.md`. `openspec validate team-install-mode` fails because the change has a proposal only and no spec deltas (independent of wording); not ticked.

## 5. Integration

- [x] 5.1 Run `npm test`, `npm run validate` and `graphify update .` after the last edit; record counts and revision.
  - Revision: HEAD 4ac9f24 plus uncommitted working tree. Last full run (after the final code edit, the dry-run `planned` set and the tests added for review findings): `npm test` 1546 tests, 1525 pass, 0 fail, 21 skipped. Only documentation wording changed after it. `npm run validate` passed (prettier, eslint, tsc, 15 agents; docs edits came after it and are markdown outside its checks, `openspec validate --specs` re-run); prettier and eslint re-run clean after the last edit. `npm run dashboard:typecheck` clean. `graphify update .` done.
- [x] 5.2 Independent review after the last edit: architect, security-reviewer, qa-reviewer. The tech-writer checks documentary drift before sync or archive.
  - Review: architect · HEAD 4ac9f24 + working tree, full change · approve; dry-run mismatch required a fix · 2026-12-22
  - Review: security-reviewer · same range · approve with conditions (stop-gate prefix rule recorded as accepted in ADR 0010) · 2026-12-22
  - Review: qa-reviewer · same range · approve with conditions (tests for old model keys, doctor rows, add/remove by old name) · 2026-12-22
  - Review: tech-writer · same range, documentation drift · no veto; drift fixed in docs/evals.md, release note, ADR 0010, tasks · 2026-12-22
  - Review: architect · delta (`planned` set, `retireRenamed`, new tests, rollback docs) · approve, two release-note wording nits fixed · 2026-12-22
  - Review: qa-reviewer · same delta · approve · 2026-12-22
  - Review: security-reviewer · same delta (deletion path) · approve · 2026-12-22
  - The Stop gate does not recognize these lines; they cover the working tree as of the full run above plus wording edits to the release note and tasks.md.
