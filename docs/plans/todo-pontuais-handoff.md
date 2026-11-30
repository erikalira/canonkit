# Handoff: fix/todo-pontuais

Branch `fix/todo-pontuais` (published, upstream `origin/fix/todo-pontuais`, not
main). All four approved items are done (last: WSL git + FIFO reads,
2026-11-28, Bob implemented, Gard approved after the last edit); their
findings are in `todo.md`. This file now only keeps release text.

## Held for the next release (no release in progress; never invent a version)

Spencer's proposed release-notes entry, for `docs/release-notes/<next>.md`:

> ### Agents use file tools for reads, not just edits
> The "Dedicated tools, not the shell" rule now covers reads, the scratch
> folder and subagents, and holds even where Claude Code's auto-mode prompt
> invites `cat`, `sed` or heredocs. `cat`, `sed -n` and `node -e` are not used
> where a read tool works; `grep` and `find` only when no search tool is
> available. The reviewer agents' "Reading code and diffs" now says the same.
> Its effect on agent behavior has not been measured.

Also for the next release notes (fixes): `tool add graphify` filters control
characters from `core.hooksPath` in its refusal; the install summary shows `~`
for every home-folder path in a note; `doctor` reports a `claude` found inside
the project as `project-local-binary-ignored` instead of blaming a Windows copy;
install no longer offers the activity-history read when `~/.claude` or that
folder cannot be checked (not only when it is a link); an empty, whitespace-only
or BOM-prefixed `models.json` no longer aborts with "not valid JSON";
`tool add`, `tool remove` and `doctor` refuse a FIFO (or other non-regular
file) as `AGENTS.md` or as a Codex/OpenCode hook file instead of hanging; on
WSL the git calls behind `tool add` no longer pick a Windows `git` from PATH.

Also (docs, branch `docs/install-channels`): the install guide now documents
`npm install --global canonkit` (update, uninstall, version check); the README
states Node 22+ instead of 18+; ADR 0009 records why Homebrew, WinGet and a
standalone installer script are not offered yet.

Also (behavior, branch `feat/openspec-start-suggestion`): in a project that
already uses OpenSpec, when MEDIUM/HIGH work starts with no change selected and
spans sessions or carries acceptance criteria and decisions worth keeping, the
agent asks whether to explore first (`/opsx:explore`) or propose the change
(`/opsx:propose`), or to continue without one. It never opens a change itself;
LOW work and projects without OpenSpec are unaffected. Its effect on agent
behavior has not been measured.

Also (behavior, branch `chore/p3-backlog`): rendered UI evidence counts only from
a build that contains the change; Pixie and the `ui-review` pack now ask to
confirm the served output is newer than the last edit (a server started without
rebuilding serves the old one), else rebuild or mark the check untested. When
the environment blocks a browser tool (a profile held by another browser
instance, a denied host), the agent marks the checks untested and tells you what
holds it and what to close or change, without working around it. Its effect on
agent behavior has not been measured.

Also (fix + docs, branch `chore/p3-backlog`): `git-ignore-sandbox-files` no longer
says "No 0-byte untracked sandbox placeholders to hide" when your own exclude
lines already cover every placeholder; it says so and adds that the files stay
on disk by design. The install guide now shows how to hide the placeholders in
the VS Code explorer (user `files.exclude`, not a shared `.vscode/settings.json`)
and what to do when a read-only placeholder blocks a save.

Also (docs, branch `chore/p3-backlog`): the install guide has a new section,
"Giving a session another folder or repository", with a table: read-write or
read only, file tools or shell, every project, one project or one session, and
which settings file each needs. It says which notes were observed on WSL2 rather than taken
from the Claude Code docs.

Also (fix, branch `chore/p3-backlog`): `tool add graphify --with-git-hooks`
refuses, before graphify runs, when `.gitattributes` is a symlink or not a
regular file, since graphify's merge driver would write through it (git ignores
a symlinked `.gitattributes` anyway). `tool add` also refuses a tool whose
registry entry names a top-level file that is a symlink; no current tool does.
`AGENTS.md` and `.gitignore` are still written through symlinks, as before.

Also (fixes, branch `chore/p3-backlog`): `tool add` checks declared write
roots even for tools without harness choices, including graphify's
`graphify-out/`, before running setup; filesystem inspection errors identify the
path and error code without exposing OS details or running setup. The install
catalog, `tool list` and specialist block rebuild refuse a FIFO `AGENTS.md`
without hanging; a dangling
`AGENTS.md` link is refused instead of being replaced. Graphify's
`.gitattributes` preflight reports inspection errors without a stack trace,
and the WSL git message identifies a Windows-only copy. Reported paths now
replace bidirectional controls and Unicode line separators with `?`.

Also (docs, branch `chore/p3-backlog`): the always-loaded default context ceiling
is now 3,500 words. The current Claude profile with hooks measures 3,289 words,
leaving 211 words of headroom; the rubric's score curve is unchanged. The test
guard covers Claude with and without hooks, Codex and OpenCode.

## Closing condition

Delete this file once the next release's notes include the text above.
