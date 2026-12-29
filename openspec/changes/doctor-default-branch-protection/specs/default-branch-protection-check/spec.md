# Spec Delta

## Purpose

Tells the user, on request and without writing anything, whether the default branch on GitHub requires a pull request and blocks force pushes and deletion.

## ADDED Requirements

### Requirement: The check is opt-in
Doctor MUST NOT run `gh` or use the network unless `--github` is given.

#### Scenario: Default doctor
- **WHEN** `canonkit doctor` runs without the flag
- **THEN** no `gh` command is started and no branch protection row appears

### Requirement: The check only reads
Every request SHALL be a GET, and canonkit MUST NOT create, change or delete any rule or setting.

#### Scenario: Requests made
- **WHEN** `canonkit doctor --github` runs, whatever it finds
- **THEN** every recorded `gh` invocation is an `api` call with method GET to github.com

### Requirement: The default branch and host are detected
The check SHALL use the default branch reported by the repository of the `origin` remote, and SHALL contact only github.com.

#### Scenario: Default branch is not main
- **WHEN** the repository's default branch is `release/stable`
- **THEN** the rules are read for that branch, URL-encoded, and the row names it

#### Scenario: Unsupported host or remote
- **WHEN** `origin` is on another host, is missing, or does not parse to an owner and repository
- **THEN** no `gh` command is started and the row says "not verified" with the reason

### Requirement: Both protection mechanisms count
A rule SHALL be present when either an active ruleset or classic branch protection provides it.

#### Scenario: Ruleset only
- **WHEN** rulesets provide all three rules, `protected` is false and the login cannot bypass them
- **THEN** the row is `OK`

#### Scenario: Rule present but bypassable or unknown
- **WHEN** all three rules are present and the login can bypass one, or bypass cannot be read
- **THEN** the row is `WARN` and says which

#### Scenario: Partial data
- **WHEN** a response lacks `protected` or `enabled`, or the first page of rules is full without the rule
- **THEN** that rule is "not verified"

#### Scenario: Mixed sources
- **WHEN** a ruleset requires a pull request, classic protection blocks force pushes and deletion, and neither can be bypassed
- **THEN** the row is `OK`

#### Scenario: Hostile PATH and remote
- **WHEN** `node_modules/.bin` holds a `gh`, or the `origin` URL contains a token
- **THEN** that `gh` is not run and the token appears nowhere in the output

### Requirement: Not verified is never reported as missing
A rule SHALL be reported missing only when both mechanisms were read successfully and neither provides it.

#### Scenario: Cannot read
- **WHEN** `gh` is absent, not logged in, offline, timed out, or returns 403, 404 or an unexpected body
- **THEN** the affected rules are "not verified", with no "missing" and no "unprotected" wording

#### Scenario: Classic protection without admin
- **WHEN** `protected` is true, reading the protection fails, and rulesets provide none of the rules
- **THEN** the three rules are "not verified"

#### Scenario: Truly unprotected
- **WHEN** the rules list is empty and `protected` is false
- **THEN** the row is `WARN` and names the three missing rules

### Requirement: Consequences are stated
When a rule is missing the report SHALL say what to set and that it will also apply to the user. When a present rule can be bypassed the report SHALL say so.

#### Scenario: Missing rule advice
- **WHEN** a rule is missing
- **THEN** the output recommends a pull request requirement with zero approvals and says direct pushes by the user will be refused

#### Scenario: Admin bypass
- **WHEN** classic protection provides the rules with `enforce_admins` disabled
- **THEN** the row says administrators can bypass them

### Requirement: The check never fails doctor
The row SHALL be `OK` or `WARN` and MUST NOT change the exit code.

#### Scenario: Exit code
- **WHEN** all three rules are missing and no other check fails
- **THEN** doctor exits 0
