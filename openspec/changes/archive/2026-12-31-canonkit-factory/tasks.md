# Tasks

Superseded by `factory-cron`; closed without implementation.

## 1. Before implementing
- [ ] 1.1 `github-app-broker` validated on a real host and test repository
- [ ] 1.2 Test on a real host that a validation sandbox reaches a listed port through the relay, and no other
- [ ] 1.3 Confirm on the installed Claude Code that a separate `CLAUDE_CONFIG_DIR` and `disableAllHooks` keep user settings, project sources and all hooks out of a run while the factory's own agents still load

## 2. Implementation
- [ ] 2.1 Move the prototype to `factory/`; root-owned code and control files; state outside the package
- [ ] 2.2 `canonkit factory` verbs, platform check
- [ ] 2.3 Built-in protected paths in the broker, anchored at the root
- [ ] 2.4 Move the `github-app-broker` change to the root `openspec/`, amend its group and `NOPASSWD` rules, then remove `prototipo-fabrica/`
- [ ] 2.5 Isolation checks for the factory's user; runs without user settings or hooks; new read and write deny lists
- [ ] 2.6 Env file copy, leak search and cleanup; config schema keys
- [ ] 2.7 Orchestrator-managed services on rootless Docker and the port relay; remove `validation_network`
- [ ] 2.8 Versioned install, rollback, systemd timer and run records

## 3. Verification
- [ ] 3.1 Hermetic tests, one per spec scenario that fakes can prove; Linux CI job; `npm pack` content test
- [ ] 3.2 Opt-in real-host probe, also run by `doctor`: from both sandboxes, try the Docker socket, the control files, an env source, `wsl.exe`, a Windows binary written into the worktree and an unlisted port; also a timer run with no login session, leftovers after a reboot and an occupied port
- [ ] 3.3 architect, security-reviewer and devops after the last edit; docs
