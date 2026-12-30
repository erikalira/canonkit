# Design

## Context

`prototipo-fabrica/` is a Bash+jq orchestrator plus a Python stdlib broker. Its own change (`github-app-broker`) defines the broker's behavior and was reviewed. canonkit itself is one of the factory's targets.

## Decisions

1. **Move, do not rewrite.** `run.sh`, `scripts/`, `broker/`, `prompt.md` and tests move to `factory/`. `canonkit factory <verb>` runs them with fixed arguments; `run` keeps `--dry-run`, `--project` and `--workers` and the prototype's exit codes. App id, installation id and owner, hardcoded in `setup.sh` today, come from `factory.json`.
2. **Data outside code.** Config in `~/.canonkit/factory.json`; state, clones and logs in `~/.local/state/canonkit-factory/`. The package ships an example config only. `FACTORY_*` overrides are not honored from the CLI.
3. **A run uses a versioned copy** that `setup` places in the factory user's folder, never a working tree or the package cache, so an upgrade cannot swap files mid-run. A factory task that edits `factory/` cannot change the running factory. `factory run` refuses an `npx` cache or an unpinned version.
4. **The factory cannot loosen its own gates.** For the canonkit repository only, the broker protects, from the repository root and whatever the configuration says: `factory/**`, `bin/**`, `hooks/**`, `agents/**`, `skills/**`, `scripts/**`, `package.json` and the lockfile. Other repositories' `factory/` folders are not affected.
5. **Root stays explicit, from a source non-root users cannot write.** Root never copies or runs anything from a path a non-root user can write. The documented commands fetch an exact version into a new root-owned directory, with a root-owned cache and `--ignore-scripts`, and verify registry integrity and signatures; the user reviews that copy and runs setup from it. Checksums printed by the source package prove nothing and are not used.
5a. **Sandboxes deny writes** by the agent and validation steps to `factory.json`, the factory's code and other tasks' state, explicitly and with a test: other settings can otherwise leave `~/.canonkit` writable.
6. **The factory may run as the maintainer's own user** (maintainer decision, 2026-12-29), so that it can use the local development environment. A separate factory user stays supported and is the stronger setup. Running as one's own user:
   - That user is not in `docker`, `lxd`, `incus-admin` or `disk`; setup refuses those, with or without the flag below.
   - `sudo` membership and Windows interop need `--allow-weak-isolation`; `doctor` and `run` say that the broker key is then protected from the sandboxed agent only, not from other code running as that user. `NOPASSWD` rules are refused.
   - Who does what: the user runs the `sudo` steps and then `setup` (copy), `doctor` and `run`. The uninstaller stays in the root-owned copy, so removing the command later strands nothing.
6a. **Development env files are copied into clones.** `factory.json` names, per project, a source working copy and a list of relative file paths. The orchestrator copies them into the task's worktree before `setup`. Only regular files that Git ignores are copied; absolute paths, `..` and symlinks are refused. The copies never reach a commit and are deleted when the worktree is removed or quarantined. Assumption, stated by the maintainer: these files hold development values only, no real tokens. The agent can read them, and `setup` has network.
6b. **Local services run on rootless Docker, started by the orchestrator.** The service definition is a file the user owns outside every clone; a compose file from a clone is never run. The agent and validation sandboxes never get a Docker socket: whoever holds a rootless daemon's socket can mount the user's home into a container. Commands that drive Docker themselves (Testcontainers, `docker compose` inside a validation) are therefore not supported; those checks stay in CI or with the user.
7. **Versions.** The broker reports a protocol version; `factory run` stops on a mismatch and says to run setup again.
8. **Platform.** Linux and WSL. Elsewhere every verb exits non-zero with the reason. Factory tests run only on the Linux CI jobs; the rest of the matrix is unchanged.

## Alternatives

- A separate private repository: smaller canonkit and no self-target risk, but a second release to keep in step with the agents. The architect recommended it before this decision; the maintainer chose the command.
- Part of `canonkit install`: rejected, it needs root and publishes unattended.

## Risks

- Package grows with Linux-only Bash and Python.
- Prototype state is not moved (worktrees hold absolute paths): finish open tasks, then start fresh.
- The published `config.json` stays in git history.
- Under the maintainer's own user, a sandbox escape reaches that user's SSH keys, `gh` login and other files, and the user's own `allowRead` and `network.allowedDomains` settings add to the factory's.

## Open questions

- Can a sandboxed validation reach a service on the host's `localhost`? On Linux the sandbox has its own network namespace, so this may need a proxy or another mechanism. Not tested; 6b depends on it.

## Rollback

Do not run `factory setup`; to undo it, `setup --uninstall` with `sudo`. The command can be removed in a later release with no effect on the rest of canonkit.
