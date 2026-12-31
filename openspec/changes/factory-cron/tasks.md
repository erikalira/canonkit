# Tasks

## 1. Implementation
- [x] 1.1 Add `factory/` from `dd4a833`, without the personal `config.json`, and include it in the package
- [x] 1.2 `bin/factory.js`: prerequisites, repository discovery, validation detection, config merge, cron line
- [x] 1.3 `canonkit factory install` and `uninstall` in `bin/cli.js`, with `--dir` and `--yes`

## 2. Verification
- [x] 2.1 Hermetic tests with a fake `crontab` and `gh`, one per spec scenario; the factory's own tests in a Linux CI job
- [ ] 2.2 security-reviewer and architect after the last edit

## 3. Closing
- [x] 3.1 README section and release notes, minor version
- [x] 3.2 Close `canonkit-factory` without implementation (archived, specs not synced); `prototipo-fabrica/` removed with the maintainer's approval, last version at `cd0facc`
- [ ] 3.3 The maintainer runs `canonkit factory install` in `~/fabrica` and sees one factory line in `crontab -l`
