# Design

## Context

`prototipo-fabrica/` is a Bash+jq orchestrator plus a Python stdlib broker. Its own change (`github-app-broker`) defines the broker's behavior and was reviewed. canonkit itself is one of the factory's targets.

## Decisions

1. **Move, then change what this design names.** `run.sh`, `scripts/`, `broker/`, `prompt.md` and tests move to `factory/` without a rewrite. `canonkit factory <verb>` runs them with fixed arguments; `run` keeps `--dry-run`, `--project` and `--workers` and the prototype's exit codes. App id, installation id and owner, hardcoded in `setup.sh` today, come from `factory.json`. The changes on top of the move are decisions 4 to 6d, including new keys in the config schema, which rejects unknown keys today.
2. **Data outside code.** Control files (`factory.json`, service definitions) live in `/etc/canonkit-factory/`; state, clones and logs in `~/.local/state/canonkit-factory/`. The package ships an example config only. `FACTORY_*` overrides are not honored from the CLI.
3. **A run uses a root-owned versioned copy** of the factory code, never a working tree or the package cache, so no session of the user can edit it. `factory run` refuses an `npx` cache or an unpinned version.
3a. **Upgrade and rollback cover code, broker and control files together.** Setup takes the round lock, so nothing changes under a running round, installs the new version beside the previous one and switches to it atomically. It keeps the previous code, broker and control files, and `setup --rollback` restores all three: the config schema rejects unknown keys, so they cannot be mixed. The round lock lives in a root-owned location. Rollback never loosens the broker policy: for `write`, `dry_run` and protected paths the stricter value stays. The timer runs the root-owned copy directly, not the npm CLI.
4. **The factory cannot loosen its own gates.** For the canonkit repository only, the broker protects, anchored at the repository root and whatever the configuration says: `factory/**`, `bin/**`, `hooks/**`, `agents/**`, `skills/**`, `scripts/**`, `package.json` and the lockfile. The configured protected paths add to this list. Other repositories' `factory/` folders are not affected.
5. **Root stays explicit, from a source non-root users cannot write.** Root never copies or runs anything from a path a non-root user can write. The documented commands fetch an exact version into a new root-owned directory, with a root-owned cache and `--ignore-scripts`, and verify registry integrity and signatures; the user reviews that copy and runs setup from it. Checksums printed by the source package prove nothing and are not used. Root also installs the control files: it first copies the draft into a root-only folder, and the user reviews and installs that copy. Changing them takes the same `sudo` step. Prerequisite: a root-owned system Node and npm, used for the fetch and the signature check; root never runs the user's Node. That npm runs with a clean environment, no user `.npmrc`, an explicit registry and a root-only working directory. The control-file draft is the one thing root reads from a user-writable path: a symlinked draft is refused, and nothing is used before the user reviews the root-only copy.
5a. **Factory sandboxes deny writes** by the agent and validation steps to the control files, the factory's code, the env source folders and other tasks' state, explicitly and with a test. Each denied path must exist.
6. **The factory may run as the maintainer's own user** (maintainer decision, 2026-12-29), so that it can use the local development environment. A separate factory user stays supported and is the stronger setup. For either:
   - Setup, `doctor` and every `run` refuse a user in `docker`, `lxd`, `incus-admin` or `disk`, looking at the live process groups too; access to any non-rootless Docker socket, including the snap daemon's; a Docker TCP listener on 2375 or 2376; and `sudo -n true` succeeding. Setup, as root, also refuses `NOPASSWD`, `!authenticate` and an unlimited or global sudo timestamp in the effective rules (`sudo -l -U`); `run` cannot read those rules and does not claim to. No flag overrides any of these.
   - `sudo`, `wheel`, `admin` and Windows interop need `--allow-weak-isolation`.
   - Interop stays enabled for the maintainer (their decision). With it, `wsl.exe -u root` gives root without a password, so the group and sudo rules are no barrier to code outside the sandbox: the broker key is protected from the sandboxed agent only. `doctor` and `run` say so.
   - The uninstaller stays in the root-owned copy, so removing the command later strands nothing. canonkit must be installed for the factory's runs so the agents load.
6a. **Factory runs load only the factory's own user source, and no hooks.** The maintainer's user settings and every project source are excluded, and auto memory is off (`autoMemoryEnabled: false`). They use their own `CLAUDE_CONFIG_DIR`, `~/.local/state/canonkit-factory/claude/`, and `disableAllHooks`, so no `allowRead`, `allowWrite`, `allowedDomains`, `excludedCommands`, permission, plugin or hook from the user or the clone applies. That folder holds a real Claude sign-in: agent and validation sandboxes can neither read nor write it, ordinary sessions of the user must not have it in a write allow list, and `run` refuses settings, CLAUDE.md or agents in it that differ from a root-owned reference. These behaviors are confirmed on the installed Claude Code version before release (task 1.3); if one does not hold, the own-user mode is not shipped.
6b. **Development env files are copied into clones.** `factory.json` names, per project, a source working copy of the same repository and a list of relative paths, plus values that override them (the factory's service ports and databases).
   - Source and destination are resolved without following symlinks on any component and must stay beneath their roots; a destination that exists as a tracked or non-regular file is refused; copies are mode 0600. The file must be ignored by Git in the destination worktree.
   - Each file passes the existing secret scan first, extended to unquoted `NAME=value` assignments, which the scan misses today; a hit refuses the task. This checks the maintainer's statement that the files hold development values only; it is pattern-based, not proof.
   - Copies are made after `setup`, and deleted before any `setup` that has network. A branch that already holds factory commits always gets an offline `setup`. A project whose `setup` needs env values says so explicitly in its config.
   - Listed paths are never staged or pushed, whatever `.gitignore` says. The diff and every outgoing text (PR title and body, commit message, comments, logs, reports, agent feedback) are searched for the literal values of the copied files. Values under 8 characters, booleans, numbers and local URLs without credentials are not searched.
   - Every service endpoint a project uses has an override pointing at the factory's service, so no copied value leads to the maintainer's development services.
   - Copies are deleted at every task exit, including blocked, `ready_to_commit` and signals, before any quarantine move, and by a sweep at round start.
6c. **Local services run on rootless Docker, started by the orchestrator** (maintainer decision).
   - The definition is a control file (decision 2), checked in its rendered form against an allow list: images pinned by digest, named volumes without `driver_opts`, ports on 127.0.0.1, a healthcheck, memory and process limits, `environment` and `command`. No bind mount, `build`, `env_file`, external volume or network, `devices`, `cap_add`, `privileged`, `pid`, `ipc`, host network, `container_name` or `restart`. A compose file from a clone is never run.
   - The factory has its own instances, volumes and ports, never the maintainer's development database, and uses a non-superuser database role. Two projects cannot declare the same port.
   - The orchestrator sets the rootless socket and its own `DOCKER_CONFIG` explicitly and verifies that the daemon is rootless. Each task gets a fixed compose project name and factory labels, a bounded health wait and `down -v` on exit and signal. At round start, after the round lock, leftovers are swept by label, volumes included. The factory never prunes and never touches unlabelled resources, since the maintainer may share the daemon.
   - A service that is down or unhealthy, a busy port or a missing image is an infrastructure failure: no agent call, no attempt counted, no rework. Service logs are captured before `down -v`, redacted and searched like other outgoing text.
   - The agent and validation sandboxes never get a Docker socket: whoever holds a rootless daemon's socket can mount the user's home into a container. Commands that drive Docker themselves (Testcontainers, `docker compose` inside a validation) are not supported.
6d. **Validation reaches only the listed service ports,** through a relay over a bind-mounted Unix socket, to ports verified as published by the task's own containers. The agent's sandbox reaches no service; it sees validation results. The `validation_network` setting is removed and refused: it would give agent-written code the env copies, the internet and the host's `localhost`. If the relay test (task 1.2) fails, services are unsupported; there is no `--share-net` fallback.
6e. **Unattended runs use a systemd user service and timer with linger;** cron is not supported. No run happens while the WSL VM is stopped. Setup prints and `doctor` checks the prerequisites: `uidmap`, rootless Docker, linger. Every run, a refusal included, records time, outcome and reason; `status` and `doctor` show the last successful round and say when it is stale.
7. **Versions.** The broker reports a protocol version; `factory run` stops on a mismatch and says to run setup again.
8. **Platform.** Linux and WSL. Elsewhere every verb exits non-zero with the reason. Factory tests run only on the Linux CI jobs; the rest of the matrix is unchanged.

The read-deny list is rebuilt for the new layout (the prototype derives it from its folder's siblings) and covers all of `/mnt`, `~/.canonkit` and the env source working copies.

Decision 6 replaces the group and `NOPASSWD` rules of `github-app-broker`; that change is amended when it moves to the root `openspec/` (task 2.4).

## Alternatives

- A separate private repository: smaller canonkit and no self-target risk, but a second release to keep in step with the agents. The architect recommended it before this decision; the maintainer chose the command.
- Part of `canonkit install`: rejected, it needs root and publishes unattended.
- The user starts services and the factory only relays the port: smaller, and recommended by the architect, since no configured validation needs a service today. The maintainer chose orchestrator-managed services.
- A dedicated WSL distribution or disabled interop: stronger, not chosen.

## Risks

- Package grows with Linux-only Bash and Python.
- Excluding project sources drops project specialists, skills (OpenSpec, Graphify), rules and CLAUDE.md loading from factory runs. `prompt.md` still tells the agent to read AGENTS.md and CLAUDE.md as files.
- `doctor` right after a `sudo` step refuses because of the cached credential; `sudo -k` clears it.
- Prototype state is not moved (worktrees hold absolute paths): finish open tasks, then start fresh.
- The published `config.json` stays in git history.

Accepted by running as the maintainer's own user:

- A sandbox escape reaches everything that user has and, with interop or sudo, the broker key.
- The agent reads the development values, so they reach the model API and possibly transcripts. Literal-value search does not catch encoded or split values.
- A rootful Docker daemon left installed is one `sudo` or `wsl.exe -u root` away.
- Dependencies fetched by a networked `setup` can send out repository code, and that `setup` reaches the host's `localhost`.
- A service container has its own network: SQL that runs commands can get around a validation without internet.

Leaving the `docker` group affects the maintainer's own stack: its containers and volumes do not move to rootless. The data needs a dump and restore, or the stack stays on the rootful daemon behind `sudo`.

First use: one project, one worker, no schedule.

## Open questions

- Does the relay of decision 6d work inside the validation sandbox? Not tested (task 1.2).

## Rollback

Do not run `factory setup`. After it: `setup --rollback` for the previous version (decision 3a), or `setup --uninstall` with `sudo`, which also removes the timer and the factory's containers and volumes. Linger, the rootless daemon, images and group membership are the user's to undo; uninstall lists them. The command can be removed in a later release with no effect on the rest of canonkit.
