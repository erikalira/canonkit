# Spec Delta

## Purpose

Lets a user opt in, at install time, to running a fixed set of read-only GitHub CLI commands without per-call approval, with the rules fully removable.

## ADDED Requirements

### Requirement: Off unless chosen
Install MUST NOT add a `gh` allow rule unless the user picks it in the customize review.

#### Scenario: Unattended and recommended installs
- **WHEN** install runs with `--recommended`, `--yes`, without a terminal or as a dry run
- **THEN** `permissions.allow` is unchanged

### Requirement: Only exact read-only rules
When chosen, install SHALL add only `Bash(gh pr view *)`, `Bash(gh pr list *)`, `Bash(gh pr checks *)`, `Bash(gh run view *)` and `Bash(gh run list *)` to user settings.

#### Scenario: Chosen
- **WHEN** the user accepts
- **THEN** exactly those rules are appended to user settings, no `Bash(gh *)` or `Bash(gh api *)`, and project settings are untouched

### Requirement: Rules are owned and reversible
The install receipt SHALL record the rules install appended, and uninstall SHALL remove only those.

#### Scenario: User rule preserved
- **WHEN** one of the rules existed before install, then uninstall runs
- **THEN** that rule remains and the appended ones are removed

### Requirement: Doctor recognizes owned rules
Doctor SHALL NOT count owned `gh` rules as saved or redundant approvals, and SHALL still count every other rule.

#### Scenario: Forged receipt
- **WHEN** a receipt claims ownership of a rule outside the five constants
- **THEN** doctor still counts that rule
