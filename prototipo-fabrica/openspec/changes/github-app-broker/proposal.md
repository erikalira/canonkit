# Proposal

## Why

The factory publishes with the owner's personal `gh` login, which can merge and administer. It will use the private GitHub App `canonkit-software-factory` through a credential broker that the agent and the factory cannot read or widen.

## What Changes

- New `broker/`: a root-installed service under its own system user that alone holds the App key, mints repository-scoped installation tokens and offers a fixed set of operations on a unix socket.
- The factory uses the broker for every GitHub read and write. No `gh`, no personal credential, no fallback.
- Setup, audit, dry-run mode, documentation and tests.

## Capabilities

### New Capabilities
- `github-app-broker`: isolated GitHub App authentication and policy-checked GitHub operations for the factory.

### Modified Capabilities

## Impact

`run.sh`, `scripts/{repo,pipeline,scheduler,report,sandbox}.sh`, `config.json`, `prompt.md`, `README.md`, `tests/`. The command-line interface and the schedule stay the same. Risk: **HIGH** (auth, secrets, new service, unattended publishing).
