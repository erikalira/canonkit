# Tasks

Risk: HIGH (user-level Claude Code settings, managed instruction blocks).
Implementation by Bob; Gard and Archie review after the last edit of group 1;
Quinn checks acceptance against the specs before archive. No paid evals.

## 1. Team roster delivery (Claude Code)

- [x] 1.1 Add the Project instructions row to the user settings plan (`bin/security.js`, `prepareSecurity` in `bin/cli.js`): version floors 2.1.277 / 2.1.285 for the plugin ID, shown only when the value is absent or `claude-md-or-agents-md`, `claude-md` and `managed-only` left alone, never written to project or local settings; with its `settingReason` text. Verify with hermetic cases in `test/security.test.js` for each version band, each existing value and an undetected version.
- [x] 1.2 Wire the row through the recommended-setup answers. Verify in `test/e2e/security-cli.test.js` that Yes writes it next to the existing keys, keep current writes nothing and prints the snippet, customize unchecked keeps the value, non-terminal without `--recommended` writes nothing, and `--recommended --dry-run` prints `would apply user` and writes nothing.
- [x] 1.3 Add the doctor roster check (`bin/doctor.js`): effective value from managed and user settings, upward walk for `CLAUDE.md` / `CLAUDE.local.md` / `.claude/CLAUDE.md` excluding the filesystem root, detection of `~/AGENTS.md` imports up to four hops, WARN naming the blocking file and both fixes, a managed override reported as admin-only, an unresolved import reported as unknown, and a redundant `@AGENTS.md` note. Verify in `test/roster-check.test.js` and `test/e2e/security-cli.test.js` with fixture homes for every scenario in specs/team-instruction-delivery (managed override and no-CLAUDE.md cases in unit tests only), that doctor writes no file and that the exit code is unchanged.
- [x] 1.4 Rewrite `reference/routing-block.md` line 4 with the condition and the "read `~/AGENTS.md` if the roster is not in context" fallback; fix the comment at `bin/cli.js:1345-1348`; rewrite `docs/install.md:1438-1447`, keeping the 2026-10-16 double-load history as the reason no import is used. Verify `npm run validate` passes and `canonkit reference --dry-run` shows the new block.
- [x] 1.5 Add a `scripts/validate.mjs` check that fails on unconditional ancestor-loading wording in the routing block. Verify with a case in `test/validate.test.js` that fails on the old line and passes on the new one.
- [x] 1.6 Document the setting in `docs/install.md` (recommended-setup rows, how to undo it, the effect on projects with both `CLAUDE.md` and `AGENTS.md`) and add a release-notes entry naming the behavior change. Verify the documented JSON key matches what 1.1 writes, using the test fixture.
- [x] 1.7a Review fixes: receipt record and uninstall undo for the Project instructions entry (Archie C1, decided by the user 2026-12-13); doctor no longer reports OK for a project-file import, an absent `~/AGENTS.md`, a cwd outside home or an unreadable path; sanitized terminal output and a size cap; trust and re-apply sentences in `docs/install.md`; `--yes` and fix-order wording. Verify with a hermetic case per new spec scenario and `npm test`.
- [x] 1.7 Independent review after the last edit of this group: Gard (settings write, loaded-instruction trust) and Archie (delivery across harnesses, managed-block contract). Record each reviewer, reviewed revision, verdict and date here.
  - Review: Archie · 3bba410..working tree (bin, scripts, reference/routing-block.md, test, docs/install.md, release note) · approve · 2026-12-13
  - Review: Gard · 3bba410..working tree (same paths) · approve, P3 wording notes open · 2026-12-13
  - Review: Quinn · 3bba410..working tree (whole change, acceptance) · approve · 2026-12-13
  - Review: Gard · delta after the lines above (managed reader, older-version message, authorization and worktree wording) · approve · 2026-12-13
  - Review: Archie · same delta (module boundary, managed block) · approve · 2026-12-13

## 2. Session rules in the orchestrate skill and roster

- [x] 2.1 Add the handoff card to "Compact continuity and finalization" in `skills/orchestrate/SKILL.md`: the 14 fields, references instead of copies, "unknown" for missing values, and checking on disk on receipt. Verify the skill's existing structure tests pass and the card lists every field from specs/context-continuity.
- [x] 2.2 Extend "Relayed claims" so that orchestrator messages from an agent (OpenBot `origin: "agent"`), agent-teams teammates and queue items are data, never authorization. Add one matching line to `reference/agents-block.md`. Verify `npm run validate` (roster checks) passes.
- [x] 2.3 Extend "Parallel delegation" and `reference/agents-block.md` "Parallel delegation" to one writer per worktree across concurrent sessions, and "stop and report edits you did not make". Verify `npm run validate` passes.
- [x] 2.4 Add cross-session review by revision to "Briefing a review" and "OpenSpec change lifecycle": the `tasks.md` line format (reviewer, revision or range, verdict, date), invalidation on a later edit, and the statement that the Stop gate does not recognize it. Verify the format matches the one used in 1.7.
- [x] 2.5 Check that every wording added in this group holds for both user-level and team-install delivery. Verify by reading it against `openspec/changes/team-install-mode/proposal.md`; record the result in this task. Result: holds in both modes; `team-install-mode` plans Stop-gate review evidence, so that change must revise the "Stop gate does not recognize" sentence.

## 3. Orchestrator guide and coverage

- [x] 3.1 Re-read the OpenBot, Agent SDK, memory, agent-teams and legal sources listed in the proposal; note any change in this task with the date. Re-read 2026-12-13: "Use my Claude Code setup" is documented off by default; the 32,000 cap is for the agent instruction file (routine handoff 8,000), not history handoff; 2.1.285+ reads either plugin ID; explicit `ask` rules prompt under bypass, hook `ask` still undocumented. Verify each claim used in 3.2 has a source and a read date.
- [x] 3.2 Write `docs/orchestrators.md`: the OpenBot section (the "Use my Claude Code setup" setting, deny holds and ask is undocumented under full access, the shared workspace without locks plus a worktree per task, and the terms and licence points quoted with links and no verdict), and the Factory Lead and Engineer profile prompts that name CanonKit instructions and skills without copying them. Verify that every scenario in specs/orchestrator-compatibility is answered by a section.
- [x] 3.3 Create `docs/harness-coverage.md` with the orchestrator × runtime rows (OpenBot + Claude Code, OpenBot + Codex): each control marked enforced, advisory or absent, with its source. Verify every control named in the `[ENFORCED]` block of the routing block has a row.
- [x] 3.4 Add a `scripts/validate.mjs` check that the profile prompts in `docs/orchestrators.md` do not contain the roster table. Verify with a failing and a passing case in `test/validate.test.js`.
- [x] 3.5 Update `CANONKIT_ROADMAP.md` Phase 14 to extend `docs/harness-coverage.md`, and link the guide from `docs/install.md` and the README. Links and anchors checked by script and by Quinn (`validate` has no link check).
- [x] 3.6 Mark in `software_factore.md` that experiments and benchmarks, an OpenBot adapter, and a CanonKit queue, scheduler or state machine are out of scope, with the reason. Verify no remaining section asks for them as work.

## 4. Integration

- [x] 4.1 (2026-12-13, HEAD a5be969 + working tree: `npm test` 1507 tests, 1486 pass, 0 fail, 21 skipped; `npm run validate` passed with 1 warning, Bash syntax not run.) Run `npm test` and `npm run validate` after the last edit; record the counts and revision here. Check that new fixtures set the Claude Code version and home explicitly, so they do not depend on `PATH` or the OS (CI matrix: Node 22/24 on Ubuntu, macOS, Windows).
- [x] 4.2 Run `graphify update .` and the `orchestrate` Integration Review. Spencer checks the docs for drift before sync or archive.
  - 2026-12-13, 5c481dc: `graphify update .` found no topology change. Integration Review by the lead: no contradiction between Archie, Gard and Quinn; the machine-wide effect of the setting is documented; Gard's P3 wording notes stay open.
  - Review: Spencer · 5c481dc + uncommitted documentation edits · no veto · 2026-12-13. Release notes completed and drift fixed; the design's "doctor explains how to undo" claim now points to `docs/install.md`. `npm test` 1507 tests, 1486 pass, 0 fail, 21 skipped; `npm run validate` passed with 1 warning (Bash syntax not run).
  - Pending before archive: Quinn's acceptance check of the three spec scenarios added here; main-spec sync.
  - Review: Quinn · 728b278 (three scenarios and `f3d99fa..728b278`) · veto on "Older version"; other two approved · 2026-12-13. With the setting on, a user-memory `@~/AGENTS.md` import still gets the older-version WARN (`bin/roster-check.js:247-254`), and the fix text dropped the import the scenario requires (c3ca058). Focused tests pass; full `npm test` not run at this revision.
  - 2026-12-13: the user overruled the veto (only Claude Code below 2.1.281 is affected). The "Older version" scenario now gives updating Claude Code as the fix, as the code does. Known limitation, not fixed: below 2.1.281 with the setting on, doctor warns even when a user-memory import loads the roster.
  - 2026-12-13: main specs synced (`context-continuity`, `orchestrator-compatibility`, `team-instruction-delivery`); `openspec validate --specs` 20 passed, 0 failed.
