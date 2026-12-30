# Tasks

Proposal only; nothing here is approved for implementation.

## 1. Before implementing
- [ ] 1.1 `github-app-broker` validated on a real host and test repository
- [ ] 1.2 Test whether a sandboxed validation can reach a host `localhost` service (design, open question)

## 2. Implementation
- [ ] 2.1 Move the prototype to `factory/`; config and state outside the package
- [ ] 2.2 `canonkit factory` verbs, platform check
- [ ] 2.3 Built-in protected paths in the broker; checksums in setup
- [ ] 2.4 Move the `github-app-broker` change to the root `openspec/`, then remove `prototipo-fabrica/`
- [ ] 2.5 Own-user setup checks; env file copy and cleanup; orchestrator-started services on rootless Docker

## 3. Verification
- [ ] 3.1 Hermetic tests; Linux CI job; `npm pack` content test
- [ ] 3.2 architect, security-reviewer and devops after the last edit; docs
