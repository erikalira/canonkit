## ADDED Requirements

### Requirement: One command installs and schedules the factory
`canonkit factory install` SHALL place the factory in `~/fabrica`, or in the folder given with `--dir`, and add one cron line that runs one round every 6 hours. `canonkit install` MUST NOT install or schedule it.

#### Scenario: First install
- **WHEN** the user runs `canonkit factory install` and confirms
- **THEN** the factory code is in the folder and the crontab has one factory line with the schedule `0 */6 * * *`

#### Scenario: Other cron lines
- **WHEN** the crontab already has other lines
- **THEN** they are unchanged after install and after uninstall

#### Scenario: Line added by hand
- **WHEN** an unmarked cron line is only a schedule, `cd <folder> && ./run.sh [--once]` and redirections
- **THEN** it is shown and replaced, and the crontab ends with a single factory line

#### Scenario: Own command that mentions run.sh
- **WHEN** an unmarked line runs `run.sh` with other options or does anything else too
- **THEN** install and uninstall leave it as it is

#### Scenario: Existing files would change
- **WHEN** the folder has files whose content differs from what the command writes
- **THEN** they are listed before the question, and the folder's `README.md` is never written

#### Scenario: Crontab cannot be read
- **WHEN** reading the crontab fails for a reason other than having none
- **THEN** the command stops and does not write a crontab

#### Scenario: Not confirmed
- **WHEN** the user declines, or there is no terminal and no `--yes`
- **THEN** no file and no cron line changes

#### Scenario: Missing prerequisite
- **WHEN** the platform is not Linux, or a required tool or the `gh` sign-in is missing
- **THEN** the command names it, exits non-zero and changes nothing

### Requirement: Every repository in the folder is covered
The command SHALL register in `config.json` each direct subfolder that is a Git clone with a GitHub `origin`, and MUST keep existing entries as they are.

#### Scenario: Someone else's repository
- **WHEN** a new repository's owner is not the signed-in `gh` login
- **THEN** its entry is added with `enabled: false` and the command says how to turn it on

#### Scenario: Node repository
- **WHEN** a new repository has a lockfile and `lint` and `test` scripts
- **THEN** its entry installs dependencies from the lockfile and validates with those two scripts

#### Scenario: Validation not detected
- **WHEN** no validation command can be detected
- **THEN** the entry has an empty validation list and the command says the repository will be skipped until it is filled in

#### Scenario: Run again after cloning another repository
- **WHEN** the command runs again with one more repository in the folder
- **THEN** only that repository is added, the code is updated, and `state/`, `logs/` and the user's repositories are untouched

### Requirement: Each round works from BACKLOG.md
A scheduled round SHALL take at most one open task per repository from `BACKLOG.md` on its default branch, and publish the result as a pull request. It MUST NOT merge.

#### Scenario: Repository without BACKLOG.md
- **WHEN** a round reaches a repository that has no `BACKLOG.md`
- **THEN** it is skipped and the other repositories still run

### Requirement: The schedule can be removed
`canonkit factory uninstall` SHALL remove the factory's cron line and keep every file in the folder.

#### Scenario: Uninstall
- **WHEN** the user runs `canonkit factory uninstall`
- **THEN** the crontab has no factory line and the folder is unchanged
