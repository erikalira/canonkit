# Spec Delta

## Purpose

Lets the factory read and publish on allow-listed GitHub repositories as a GitHub App, without the factory or the agent ever holding a credential.

## ADDED Requirements

### Requirement: Credentials stay in the broker
The broker MUST NOT send the private key, a JWT or an installation token to a client, a log, a process argument or an error message.

#### Scenario: Errors and audit
- **WHEN** GitHub rejects a request or git fails
- **THEN** the reply and the audit line contain no token, JWT or key material

### Requirement: Tokens are scoped and renewed
Each token SHALL name one repository and the minimum permissions of the operation, and SHALL be renewed before it expires.

#### Scenario: Expiry
- **WHEN** a cached token is within 5 minutes of expiry
- **THEN** a new one is minted

### Requirement: Only allow-listed repositories
The broker SHALL refuse every operation on a repository outside its root-owned policy.

#### Scenario: Unlisted repository
- **WHEN** a client asks to read or write an unlisted repository, or spells the owner or path to escape the list
- **THEN** the request is refused and audited, and no token is minted

### Requirement: Writes are limited to the factory's own work
The broker SHALL push only fast-forwards to `claude/factory/*` branches and SHALL change only pull requests the App opened from them.

#### Scenario: Forbidden writes
- **WHEN** a request targets the default or another branch, rewrites history, carries a tag, touches `.github/` or a protected path in any commit, or names someone else's pull request
- **THEN** it is refused

#### Scenario: No merge or administration
- **WHEN** a client sends an operation that is not in the fixed list
- **THEN** it is refused

### Requirement: Writes are off until enabled
The broker SHALL write only when global dry-run is off and the repository has `write` and `workflows_reviewed` true.

#### Scenario: Fresh install
- **WHEN** a push arrives right after setup
- **THEN** it is validated, audited and not sent

### Requirement: No fallback to personal credentials
The factory MUST stop when the broker is unavailable and MUST NOT run `gh` or use a personal credential.

#### Scenario: Broker down
- **WHEN** the socket is missing
- **THEN** the round fails with a clear message and nothing is published

### Requirement: Existing factory behavior is preserved
The factory SHALL keep its command line, schedule, task states, resume and duplicate avoidance.

#### Scenario: Open pull request exists
- **WHEN** a pull request already exists for a task branch
- **THEN** no second branch or pull request is created
