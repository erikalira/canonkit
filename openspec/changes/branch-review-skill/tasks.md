# Tasks

## 1. Skill (harness-maintainer)

- [x] 1.1 Write `skills/branch-review/SKILL.md`, user-invoked, covering every scenario of the delta; keep it product-neutral
- [x] 1.2 Write `skills/branch-review/agents/openai.yaml` like the `backlog-cycle` one

## 2. Test (software-engineer)

- [x] 2.1 Add the skill to the shared user-invoked skill test in `test/e2e/cli-install.test.js`; verify it fails if `disable-model-invocation` is removed (done under the first name, `review`; the lead then renamed it in place)

## 3. Docs and release

- [x] 3.1 Describe the skill in `docs/install.md`, including both lists of shipped skills
- [x] 3.2 Write `docs/release-notes/4.1.0.md` and set the version to 4.1.0 (the user chose it)

## 4. Close-out

- [x] 4.1 Try the git commands of the skill on: a feature branch with committed, staged, unstaged and untracked work; the main branch; a repository without a remote (on main and on a feature branch): each listed exactly the expected files
- [x] 4.2 Check whether `/review` meets a built-in command in Claude Code: it is documented as an alias of `/code-review`, so the skill was renamed `branch-review`
- [x] 4.3 After the last edit run `npm test`, `npm run validate:full`, `git diff --check` and `graphify update .`
- [x] 4.4 Independent review by qa-reviewer: two blockers found (remote not named `origin`, paths shortened by `--stat`), fixed and confirmed; approved
- [ ] 4.5 Sync the delta and archive, when the user authorizes it
