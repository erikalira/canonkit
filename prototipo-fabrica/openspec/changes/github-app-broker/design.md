# Design

## Facts

App id 6456636, installation id 199175138, owner `erikalira`, installed on all repositories. WSL Ubuntu. `python3` and `openssl` are system binaries; node and gh config live in the factory user's home.

## Trust model

The broker **does not trust its caller**. Anything that reaches the socket (orchestrator, a user hook, a malicious test) can only perform policy-checked operations. The key, the policy and the broker code are not writable or (for the key) readable by the factory user.

## Components

| Piece | Where | Owner / mode |
| --- | --- | --- |
| code | `/usr/local/lib/factory-broker/` (copied by setup, never run from the repo) | root, 0755 |
| policy | `/etc/factory-broker/policy.json` | root, 0644 |
| key | `/etc/factory-broker/app.pem` | factory-broker, 0400 |
| socket | `/run/factory-broker/broker.sock` (systemd socket unit) | factory-broker:factory-client, 0660 |
| state | `/var/lib/factory-broker/` (bare mirrors) | factory-broker, 0700 |
| audit | `/var/log/factory-broker/audit.jsonl` | factory-broker, 0640 |

Python 3 standard library only; RS256 by `openssl dgst -sha256 -sign`. The service unit is hardened (`NoNewPrivileges`, `ProtectSystem=strict`, `ProtectHome=true`, `PrivateTmp`, no capabilities). The client is `broker/factory-gh` (Python), which only speaks the socket.

## Protocol

One JSON request per connection, one JSON reply, size-limited; a push carries a git bundle after the JSON header, length-prefixed. Unknown operation, unknown field or wrong type: refuse.

Reads: `ping`, `repo` (default branch), `file` (one path at a ref), `branches`, `commits`, `issues`, `prs` (by head or state), `pr` (state, draft, mergeable, reviews, comments), `checks` (check runs and statuses of a sha), `job_log` (tail, redacted), `fetch` (bundle of the repo's branches, so private repos work without credentials in the factory).

Writes: `push`, `pr_create`, `pr_update` (title, body, to draft), `pr_comment`.

Not offered: merge, approve, review, delete, force, tags, releases, settings, protection, secrets, variables, workflow dispatch, generic API or git passthrough.

## Policy

```json
{"app_id":6456636,"installation_id":199175138,"owner":"erikalira","dry_run":true,
 "repos":{"futlens":{"write":false,"workflows_reviewed":false,"protected_paths":[]}}}
```

A repository outside `repos` is refused for reads and writes. Setup generates the list from `config.json` with `write:false`; the user enables each one. `write` requires `workflows_reviewed:true`.

## Write rules (checked by the broker)

- `push`: branch matches `^claude/factory/[A-Za-z0-9][A-Za-z0-9._-]{0,100}$`; the bundle is imported into the broker's mirror with `fsck`, hooks off and no global/system git config; the new commit must descend from the remote branch tip (or from the default branch for a new branch); never `+` or `--force`; refuses changes under `.github/`, and `protected_paths`, checked over every commit in the range, not only the end diff; refuses submodules; size and file limits.
- `pr_create`: head is a factory branch, base is the default branch, one open PR per head (returns the existing one).
- `pr_update`, `pr_comment`: only PRs whose head is a factory branch in the same repository and whose author is the App.
- `dry_run`: every check runs, the audit records `would`, nothing is written.

## Tokens

`POST /app/installations/{id}/access_tokens` with `repositories:[repo]` and the minimum permissions per operation: reads `contents, pull_requests, issues, actions, checks, statuses: read`; push `contents: write`; PR writes `pull_requests: write, contents: read`. Never `workflows`, `administration`, `secrets`. JWT `iat` now-60s, `exp` at most 9 minutes. Cached in memory by (repo, permissions), renewed 5 minutes before expiry and once on a 401. Tokens reach git through the environment, never argv, never the reply, never a log. Only `api.github.com` and `github.com`; redirects are not followed with the token.

## Factory changes

Every `gh` call and authenticated git remote goes through the client. Clones are updated from `fetch` bundles. If the broker is unreachable the run stops; there is no fallback. The factory exports `GH_CONFIG_DIR` to an empty directory and unsets `GH_TOKEN`, `GITHUB_TOKEN`, `SSH_AUTH_SOCK`. The agent sandbox additionally denies the socket directory and `/var/run/docker.sock`, and any `*.pem`. PR dedup, state resume and `/factory rework` keep working; the App is now the PR author, so the owner can also use "request changes", and only the owner's text is obeyed.

## Server side

With the App as author, a ruleset on the default branch that requires one approval makes the owner's approval mandatory: the App cannot approve its own PR. The documentation recommends it, without bypass for the App. Availability on private repositories depends on the plan.

## CI risk

A same-repository branch pushed by the App runs workflows with secrets before anyone reviews the code. `broker-audit-workflows` lists, per repository, workflows triggered by `push` or `pull_request*` that use `secrets`, `id-token: write`, write permissions or self-hosted runners. `workflows_reviewed` is set by the user after reading it.

## Limits to document

Anyone who is root defeats this: `sudo`, the `docker` group, and on WSL `wsl.exe -u root` through Windows interop, which needs no password. Setup detects and warns; disabling interop or using a dedicated distribution closes it. The factory still runs as the owner's user, so protection of *other* personal files from the agent is still Claude Code's sandbox.

## Rollback

Restore the previous factory scripts, `systemctl disable --now factory-broker.socket`, remove the installed files; revoke by deleting the key in the App settings or suspending the installation.
