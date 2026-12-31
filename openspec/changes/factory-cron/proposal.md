# Proposal

## Why

The factory runs today from `~/fabrica` with one cron line: every 6 hours it takes a task from each repository's `BACKLOG.md` and opens a pull request. Setting it up means copying files and editing the crontab by hand. canonkit should do it with one command.

## What Changes

- New command `canonkit factory install`: puts the factory in `~/fabrica`, registers every repository found in that folder and adds one cron line that runs it every 6 hours.
- `canonkit factory uninstall` removes the cron line and keeps every file.
- The factory code ships in the package. `canonkit install` never installs or schedules it.
- This replaces the `canonkit-factory` proposal (root setup, broker, Docker services), which the maintainer judged too complex for the need. That change is closed without implementation.

## Non-goals

- The GitHub App broker, a separate system user, `sudo`, systemd or Docker.
- Writing `BACKLOG.md`, merging pull requests or publishing releases.
- Windows and macOS: the factory needs `bwrap`. WSL works.

## Capabilities

### New Capabilities
- `factory-cron`: installing and scheduling the factory for the repositories in one folder.

### Modified Capabilities

## Impact

`bin/cli.js`, new `bin/factory.js` and `factory/`, `package.json` `files`, tests, `README.md`, release notes. New public command, so a minor version. Risk: **HIGH**, because it schedules unattended runs that push branches and open pull requests with the user's own `gh` login.
