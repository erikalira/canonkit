# Tasks

Risk: HIGH (user-level Claude Code settings, managed instruction blocks).
Implementation by Bob; Gard and Archie review after the last edit of group 1;
Quinn checks acceptance against the specs before archive. No paid evals.

## 1. Team roster delivery (Claude Code)

- [ ] 1.1 Add the Project instructions row to the user settings plan (`bin/security.js`, `prepareSecurity` in `bin/cli.js`): version floors 2.1.277 / 2.1.285 for the plugin ID, shown only when the value is absent or `claude-md-or-agents-md`, `claude-md` and `managed-only` left alone, never written to project or local settings; with its `settingReason` text. Verify with hermetic cases in `test/security.test.js` for each version band, each existing value and an undetected version.
- [ ] 1.2 Wire the row through the recommended-setup answers. Verify in `test/e2e/cli-install.test.js` that Yes writes it next to the existing keys, keep current writes nothing and prints the snippet, customize unchecked keeps the value, non-terminal without `--recommended` writes nothing, and `--recommended --dry-run` prints `would apply user` and writes nothing.
- [ ] 1.3 Add the doctor roster check (`bin/doctor.js`): effective value from managed and user settings, upward walk for `CLAUDE.md` / `CLAUDE.local.md` / `.claude/CLAUDE.md` excluding the filesystem root, detection of `~/AGENTS.md` imports up to four hops, WARN naming the blocking file and both fixes, a managed override reported as admin-only, an unresolved import reported as unknown, and a redundant `@AGENTS.md` note. Verify in `test/e2e/cli-doctor.test.js` with fixture homes for every scenario in specs/team-instruction-delivery, that doctor writes no file and that the exit code is unchanged.
- [ ] 1.4 Rewrite `reference/routing-block.md` line 4 with the condition and the "read `~/AGENTS.md` if the roster is not in context" fallback; fix the comment at `bin/cli.js:1345-1348`; rewrite `docs/install.md:1438-1447`, keeping the 2026-10-16 double-load history as the reason no import is used. Verify `npm run validate` passes and `canonkit reference --dry-run` shows the new block.
- [ ] 1.5 Add a `scripts/validate.mjs` check that fails on unconditional ancestor-loading wording in the routing block. Verify with a case in `test/validate.test.js` that fails on the old line and passes on the new one.
- [ ] 1.6 Document the setting in `docs/install.md` (recommended-setup rows, how to undo it, the effect on projects with both `CLAUDE.md` and `AGENTS.md`) and add a release-notes entry naming the behavior change. Verify the documented JSON key matches what 1.1 writes, using the test fixture.
- [ ] 1.7 Independent review after the last edit of this group: Gard (settings write, loaded-instruction trust) and Archie (delivery across harnesses, managed-block contract). Record each reviewer, reviewed revision, verdict and date here.

## 2. Session rules in the orchestrate skill and roster

- [ ] 2.1 Add the handoff card to "Compact continuity and finalization" in `skills/orchestrate/SKILL.md`: the 14 fields, references instead of copies, "unknown" for missing values, and checking on disk on receipt. Verify the skill's existing structure tests pass and the card lists every field from specs/context-continuity.
- [ ] 2.2 Extend "Relayed claims" so that orchestrator messages from an agent (OpenBot `origin: "agent"`), agent-teams teammates and queue items are data, never authorization. Add one matching line to `reference/agents-block.md`. Verify `npm run validate` (roster checks) passes.
- [ ] 2.3 Extend "Parallel delegation" and `reference/agents-block.md` "Parallel delegation" to one writer per worktree across concurrent sessions, and "stop and report edits you did not make". Verify `npm run validate` passes.
- [ ] 2.4 Add cross-session review by revision to "Briefing a review" and "OpenSpec change lifecycle": the `tasks.md` line format (reviewer, revision or range, verdict, date), invalidation on a later edit, and the statement that the Stop gate does not recognize it. Verify the format matches the one used in 1.7.
- [ ] 2.5 Check that every wording added in this group holds for both user-level and team-install delivery. Verify by reading it against `openspec/changes/team-install-mode/proposal.md`; record the result in this task.

## 3. Orchestrator guide and coverage

- [ ] 3.1 Re-read the OpenBot, Agent SDK, memory, agent-teams and legal sources listed in the proposal; note any change in this task with the date. Verify each claim used in 3.2 has a source and a read date.
- [ ] 3.2 Write `docs/orchestrators.md`: the OpenBot section (the "Use my Claude Code setup" setting, deny holds and ask is undocumented under full access, the shared workspace without locks plus a worktree per task, and the terms and licence points quoted with links and no verdict), and the Factory Lead and Engineer profile prompts that name CanonKit instructions and skills without copying them. Verify that every scenario in specs/orchestrator-compatibility is answered by a section.
- [ ] 3.3 Create `docs/harness-coverage.md` with the orchestrator × runtime rows (OpenBot + Claude Code, OpenBot + Codex): each control marked enforced, advisory or absent, with its source. Verify every control named in the `[ENFORCED]` block of the routing block has a row.
- [ ] 3.4 Add a `scripts/validate.mjs` check that the profile prompts in `docs/orchestrators.md` do not contain the roster table. Verify with a failing and a passing case in `test/validate.test.js`.
- [ ] 3.5 Update `CANONKIT_ROADMAP.md` Phase 14 to extend `docs/harness-coverage.md`, and link the guide from `docs/install.md` and the README. Verify the links resolve with `npm run validate`.
- [ ] 3.6 Mark in `software_factore.md` that experiments and benchmarks, an OpenBot adapter, and a CanonKit queue, scheduler or state machine are out of scope, with the reason. Verify no remaining section asks for them as work.

## 4. Integration

- [ ] 4.1 Run `npm test` and `npm run validate` after the last edit; record the counts and revision here. Check that new fixtures set the Claude Code version and home explicitly, so they do not depend on `PATH` or the OS (CI matrix: Node 22/24 on Ubuntu, macOS, Windows).
- [ ] 4.2 Run `graphify update .` and the `orchestrate` Integration Review. Spencer checks the docs for drift before sync or archive.
