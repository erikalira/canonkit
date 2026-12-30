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

Python 3 standard library only; RS256 by `openssl dgst -sha256 -sign`. The service unit is hardened (`NoNewPrivileges`, `ProtectSystem=strict`, `ProtectHome=true`, `PrivateTmp`, no capabilities). The broker is one file (`factory_broker.py`), run with `python3 -I`. The client is `broker/factory-gh` (Python), which only speaks the socket.

## Protocol

One JSON request line per connection, one JSON reply line, size-limited; `push` sends a git pack after the request and `fetch` returns one after the reply, both length-prefixed (`pack_bytes`). Unknown operation, unknown field or wrong type: refuse.

A pack, not a bundle: it carries objects only, so no client-chosen ref name ever reaches git. The broker reads a pushed pack with `index-pack --strict` in a throwaway quarantine repository that borrows the mirror's objects, and deletes it afterwards. `fetch` takes the commits the factory already has (`haves`) and returns the branch map plus only the missing objects.

Reads: `ping` (global dry-run and which listed repositories are writable), `repo` (default branch), `file` (one path at a ref), `branches` (all, or one by name), `commits`, `issues`, `prs` (open, or all states for a head; forks excluded), `pr` (state, draft, mergeable, reviews, comments, checks), `checks` (check runs and statuses of a sha), `job_log` (tail, redacted), `fetch` (so private repos work without credentials in the factory).

Writes: `push`, `pr_create`, `pr_update` (title, body, to draft), `pr_comment`. Converting to draft has no REST endpoint: it is one fixed GraphQL mutation where only the node id varies.

GitHub answers job logs with a redirect to a signed URL on another host. The broker follows that one redirect, same scheme only, with no `Authorization` header.

Not offered: merge, approve, review, delete, force, tags, releases, settings, protection, secrets, variables, workflow dispatch, generic API or git passthrough.

## Policy

```json
{"app_id":6456636,"installation_id":199175138,"owner":"erikalira","dry_run":true,
 "repos":{"futlens":{"write":false,"workflows_reviewed":false,"protected_paths":[]}}}
```

A repository outside `repos` is refused for reads and writes. Setup generates the list from `config.json` with `write:false`; the user enables each one. `write` requires `workflows_reviewed:true`.

## Write rules (checked by the broker)

- `push`: branch fully matches `claude/factory/[A-Za-z0-9][A-Za-z0-9._-]{0,100}` (no `..`, no `.lock`), is not the default branch and has no open PR authored by someone else; git runs with hooks off and no global/system config; the sha must be a commit, a descendant of the remote branch tip when the branch exists, and related to the default branch; never `+` or `--force`; at most 50 new commits, 8000 new objects, 10 MiB per blob, 50 MiB per pack.
- Current workflows: the tip's `.github` must equal the **current** default tip's, so an old, already reviewed workflow cannot be brought back to run with secrets. Refused with its own code (`stale_base`, client exit 6). The factory then records the refused commit as its own (`unpushed`), and the next attempt merges the default branch, revalidates and pushes both commits.
- Protected state: for the tip and **every** new commit, the entries for `.github`, `.claude`, `.codex`, `.agents`, `.husky`, `.githooks`, `.canonkit`, `AGENTS.md`, `CLAUDE.md`, `.gitmodules`, `.gitattributes`, `.mcp.json` (all at any depth, any case), `protected_paths` and gitlinks (submodules) must be identical to those of a merge-base of that commit with the default branch, i.e. to reviewed content. This covers ordinary commits, a change undone later, and merges (including one that silently keeps the old side). A new branch need not contain the current default tip: main moves while the agent runs. Consequence: if the owner commits to a protected path on a factory branch, further factory pushes to it are refused.
- `pr_create`: head is a factory branch, base is the default branch, one open PR per head (returns the existing one).
- `pr_update`, `pr_comment`: only PRs whose head is a factory branch in the same repository and whose author is the App.
- `dry_run`: every check runs, the audit records `would`, nothing is written. The client exits 3; the factory holds the task until `--retry`.
- Writes are audited as `attempt` before anything happens; if the audit cannot be written, nothing is.
- A policy refusal is its own error code: the factory blocks the task instead of retrying it. This and the dry-run hold apply to the push and to PR creation and draft conversion.
- `ping` carries a protocol version; the factory stops the round when it differs from its own.
- `pr` says whether the PR is the App's (`ours`). For any other PR the factory only tracks merge and close, and reports it as to be finished by hand.
- `fetch` removes vanished refs before writing new ones (`x` and `x/y` cannot coexist).
- Each connection has an overall 900 s deadline; the unit sets `MemoryMax` and `TasksMax`. Audit values are redacted one by one before serialization. `check` fails on extra App permissions too.

## Tokens

`POST /app/installations/{id}/access_tokens` with `repositories:[repo]` and the minimum permissions per operation: reads `contents, pull_requests, issues, actions, checks, statuses: read`; push `contents: write`; PR writes `pull_requests: write, contents: read`. Never `workflows`, `administration`, `secrets`. JWT `iat` now-60s, `exp` at most 9 minutes. Cached in memory by (repo, permissions), renewed 5 minutes before expiry and once on a 401. Tokens reach git through the environment, never argv, never the reply, never a log. Only `api.github.com` and `github.com`; redirects are not followed with the token.

## Factory changes

Every `gh` call and authenticated git remote goes through the client. Clones are `git init` plus `fetch`. If the broker is unreachable the run stops; there is no fallback. The factory sets `GH_CONFIG_DIR=/nonexistent`, `GIT_ALLOW_PROTOCOL=file` (its own git never touches the network) and unsets `GH_TOKEN`, `GITHUB_TOKEN`, `SSH_AUTH_SOCK`. The agent sandbox additionally denies the broker socket, `/etc` and `/var/lib` directories, the Docker sockets, `/run/user`, `/run/WSL` (Windows interop), any `*.pem`, all Unix sockets, and `sudo`/`su`/`pkexec`/`wsl.exe`. PR dedup, state resume and `/factory rework` keep working; the App is now the PR author, so the owner can also use "request changes", and only the owner's text is obeyed. PRs the factory opened earlier with the owner's login cannot be updated by the App.

## Verification

`tests/run.sh` uses a fake client. `tests/test_broker.py` runs the real client and broker against a fake GitHub API, local bare remotes and a throwaway key, over an in-memory connection; one test uses a real Unix socket and is skipped where `AF_UNIX` is forbidden.

## Server side

With the App as author, a ruleset on the default branch that requires one approval makes the owner's approval mandatory: the App cannot approve its own PR. The documentation recommends it, with stale approvals dismissed and approval of the last push required, without bypass for the App. Availability on private repositories depends on the plan.

## CI risk

A same-repository branch pushed by the App runs workflows with secrets before anyone reviews the code. `broker-audit-workflows` lists, per repository, workflows triggered by `push` or `pull_request*` that use `secrets`, `id-token: write`, write permissions or self-hosted runners. `workflows_reviewed` is set by the user after reading it.

## Limits to document

Anyone who is root defeats this: `sudo`, the `docker` group, and on WSL `wsl.exe -u root` through Windows interop, which needs no password. Setup refuses a factory user that is root or in `sudo`, `wheel`, `admin`, `docker`, `lxd`, `incus-admin` or `disk`, and refuses while a `WSLInterop` binfmt entry exists, unless `--allow-weak-isolation` is given; disabling interop or using a dedicated distribution closes the latter. `NOPASSWD` rules only warn. Setup runs as root from a reviewed, root-owned copy of `broker/` and `config.json`, never from the working tree. The factory's own folder is a protected path of `canonkit`, so the factory cannot change itself. As checked on 2026-12-29 the owner's user is in both `sudo` and `docker`: until the factory runs as a user outside those groups, the boundary holds against the sandboxed agent, not against arbitrary code running as that user (user or project hooks). Code outside the sandbox can also use the socket directly, skipping the factory's own checks (secret scan, weakened tests); it stays limited by the policy. The factory still runs as the owner's user, so protection of *other* personal files from the agent is still Claude Code's sandbox.

## Rollback

Restore the previous factory scripts, `systemctl disable --now factory-broker.socket`, remove the installed files; revoke by deleting the key in the App settings or suspending the installation.
