# Design

## Decisions

1. **Ship the version that uses `gh`.** `factory/` is the prototype as merged in `dd4a833` (`run.sh`, `scripts/`, `prompt.md`, tests), the version that needs no broker. It ships without the maintainer's `config.json`.
2. **One folder, `~/fabrica` by default;** `--dir` changes it. The command copies the factory code there, without its `README.md` or tests. Before asking, it lists the existing files it would change. Running it again updates the code and never touches `state/`, `logs/`, the repositories or existing entries of `config.json`.
3. **Repositories come from the folder.** Each direct subfolder that is a Git clone with a GitHub `origin` gets an entry in `config.json` if its repository has none. The factory still works in its own clones under `state/`, never in the user's folders. A repository cloned later is added by running the command again. A new entry whose owner is not the signed-in `gh` login is added turned off, because its backlog, hooks and settings would run as the user; if the login cannot be read, nothing changes.
4. **Validation is detected, not invented.** The factory refuses to publish without validation commands. For a Node repository they come from the lockfile and from the `lint`, `typecheck`, `test` and `build` scripts that exist in `package.json`. Any other repository is added with an empty list, and the command prints its name and what to fill in; until then the factory skips it.
5. **One cron line, `0 */6 * * *`,** marked with a trailing `# canonkit-factory` comment. The command claims only its own marked line for that folder, or an unmarked line that is nothing but a schedule, `cd <folder> && ./run.sh [--once]` and redirections. It prints each line it will replace or remove and leaves every other line byte for byte as it is. If the crontab cannot be read, nothing is written. A round already in progress makes the next one exit, through the factory's own lock.
6. **Confirm once.** The command shows the folder, the repositories and the cron line, says that pull requests are opened with the user's `gh` login and that each round spends Claude usage, and asks. `--yes` skips the question; without a terminal and without `--yes` it changes nothing.
7. **Check only what stops a round:** Linux, `cron`, `git`, `jq`, `gh` signed in, `claude`, `bwrap`. A missing one is named and nothing is installed.

## Risks

- The factory uses the user's `gh` login, so its limits are the factory's own code and the Claude Code sandbox, not a credential boundary. Branch protection on the default branch is the second barrier; the README recommends it.
- A pushed branch can run CI and previews with the repository's secrets before review. The README says so.
- On WSL, cron runs only while WSL is running.

## Rollback

`canonkit factory uninstall` stops the schedule. Files stay in the folder for the user to delete.
