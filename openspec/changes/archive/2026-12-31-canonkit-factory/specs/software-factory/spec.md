# Spec Delta

## Purpose

Lets a user run the software factory as an opt-in canonkit command, with personal data kept outside the package and its security boundary installed explicitly.

## ADDED Requirements

### Requirement: The factory is opt-in
`canonkit install` MUST NOT install, configure or start the factory or its broker.

#### Scenario: Ordinary install
- **WHEN** a user runs `canonkit install` with any options
- **THEN** no factory file, service or schedule is created

### Requirement: Personal data stays outside the package
The factory SHALL read its project list from the user's configuration, and the package MUST ship only an example.

#### Scenario: Package contents
- **WHEN** the package is packed
- **THEN** it holds no real project list, App id, installation id, owner, state, log or key

### Requirement: Privilege is never taken silently
canonkit MUST NOT invoke `sudo`; it SHALL print the commands the user runs.

#### Scenario: Setup
- **WHEN** `canonkit factory setup` runs as an ordinary user
- **THEN** it changes nothing outside the user's own folders and prints the `sudo` command that installs the code, broker and control files

### Requirement: The factory cannot change its own gates
For the canonkit repository, the broker SHALL refuse a push that touches the factory, hooks, agents, skills, scripts, CLI code or package manifests, whatever the configuration says.

#### Scenario: canonkit as a target
- **WHEN** a factory task branch of canonkit changes `factory/`, `bin/`, `hooks/` or `package.json`
- **THEN** the push is refused

#### Scenario: Another repository
- **WHEN** another repository changes its own `src/factory/`
- **THEN** this rule does not refuse it

### Requirement: Root installs from a source only root can write
The documented setup MUST NOT have root copy or run files from a path a non-root user can write, except the control-file draft, which root copies to a root-only folder for review and refuses if it is a symlink.

#### Scenario: Install source
- **WHEN** the user follows the setup commands
- **THEN** root fetches an exact version into a root-owned directory, verifies registry integrity and signatures, and runs setup from that copy

### Requirement: Factory control files are root-owned
The configuration, service definitions and factory code MUST be writable by root only. The agent and validation sandboxes SHALL deny writes to them, to the env source folders and to other tasks' state.

#### Scenario: A session of the user edits the config
- **WHEN** a process of the factory's user writes `/etc/canonkit-factory/factory.json`
- **THEN** the write fails

#### Scenario: Agent edits an env source
- **WHEN** a task writes into an env source working copy
- **THEN** the write is denied

### Requirement: Weaker isolation is explicit
Setup, `doctor` and every `run` MUST refuse, with or without any flag, a user in `docker`, `lxd`, `incus-admin` or `disk`, access to a non-rootless Docker socket, a Docker TCP listener, and `sudo` without a password. Setup MUST also refuse `NOPASSWD`, `!authenticate` and an unlimited or global sudo timestamp. A user with `sudo`, `wheel`, `admin` or Windows interop SHALL need `--allow-weak-isolation`.

#### Scenario: Own user with sudo
- **WHEN** setup runs for a user in `sudo` without the flag
- **THEN** it refuses and says what the flag gives up

#### Scenario: Docker group
- **WHEN** setup runs with the flag for a user in `docker`
- **THEN** it refuses

#### Scenario: Passwordless sudo
- **WHEN** the user's effective sudo rules hold `NOPASSWD`
- **THEN** setup refuses before installing anything

#### Scenario: Rootful socket or TCP listener
- **WHEN** the user can open a rootful Docker socket, or a daemon listens on TCP
- **THEN** setup and `run` refuse

#### Scenario: Old session
- **WHEN** `run` starts in a session that still holds the `docker` group
- **THEN** it refuses

#### Scenario: Interop
- **WHEN** `doctor` or `run` finds Windows interop enabled
- **THEN** it says the broker key is protected from the sandboxed agent only

### Requirement: Factory runs ignore user settings and hooks
A factory run MUST NOT load the user's or a project's Claude settings, plugins or hooks. The factory's Claude folder MUST NOT be readable or writable from a sandbox.

#### Scenario: Project permissions
- **WHEN** a clone's settings allow a network domain
- **THEN** a task cannot reach it

#### Scenario: Factory sign-in
- **WHEN** a task reads the factory's Claude folder
- **THEN** the read is denied

#### Scenario: User allow entry
- **WHEN** the user's settings allow reading a folder outside the worktree
- **THEN** a task cannot read it

#### Scenario: Project hook
- **WHEN** a clone's settings register a hook
- **THEN** it does not fire

### Requirement: Only listed development env files enter a clone
The factory SHALL copy only the files the project lists, without following a symlink on either side. It MUST refuse a path that leaves its root, a tracked or non-regular destination, a file Git does not ignore and a file the secret scan flags.

#### Scenario: Path outside the working copy
- **WHEN** a project lists `../other/.env`
- **THEN** the task stops and nothing is copied

#### Scenario: Symlinked parent in the worktree
- **WHEN** a folder above a destination is a symlink
- **THEN** nothing is written or deleted through it

#### Scenario: Secret in a listed file
- **WHEN** a listed file matches the secret scan, quoted or not
- **THEN** the task stops and nothing is copied

#### Scenario: Symlink in the source
- **WHEN** a listed source file or a folder above it is a symlink
- **THEN** the task stops and nothing is copied

### Requirement: Env values do not leave the task
Listed files MUST NOT be committed or pushed, and their values MUST NOT appear in the diff or in any outgoing text or log. A `setup` with network SHALL run without the copies, unless the project declares that its `setup` needs them.

#### Scenario: Un-ignored file
- **WHEN** a task removes a listed file from `.gitignore`
- **THEN** the file is still not staged or pushed

#### Scenario: Value in the PR body
- **WHEN** a PR body holds a value from a copied file
- **THEN** it is not published

#### Scenario: Networked setup on a rework
- **WHEN** a branch holds factory commits
- **THEN** its `setup` runs without network

### Requirement: Copies are deleted when the task stops
The factory SHALL delete the listed copies at every task exit, before any quarantine move, and sweep leftovers at round start.

#### Scenario: Blocked task retried
- **WHEN** a blocked task's worktree is quarantined
- **THEN** no listed file is in it

### Requirement: Upgrades switch as one and can be undone
Setup SHALL take the round lock, switch code, broker and control files together and keep the previous set.

#### Scenario: Setup during a round
- **WHEN** setup runs while a round holds the lock
- **THEN** nothing changes under that round

#### Scenario: Rollback
- **WHEN** `setup --rollback` runs
- **THEN** the previous code, broker and control files are active

### Requirement: Unattended runs are observable
Every run, including a refused one, SHALL record its time, outcome and reason, and `status` SHALL say when the last successful round is stale.

#### Scenario: Refused run
- **WHEN** a timer run is refused
- **THEN** `status` shows the reason

### Requirement: The orchestrator owns local services
The agent and validation sandboxes MUST NOT reach any Docker socket. Services SHALL run on a verified rootless daemon, from a root-owned definition, with their own volumes and ports on 127.0.0.1, and be removed with their volumes when the task ends. Validation SHALL reach only the listed ports.

#### Scenario: Agent tries the rootless socket
- **WHEN** a task connects to the user's Docker socket
- **THEN** the connection is denied

#### Scenario: Compose file in a clone
- **WHEN** a clone holds a `docker-compose.yml`
- **THEN** the factory does not run it

#### Scenario: Unsafe definition
- **WHEN** a definition uses anything outside the allow list, such as a bind mount, an added capability or host network
- **THEN** the task stops and nothing starts

#### Scenario: Unhealthy service
- **WHEN** a service does not become healthy in time
- **THEN** no agent is called and no attempt is counted

#### Scenario: Leftovers after a kill or reboot
- **WHEN** a round starts and labelled containers or volumes remain
- **THEN** they are removed and unlabelled ones are not touched

#### Scenario: Daemon is not rootless
- **WHEN** the configured daemon is not rootless
- **THEN** no service starts

#### Scenario: Validation network setting
- **WHEN** a project sets `validation_network`
- **THEN** the configuration is refused

#### Scenario: Unlisted port
- **WHEN** a validation connects to a host port that is not listed
- **THEN** the connection fails

### Requirement: Unsupported platforms say so
On a platform other than Linux or WSL every factory verb SHALL fail with the reason and change nothing.

#### Scenario: Windows
- **WHEN** `canonkit factory run` runs on native Windows
- **THEN** it exits non-zero and says Linux or WSL is required
