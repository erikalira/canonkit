# Proposal

> Closed without implementation: replaced by `factory-cron`. No spec was synced. The prototype it describes was removed; its last version is at `cd0facc`.

## Why

The software factory (unattended runs of Claude Code over a backlog, publishing pull requests through a GitHub App broker) exists as a prototype folder. It uses canonkit's agents but is installed by hand, is not versioned with them and keeps one user's project list in the repository.

## What Changes

- New opt-in command `canonkit factory`, like the dashboard: `setup`, `doctor`, `run`, `status`, `report`, `approve`, `retry`, `link`.
- The factory and broker code ship in the package. `canonkit install` never installs or starts them.
- Project list and settings move to `/etc/canonkit-factory/factory.json`, root-owned, outside the package and the repository. `prototipo-fabrica/` and its personal `config.json` are removed from the repository.
- The broker stays a root-installed copy under its own user. `factory setup` prints the `sudo` command and never escalates by itself.
- The factory may run as the maintainer's own user, without user settings or hooks, copy the listed development env files into its clones and start its own local services on rootless Docker. The agent gets no Docker socket.
- Linux and WSL only; other platforms get a clear "not supported".

## Non-goals

- Rewriting the factory in Node, or widening what the broker allows.
- Installing a schedule, creating the GitHub App, or enabling writes.
- Rewriting git history to remove the already published project list.

## Capabilities

### New Capabilities
- `software-factory`: running the factory as an opt-in canonkit command.

### Modified Capabilities

## Impact

`bin/cli.js`, new `factory/` folder, `package.json` `files`, CI (Linux-only tests), `README.md`, `docs/`. Public CLI and package contents grow. Risk: **HIGH** (new service, auth, unattended publishing).
