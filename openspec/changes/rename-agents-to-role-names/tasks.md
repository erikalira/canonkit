# Tasks

Risk: HIGH (public contract: agent identifiers; files removed from the user's
home). Implementation by the current Bob agent; Archie (contract) and Gard (file
removal, gate recognition) review after the last edit; Quinn checks acceptance.
No paid evals.

## 1. Rename table and sources

- [x] 1.1 Add the old→new table next to the agent loader. Verify with a test that it covers every shipped agent once, with no new name equal to an old one.
  - Evidence (base 7f77f60, uncommitted): `bin/renames.js`; `node --test test/renames.test.js` 2 pass.
- [x] 1.2 Rename `agents/*.md` and their `name`, replace personas in the bodies, `skills/orchestrate/roles/` filenames and `PROJECT_CORE_NAMES`. Verify `npm run validate`.
  - Evidence: `npm run validate` passed, 15 agents, 1 warning (Bash syntax not run in portable mode).
- [ ] 1.3 Replace personas in `reference/*.md`, `skills/`, `stack-packs/`, `AGENTS.md` and `scripts/validate*`. Verify `npm run validate` and that `git grep -iwE` over these paths shows only non-agent uses (stdio `pipe`, shell `echo`).
  - Replacements made by reviewed occurrence; `npm run validate` passed. PENDING: the `git grep -iwE` check was not run (the implementation session's shell searches were denied).
  - Expected remaining hit: the old-name fallback sentence in `skills/orchestrate/SKILL.md`.
  - `.claude/agents/dana.md` could not be removed (read-only in the sandbox); the other installed copies are renamed.

## 2. Upgrade path

- [ ] 2.1 Keep retired descriptors for every old id (global agents, `scopedSecurityManifest` Codex overrides, renamed orchestrate role files). Verify with a committed fixture of all 3.4.0 catalog ids that `validate()` accepts.
- [ ] 2.2 Remove owned, unchanged old-named files on install (user level and project core overrides), writing new files first; `retire()` treats `observed` as not owned. Keep and report the rest; honor dry run. Verify with hermetic fixtures for each scenario of "Upgrade retires owned old-named files", with home and harness versions set explicitly.
- [ ] 2.3 In the four user-level agent writers, skip and report an existing unrecorded file under a new name; doctor reports it. Verify with a fixture per harness format.
- [ ] 2.4 `add`/`remove` accept old names and delete old-named specialist copies, listing them. Verify each scenario and the dry run.
- [ ] 2.5 Resolve old keys in model choices (`models show`, install, and one sentence in `skills/orchestrate/SKILL.md` for dispatch); setup drops the old key when it writes or clears a role. Verify each scenario, including that reads leave choice files byte-identical.
- [ ] 2.6 Replace `olderCopies` token matching and the 2.0-leftover checks (`removeAgentsLeftovers`, `bin/doctor.js`) with lookups from the table. Verify old `~/.agents/<old>.md` leftovers are still reported.
- [ ] 2.7 Verify `uninstall` and `uninstall --project` remove a mixed old and new installation by its receipts.

## 3. Gate, dashboard, evidence

- [ ] 3.1 Accept new and old names in `REVIEWER` and use role names in gate messages. Verify with hook tests, including that look-alike names are still refused, and a test that the hook's names match the table.
- [ ] 3.2 Group old and new names in both dashboard views (`activity.html` and `src/graph-model.js`) with the persona as label. Verify with a mixed-history fixture and `npm run dashboard:typecheck`.
- [ ] 3.3 Update `evals/*-cases.json`, `laya-plan*.json` and the eval scripts' name matching. Verify with the eval dry runs.

## 4. Documentation and release

- [ ] 4.1 Update `README.md`, `docs/` (not past release notes), `CANONKIT_ROADMAP.md`, `software_factore.md` and persona mentions in `openspec/specs/`. Verify `openspec validate --specs`.
- [ ] 4.2 Write the 4.0.0 release note with the table, user actions and rollback order, and bump the version at release preparation. Verify the documented commands with `--dry-run`.
- [ ] 4.4 Spencer writes the ADR (role names as public identifiers, retired descriptors, the `observed` limit). Verify it links this change.
- [ ] 4.3 Revise `team-install-mode` wording to the new names. Verify `openspec validate` for that change.

## 5. Integration

- [ ] 5.1 Run `npm test`, `npm run validate` and `graphify update .` after the last edit; record counts and revision.
- [ ] 5.2 Independent review after the last edit: Archie, Gard, Quinn. Spencer checks documentary drift before sync or archive.
