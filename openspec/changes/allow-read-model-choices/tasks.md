# Tasks

## 1. Feasibility

- [x] 1.1 Allow rule under the read block: ruled out. 2026-12-23, new sessions, Claude Code 2.1.357, WSL2: `Read(~/.canonkit/models.json)` and `Read(//home/lira/.canonkit/models.json)` in user `permissions.allow` (settings reported by the maintainer) both refused by `blockReadsOutsideWorkingDirectories`

## 2. Copy

- [x] 2.1 Write the copy from install and from every save of user choices (atomic, link refused, removed when there are no choices); verify with unit and e2e tests, including a second run that changes nothing
- [x] 2.2 Remove it on uninstall; verify with an e2e test
- [x] 2.3 Report a missing or outdated copy in `bin/doctor.js`; verify with unit tests

## 3. Instructions and documentation

- [x] 3.1 Update `skills/orchestrate/SKILL.md` to read the copy first; verify with the instruction budget and install tests
- [x] 3.2 Update `docs/install.md` and `docs/release-notes/4.1.1.md` (the repo has no `CHANGELOG.md`), including the hand-edit limit and untested platforms; verify with `node scripts/validate.mjs`

## 4. Delivery

- [x] 4.1 Run the full test suite and project validations after the last edit
- [x] 4.2 In a new session with the read block and no extra permission, `Read` the installed copy: read without a refusal on 2026-12-23 (WSL2); same content as `~/.canonkit/models.json`, and `doctor` passed `models copy`. That session also had `~/.canonkit` as an additional working directory, which does not contain the copy
- [x] 4.3 qa-reviewer and security-reviewer review the final diff; record each as a `Review:` line here
- Review: qa-reviewer · working tree against 40fd404 · approve · 2026-12-23
- Review: security-reviewer · working tree against 40fd404 · approve · 2026-12-23
- Review: qa-reviewer · working tree against 6a7a054 · approve · 2026-12-23
- Review: security-reviewer · working tree against 6a7a054 · approve · 2026-12-23
