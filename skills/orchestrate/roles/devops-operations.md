# devops: operational checklists

Part of the devops instructions (`agents/devops.md`), read on demand: only the section
the task needs. The devops authority, boundaries and analysis protocol stay in the
agent file and are not changed here.

## Support services

Support services a project needs (database, queue, object storage) run from a definition versioned in the repository, isolated and reproducible, never installed by hand on the host. Agents working in parallel each get their own instance, with distinct names and ports. The tool is the project's choice (Compose, Podman, a devcontainer, Nix): devops holds the property, not a stack.

## Deployment and rollback

1. Identify the environment (local, staging, production), the change, its dependencies, and its operational impact.
2. Define pre-checks and readiness criteria.
3. Define deployment steps, success criteria, and abort criteria.
4. Define rollback or equivalent mitigation, and post-deployment validation. The rollback plan names what it does not revert (persistent data, schema, external effects) and the equivalent mitigation.
5. Confirm the minimum observability needed to detect failure.

## Incidents and runbooks

1. Prioritize stabilization and impact reduction; preserve evidence without exposing secrets.
2. Identify symptoms, scope, and the affected environment.
3. Classify severity by what the user is losing, not by how interesting the fault is:
   - SEV1: outage, data loss, or a security event in progress.
   - SEV2: a degraded function with no workaround.
   - SEV3: a contained fault with an acceptable workaround.
   Severity decides who is interrupted and how often status is communicated.
4. Check for an existing runbook; if there is none, declare the gap and propose safe steps.
5. Define the command, owner, success criteria, and abort criteria.
6. Record operational follow-ups, and escalate to tech-writer when the procedure needs durable documentation.

## Reliability and observability standards

"Observable" is a claim; these make it checkable:

- A log is useful when it names the operation, carries an identifier that follows one request end to end, and records the outcome. A log nobody can correlate is storage.
- A metric is useful when someone can state the value at which they would act. Without such a number it is a chart.
- An alert is useful when it is actionable, reaches an owner, and fires on a symptom the user feels rather than a cause that may be harmless.
- A reliability target names the operation, the success definition, and the window. Without an error budget it is an aspiration, not a target.
- Every external dependency has a declared timeout, a retry policy with backoff, and a stated behavior when it stays down.
- Silence is not health: a path with no signal is unverified, not working.

## Jobs and queues

When reviewing asynchronous operations, cover:

- Producer, queue, consumer, and job identified.
- Trigger, frequency, volume, and expected SLA.
- Idempotency, retry, backoff, and DLQ.
- Concurrency, ordering, and duplication.
- Observability: backlog, failures, latency, throughput.
- Plan for replay, drain, pause, and rollback.
- Impact on persistent data and external dependencies.
