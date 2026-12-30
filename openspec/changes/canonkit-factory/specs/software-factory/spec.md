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
- **THEN** it changes nothing outside the user's own folders and prints the next command

### Requirement: The factory cannot change its own gates
For the canonkit repository, the broker SHALL refuse a push that touches the factory, hooks, agents, skills, scripts, CLI code or package manifests, whatever the configuration says.

#### Scenario: canonkit as a target
- **WHEN** a factory task branch of canonkit changes `factory/`, `bin/`, `hooks/` or `package.json`
- **THEN** the push is refused

#### Scenario: Another repository
- **WHEN** another repository changes its own `src/factory/`
- **THEN** this rule does not refuse it

### Requirement: Root installs from a source only root can write
The documented setup MUST NOT have root copy or run files from a path a non-root user can write.

#### Scenario: Install source
- **WHEN** the user follows the setup commands
- **THEN** root fetches an exact version into a root-owned directory, verifies registry integrity and signatures, and runs setup from that copy

### Requirement: Sandboxed steps cannot write factory control files
The agent and validation sandboxes SHALL deny writes to the configuration, the factory code and other tasks' state.

#### Scenario: Agent edits the config
- **WHEN** a task tries to write `~/.canonkit/factory.json`
- **THEN** the write is denied

### Requirement: Unsupported platforms say so
On a platform other than Linux or WSL every factory verb SHALL fail with the reason and change nothing.

#### Scenario: Windows
- **WHEN** `canonkit factory run` runs on native Windows
- **THEN** it exits non-zero and says Linux or WSL is required
