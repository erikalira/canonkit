# project-tool-safety Specification

## Purpose
Defines what canonkit guarantees when it integrates an external tool into a project it does not trust: how it runs git there, how it reads project files, and which write targets it refuses.

## Requirements

### Requirement: Git in the project runs without repository-chosen code
Every git command canonkit runs in a project while adding a tool SHALL run with the repository's `core.fsmonitor` disabled and with no `GIT_*` variable inherited from the caller's environment, in any letter case.

#### Scenario: A repository-local fsmonitor is never run
- **WHEN** the project sets `core.fsmonitor` to a script and `canonkit tool add graphify` runs (with or without `--with-git-hooks`)
- **THEN** the script never runs

#### Scenario: An inherited GIT_DIR does not redirect git
- **WHEN** `GIT_DIR` in the caller's environment points to another repository
- **THEN** the git checks of `tool add` inspect the project's own repository

#### Scenario: The hooks preflight still sees core.hooksPath
- **WHEN** the project sets `core.hooksPath` and `tool add graphify --with-git-hooks` runs
- **THEN** canonkit still refuses and says `core.hooksPath is set`

### Requirement: Project files are read only when they are regular files
Files canonkit reads from a project or a `.claude` directory while adding a tool, migrating legacy hooks, listing installed tools, or rebuilding project specialist instructions SHALL be read only when they are regular files (a symlink to a regular file counts); any other kind SHALL be treated as unreadable, and the command SHALL NOT block on it.

#### Scenario: A FIFO .gitignore does not hang tool add
- **WHEN** `.gitignore` in the project is a FIFO and `canonkit tool add graphify` runs
- **THEN** the command ends with an error naming `.gitignore` as not a regular file, and writes nothing to it

#### Scenario: A FIFO git hook is not treated as foreign or as graphify's
- **WHEN** `.git/hooks/post-commit` is a FIFO and `tool add graphify --with-git-hooks` runs
- **THEN** the command refuses without hanging and without overwriting it

#### Scenario: A FIFO AGENTS.md does not hang project specialist changes
- **WHEN** `AGENTS.md` in the project is a FIFO and a specialist is added or removed
- **THEN** the command refuses without hanging, names `AGENTS.md`, and writes nothing

#### Scenario: A FIFO AGENTS.md does not hang tool listing
- **WHEN** `AGENTS.md` in the project is a FIFO and `canonkit tool list` runs
- **THEN** the command exits with a clean error naming `AGENTS.md`, without a stack trace

### Requirement: Every segment of a write target is checked
Before running a tool's setup, canonkit SHALL refuse when any existing path declared as a directory by the tool or its chosen harnesses is a symlink or not a directory, when any existing ancestor directory is a symlink or not a directory, or when an existing literal file target is a symlink; nothing SHALL run. This applies whether or not the tool declares harnesses. If canonkit cannot inspect a protected write target, it SHALL refuse with a concise error and SHALL NOT run setup.

#### Scenario: A symlinked nested directory is refused
- **WHEN** `.claude` is a real directory and `.claude/skills` is a symlink, and `tool add openspec --harness=claude --yes` runs
- **THEN** canonkit refuses, names `.claude/skills`, and runs nothing

#### Scenario: Absent segments are allowed
- **WHEN** `.claude` exists but `.claude/skills` does not
- **THEN** the check passes and setup runs

#### Scenario: An absent harness-less output directory is allowed
- **WHEN** a declared output directory such as `graphify-out/` does not exist
- **THEN** the check passes and setup runs

#### Scenario: A symlinked harness-less tool output directory is refused
- **WHEN** `graphify-out` is a symlink and `tool add graphify --yes` runs
- **THEN** canonkit refuses, names `graphify-out`, and does not run graphify

#### Scenario: An invalid harness-less tool output target is refused
- **WHEN** `graphify-out` is a regular file and `tool add graphify --yes` runs
- **THEN** canonkit refuses, names `graphify-out`, and does not run graphify

#### Scenario: A write-target inspection error stops setup cleanly
- **WHEN** canonkit cannot inspect a declared write target such as `graphify-out` because of a filesystem error other than absence
- **THEN** canonkit reports which target could not be inspected, prints no OS error detail or stack trace, and does not run setup

#### Scenario: A `.gitattributes` inspection error stops graphify setup
- **WHEN** canonkit cannot inspect `.gitattributes` while preflighting `tool add graphify --with-git-hooks --yes`
- **THEN** canonkit returns a concise error, prints no stack trace, and does not run graphify

### Requirement: Tool diagnostics identify skipped Windows binaries and sanitize paths
When a tool binary is skipped because it is available only through Windows PATH entries under WSL, canonkit SHALL identify that reason in its diagnostic. Paths derived from executable search results and printed by tool diagnostics SHALL replace bidirectional controls and Unicode line separators with `?` before display.

#### Scenario: Missing git identifies a Windows-only copy
- **WHEN** `git-ignore-sandbox-files` runs under WSL and `git` is available only on the Windows side
- **THEN** the message says that a Windows copy is available and is not run through WSL interop

#### Scenario: A reported path cannot reorder terminal text
- **WHEN** a tool diagnostic prints a PATH-derived path containing bidirectional controls or U+2028/U+2029
- **THEN** each such character is replaced by `?` before the path is displayed
