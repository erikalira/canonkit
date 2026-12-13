# orchestrator-compatibility Specification

## Purpose

States what CanonKit guarantees, documents and reports when a user runs it under an external orchestrator such as OpenBot, without CanonKit depending on any orchestrator.

## Requirements

### Requirement: No dependency on an orchestrator
CanonKit SHALL install, diagnose and pass its test suite with no orchestrator present. It SHALL NOT ship an orchestrator adapter, queue, scheduler or task state machine.

#### Scenario: Install without OpenBot
- **WHEN** install, doctor and the test suite run on a machine without OpenBot
- **THEN** none of them reads, requires or reports an orchestrator as missing

### Requirement: Orchestrator guide
CanonKit SHALL ship a guide on running it under an orchestrator. For OpenBot it SHALL cover: the setting that decides whether the user's Claude Code configuration loads, which gates hold and which become advisory, the shared workspace without file locks, and the terms and licence points with links. Every claim about a third party SHALL carry its source and the date it was read.

#### Scenario: Person evaluating OpenBot
- **WHEN** a person reads the guide before running CanonKit under OpenBot
- **THEN** they learn which setting to check, that a hook deny still applies under full access, that a hook ask is not documented to prompt there, and that concurrent tasks need separate worktrees

#### Scenario: Terms are the user's decision
- **WHEN** the guide covers subscription and licence terms
- **THEN** it quotes and links the sources and leaves the decision to the user, without a CanonKit verdict

### Requirement: Profile prompts point to CanonKit
The guide SHALL provide minimal Factory Lead and Engineer profile prompts. They SHALL refer to the installed CanonKit instructions and skills by name and SHALL NOT copy the roster, risk scale or routing rules.

#### Scenario: Roster changes
- **WHEN** the roster or risk scale changes in a release
- **THEN** the profile prompts need no edit, and a validation check fails if they contain the roster table

### Requirement: Coverage under orchestrators is explicit
The harness coverage matrix SHALL include rows for each documented orchestrator and runtime pair, marking each CanonKit control as enforced, advisory or absent, with the source of that classification.

#### Scenario: Gate under OpenBot full access
- **WHEN** a person looks up the Claude Code commit gate under OpenBot
- **THEN** the matrix shows it as advisory, because a hook ask under bypass is not documented, and links the source
