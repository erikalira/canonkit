# Tasks

## 1. Broker
- [x] 1.1 `broker/`: policy, JWT, tokens, operations, git import and push, audit
- [x] 1.2 `broker/factory-gh` client
- [x] 1.3 `broker/setup.sh` (sudo; idempotent; `--dry-run`, `--uninstall`, key rotation), systemd units, host checks, workflow audit (written; not run as root, units not verified)

## 2. Factory
- [x] 2.1 Replace `gh` and authenticated git in `scripts/`; no fallback; sandbox denies
- [x] 2.2 `prompt.md`; `config.json` needed no change

## 3. Tests
- [x] 3.1 Broker unit and integration tests: fake GitHub API, local bare remote, throwaway key
- [x] 3.2 Bypass tests (branch spelling, refs, packs, protected paths across commits, unknown operations, oversize, secrets in output)
- [x] 3.3 Existing factory suite passes with a fake broker

## 4. Docs
- [x] 4.1 `README.md`: install, configure, revoke, rotate, recover, limits (Portuguese)

## 5. Review
- [x] 5.0 First review findings: root-equivalent user refused; current `.github` on push and factory recovery; fixed protected list; root-owned setup copy; ruleset; audit redaction; `check` on extra permissions; connection deadline and unit limits; `canonkit` protects the factory; `ours`; protocol version; fetch ref order; PR exit codes; fake client validates argv
- [ ] 5.1 security-reviewer and architect after the last edit

## 6. User, on the real host
- [ ] 6.0 Decide the factory user (outside `sudo`/`docker`) and disable Windows interop
- [ ] 6.1 Run setup with sudo; `ping`; dry-run round; `python3 -m unittest` outside any sandbox (socket test)
- [ ] 6.2 Test repository: real push and PR; confirm merge and default-branch push are impossible
- [ ] 6.3 Enable other repositories one by one
