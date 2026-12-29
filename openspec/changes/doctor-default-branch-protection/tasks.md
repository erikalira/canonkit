# Tasks

Hermetic tests only: the check takes a command runner and remote URL as inputs; tests feed recorded response shapes. No real `gh`, no network, no real repository settings.

## 1. Check
- [ ] 1.1 Tests from every spec scenario, plus hostile remote URLs and a runner that throws
- [ ] 1.2 `bin/branch-protection.js`: remote parsing, calls, three-state evaluation, row text
- [ ] 1.3 `--github` in `bin/cli.js` (only valid with `doctor`) and `bin/doctor.js`; test that the default run never calls the runner

## 2. Docs
- [ ] 2.1 `README.md`, `docs/install.md`: the flag, what it sends to GitHub, and that the rule applies to the user
- [ ] 2.2 Release notes

## 3. Verification
- [ ] 3.1 `npm test` and `npm run validate`; `graphify update .`
- [ ] 3.2 qa-reviewer and security-reviewer after the last edit; tech-writer drift check

## 4. Manual, by the user
- [ ] 4.1 Run `doctor --github` on one repository with a ruleset, one with classic protection and one with none; compare with the settings page, including `protected` and `ruleset_id` behavior
