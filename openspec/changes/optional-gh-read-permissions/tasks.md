# Tasks

Recommended outcome: none of these are done and the change is dropped. They apply only after an explicit decision to implement.

Hermetic tests: temporary HOME and fake settings; no real `gh`, no network.

## 1. Implementation
- [ ] 1.1 Confirm in a throwaway setup that `gh` runs inside the sandbox profile; stop if it does not
- [ ] 1.2 Tests from every spec scenario; see them fail
- [ ] 1.3 Customize question, ownership and undo in `bin/cli.js` and `bin/security.js`
- [ ] 1.4 Doctor exclusion of owned rules

## 2. Docs and verification
- [ ] 2.1 `README.md`, `docs/install.md`, release notes
- [ ] 2.2 `npm test`, `npm run validate`, `graphify update .`
- [ ] 2.3 security-reviewer and qa-reviewer after the last edit; tech-writer drift check
