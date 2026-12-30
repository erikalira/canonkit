# Tasks

Hermetic tests only: the hook gets JSON on stdin or `evaluate()` is called; `gh` is never run and nothing uses the network.

## 1. Parser and gate
- [x] 1.1 Table-driven tests from every spec scenario, including PowerShell events; see them fail
- [x] 1.2 Add the `gh` parser (wrappers, `-c` recursion, placeholders, global flags) and the ask in `hooks/canonkit-hook.js`
- [x] 1.3 Add `gh` to `GATE_KINDS` and the three mode maps; adapter tests
- [x] 1.4 Confirm the activity-log readers (dashboard) accept the new kind

## 2. Text and docs
- [x] 2.1 Update `reference/routing-block.md` (Claude), `codex-block.md`, `opencode-block.md`; `scripts/check-enforced.mjs` passes
- [x] 2.2 `docs/harness-coverage.md`: a `gh` row in both tables, a Copilot note, "not a security boundary"
- [x] 2.3 `docs/hooks.md`: command list, limits, token advice; release notes

## 3. Verification
- [x] 3.1 `npm test` and `npm run validate`
- [x] 3.2 `graphify update .`
- [x] 3.3 security-reviewer and qa-reviewer after the last edit; tech-writer drift check

## 4. Manual, by the user
- [ ] 4.1 Reinstall with `--wire-hooks`
- [ ] 4.2 In a throwaway repository, run `claude -p` in auto mode asking for `gh api -X DELETE` on a ruleset id that does not exist; confirm it is denied and not executed
