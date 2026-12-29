# Tasks

## 1. Broker
- [ ] 1.1 `broker/`: policy, JWT, tokens, operations, git import and push, audit
- [ ] 1.2 `broker/factory-gh` client
- [ ] 1.3 `broker/setup.sh` (sudo; idempotent; `--dry-run`, `--uninstall`, key rotation), systemd units, host checks, workflow audit

## 2. Factory
- [ ] 2.1 Replace `gh` and authenticated git in `scripts/`; no fallback; sandbox denies
- [ ] 2.2 `prompt.md`, `config.json` as needed

## 3. Tests
- [ ] 3.1 Broker unit and integration tests: fake GitHub API, local bare remote, throwaway key
- [ ] 3.2 Bypass tests (branch spelling, refs, bundles, protected paths across commits, unknown operations, oversize, secrets in output)
- [ ] 3.3 Existing factory suite passes with a fake broker

## 4. Docs
- [ ] 4.1 `README.md`: install, configure, revoke, rotate, recover, limits (Portuguese)

## 5. Review
- [ ] 5.1 security-reviewer and architect after the last edit

## 6. User, on the real host
- [ ] 6.1 Run setup with sudo; `ping`; dry-run round
- [ ] 6.2 Test repository: real push and PR; confirm merge and default-branch push are impossible
- [ ] 6.3 Enable other repositories one by one
