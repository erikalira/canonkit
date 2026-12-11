# Project tools: graphify and openspec

Two third-party tools complement the team: **graphify** (a graph of the code,
updated on demand by default) and **openspec** (specs and acceptance criteria in
`openspec/`). Run **from inside the project**.

### 1. Select OpenSpec in the install flow

```bash
npx canonkit install --tool openspec
```

### 2. Add a project tool

```bash
npx canonkit tool add openspec
npx canonkit tool add graphify
```

### 3. Choose OpenSpec harnesses

```bash
npx canonkit tool add openspec --harness claude,opencode
```

### 4. Explicitly enable Graphify Git hooks

```bash
# Warning: Enabling hooks opts in to trusting every branch.
npx canonkit tool add graphify --with-git-hooks
```

### 5. Preview setup without running it

```bash
npx canonkit tool add graphify --dry-run
npx canonkit install --tool graphify --dry-run
```

### 6. Remove or inspect project tools

```bash
npx canonkit tool remove graphify
npx canonkit tool list
```

The commands run the selected tool's setup only after confirmation.

The install menu also offers project specialists and stack packs after the tool
list. Its repeatable `--specialist`, `--stack` and `--tool` flags select those
items without a menu. Tool selections keep the confirmation described below;
choosing a tool does not imply `--yes` and never enables Git hooks. From CI or
another non-terminal run, use `--yes` only if skipping the tool confirmation is
intentional. See [project items in the install flow](install.md#project-items-in-the-install-flow).

## canonkit integrates, it never installs

If the binary is not on `PATH`, canonkit prints the install command with the exact
version and exits with 1, writing nothing. Install it yourself, at these versions:

### Install OpenSpec

```bash
npm install --global --ignore-scripts @fission-ai/openspec@1.14.0
```

### Install Graphify on Windows or macOS

```bash
python -I -m pip install --user --only-binary :all: graphifyy==0.9.76
```

### Install Graphify on Debian or Ubuntu in Linux or WSL

```bash
sudo apt install pipx && pipx ensurepath
(cd ~ && pipx install graphifyy==0.9.76 --pip-args="--only-binary :all:")
```

The subshell keeps the terminal in the project; `cd ~` keeps the project folder off Python's import path. Debian and Ubuntu may lack `python`, and PEP 668 makes pip refuse `--user`.

> **graphifyy has two y's.** `graphify` with one y on PyPI is a different package.

The binary is only looked up on `PATH`, and canonkit ignores every relative,
nonexistent or in-project entry (by `realpath`, so links into the project count).
A binary found only inside the project (an activated `.venv`, `node_modules/.bin`)
gets a message saying exactly that, not "not on PATH". That includes
`<project>/node_modules/.bin`, which `npx canonkit` puts first: a local openspec
install is never used, and that is why the printed command is the global one. The
child process gets the same filtered `PATH` and, on Windows,
`NoDefaultCurrentDirectoryInExePath=1`, so that a binary planted in the project
(a `node.exe`, for example) is not executed by the tool's shim.

**On WSL, only the Linux side counts.** `tool add` and `tool list` ignore a binary
that lives on a Windows drive, such as an npm shim in `%APPDATA%\npm` reached
through interop: it is treated as not installed (`tool add` exits 1 and writes
nothing; `tool list` shows "not on PATH"), and the message prints the pinned install
command plus a line naming the ignored Windows copy. Drives are read from `/proc/self/mounts` (`drvfs`, or `9p` with
`aname=drvfs`, under any automount root; `/mnt/wsl` and `/usr/lib/wsl/drivers` do
not count). A symlink from a Linux folder into a Windows drive is ignored too.
`tool list` keeps its columns and adds a footnote naming Windows-only copies it
ignored. The same filter applies to the `PATH` of the tool's own steps, so Windows
programs (`explorer.exe`, `clip.exe`, `code`) are not on it; if nothing is left,
`PATH` is left unset, never empty (an empty `PATH` means the current directory, the
project). If a Windows copy comes earlier in your `PATH` than the Linux one, `tool add`
prints a non-blocking note: agents and shells that run bare `<bin>` get the Windows
one. To stop that, set `appendWindowsPath=false` under `[interop]` in
`/etc/wsl.conf`; canonkit only prints this and never edits `wsl.conf` or your `PATH`.
This is hygiene, not a defense against hostile binaries (see the ADR). The same filter
now also covers the OpenCode version check of `install --wire-hooks`, `models refresh`
(and the catalog refresh in `install`) and the security probe that reads the `claude`
version (see [install.md](install.md#choosing-models) and `canonkit doctor`). `git`
calls still resolve as before.

> **Claude Code sandbox.** A tool installed under `~/.nvm` or `~/.local` can be invisible
> to sandboxed Bash commands when the sandbox denies reading your home directory
> (`sandbox.filesystem.denyRead`), and `canonkit tool add` then reports it missing.
> That is a user-side setting: re-allow the folder with `sandbox.filesystem.allowRead`
> in your user settings, `~/.claude/settings.json`. `canonkit install` offers this:
> from a terminal it detects the nvm and pipx folders in use, compares them with your
> existing `allowRead` entries (equivalent spellings and broader entries count as
> covering) and asks before appending only the missing ones; declining, or installing
> without a terminal, prints the snippet instead. See
> [the install review](install.md#security-review-during-install). To add them by hand,
> for the defaults used here (nvm for Node, pipx for graphify), allow only what you use:
>
> ```json
> "sandbox": { "filesystem": { "allowRead": ["~/.nvm", "~/.local/bin", "~/.local/share/pipx"] } }
> ```
>
> `~/.local/bin/graphify` is a symlink into pipx's venvs, so the pipx folder must be
> readable too, or the link looks broken inside the sandbox. Its location depends on
> the pipx version and distribution (`~/.local/share/pipx` on Ubuntu 24.04, or
> `~/.local/pipx`): run `pipx environment --value PIPX_LOCAL_VENVS` and allow the
> folder above `venvs`.
>
> When it can tell, canonkit says so. `tool add` names a link in your `PATH` whose
> target the process cannot read, with that target ("the link is broken, or the folder
> is hidden from this process"), and, when nothing more specific explains the missing
> tool, adds one line pointing here (not on native Windows). `tool list` only lists the
> unreadable links under the table. A folder the sandbox hides outright (`~/.nvm`)
> leaves no trace, so only the generic line appears. `tool add` and `tool list` only
> print these hints: they never read or write your settings. Only `install` writes
> `allowRead`, and only for the known nvm and pipx locations, after you confirm.
>
> Another version manager (fnm, volta, asdf) has its own folder: add that one instead of
> `~/.nvm`. A Node installed system-wide (apt, NodeSource, `/usr/local`) needs nothing,
> unless the npm global prefix is inside your home (`npm config get prefix`, for example
> `~/.npm-global`): then allow that folder, because `openspec` is installed there. Put the entry in
> user settings, where canonkit writes it: with `blockReadsOutsideWorkingDirectories` on,
> an `allowRead` entry in a project's `.claude/settings.json` was ignored when tested on WSL2. canonkit never proposes a folder it does not recognize: for
> another version manager, `install` reports the location and you add it yourself. The
> setting affects sandboxed Bash only and applies to the next command; see the Claude
> Code sandboxing docs.
>
> **The telemetry folder is opt-in.** The same denial hides `~/.claude/canonkit-activity/`,
> the hook telemetry, so a sandboxed command that runs the dashboard or reads the
> telemetry sees the folder as missing. Opening it is a trade-off:
>
> > Every sandboxed command could read your activity history: session IDs, project names, agent names, tool names, models, token and size counts, timestamps, and the paths of files that gates flagged, including secret-looking files. Older records can also hold the first 80 characters of commands and dispatch descriptions. It holds no prompts and no tool output.
>
> So `canonkit install` asks only in the **No, customize** review, in its own question
> with "Keep closed" preselected. **Yes**, **No, keep current**, `--recommended`,
> `--yes`, a dry run and a run without a terminal never add it; they print the snippet
> and point to customize. The entry is the exact folder, never `~/.claude`, and goes in
> user settings for the same reason as above:
>
> ```json
> "sandbox": { "filesystem": { "allowRead": ["~/.claude/canonkit-activity"] } }
> ```
>
> The sandbox follows symbolic links, so if `~/.claude` or the folder is a link, the
> entry could expose the link target: install then does not offer it, says why and
> prints the snippet for you to add by hand. It checks again right before writing, and
> drops the entry if either became a link after you chose it. A linked home folder or
> parent is not refused. You need no exception at all to run the
> dashboard from your own terminal, which is the documented way
> ([telemetry.md](telemetry.md#sandboxed-commands)).

With the binary present, `tool add`:

1. shows the absolute path, the version (with a warning if it differs from the pin
   — it never upgrades), the exact commands and the files that will be touched;
2. asks `y/N` (`--yes` skips; with no terminal and no `--yes`, it does not run);
3. runs the tool's own setup (`openspec init --tools <harnesses>`, see
   [`--harness`](#openspec-harnesses---harness); `graphify update .`; with
   `--with-git-hooks`, it first runs `graphify hook install`);
4. only if the setup succeeded, writes the tool's `.gitignore` block, when its
   registry entry has a `gitignore:` list (graphify does; see below);
5. writes the "Project tools" block into the project's `AGENTS.md`
   (markers `agent-team-config:complements:*`);
6. for openspec with the `claude` harness, adds its
   [skill allow rules](#openspec-skill-allow-rules-claude-code).

`--dry-run` executes nothing, not even `--version`. canonkit never creates a
`CLAUDE.md` in the project — with one, Claude Code stops reading `AGENTS.md` — and
warns loudly if the tool's setup creates one. That is why `graphify claude install`,
any `graphify <platform> install` and `graphify extract` (which calls an LLM) are
refused. The reasoning is in
[`docs/adr/0001-tool-namespace-integrate-only.md`](adr/0001-tool-namespace-integrate-only.md).

`tool remove` takes the entry out of the block (the last one removes the block)
and prints how to undo the setup. It does not touch `openspec/`,
`graphify-out/` or the `.gitignore` block, and it cannot remove openspec's skills
and commands: it lists the files of every possible harness and you delete them
yourself. It also removes the openspec skill allow rules that canonkit added.
Running `add` or `remove` twice leaves `AGENTS.md` and `.gitignore` the same.

Raising a pin is a MEDIUM change, reviewed by Gard. Whoever published the
`graphifyy` package has a Trusted Publishing attestation that matches the declared
repository; what remained open is in the ADR.

## openspec

The 1.14.0 `init` writes `openspec/` and, for each harness chosen (below), its
skills and commands. A first `init` writes no user-level configuration; a re-run in
an already initialized project writes openspec's own
`$XDG_CONFIG_HOME/openspec/config.json` (`%APPDATA%` on Windows). Both observed in
scratch runs on 1.14.0, not an openspec guarantee. It sends anonymous telemetry by default: canonkit sets
`OPENSPEC_TELEMETRY=0` and `DO_NOT_TRACK=1` only on the runs it makes itself; yours
keep sending unless you set one of those variables. The version matters: an old
openspec (1.4.1) with `--tools codex` wrote prompts to `~/.codex/prompts`.

### openspec harnesses (`--harness`)

```bash
npx canonkit tool add openspec --harness claude,codex,opencode
npx canonkit tool add openspec --harness=github-copilot
```

- **Values:** exactly `claude`, `codex`, `opencode`, `github-copilot`, comma-separated.
  They are openspec's own ids, so this is `github-copilot` here while
  `canonkit install` uses `--copilot`; `copilot` is refused with that hint.
- **Default:** `claude,codex`. It applies with `--yes`, with no terminal,
  `TERM=dumb` or `--dry-run`. In a terminal without the flag, a menu asks, with
  those two checked. A valid flag always wins.
- **Errors:** exact match only (no trimming, no case folding); an empty element,
  `all`, `none`, an unknown name or a repeated `--harness` exits 1 before anything
  runs, `--version` included. Duplicates are dropped.
- **Files per harness:** `claude` writes `.claude/skills/openspec-*` and
  `.claude/commands/opsx/`; `codex`, `.agents/skills/openspec-*` and
  `.agents/skills/.openspec-target`; `opencode`,
  `.opencode/skills/` and `.opencode/commands/`; `github-copilot`, `.github/skills/`
  and `.github/prompts/` (observed on 1.14.0; these folders are usually committed
  and shared with the team, so review before committing). The preview lists only
  the chosen ones. A symlink at a top-level folder it would write into is refused.
- **It only adds.** `init` keeps the harnesses configured earlier, and
  `--tools none` removes nothing, so a second `tool add openspec --harness X` adds
  X. canonkit does not record the choice in `AGENTS.md` or `tool list`;
  openspec keeps it on disk. Re-running with no flag adds `claude` and `codex`.

Reasoning: [ADR 0008](adr/0008-openspec-harness-choice.md).

### openspec skill allow rules (Claude Code)

With the `claude` harness, `tool add openspec` (also from `install --tool openspec`)
adds these rules to `permissions.allow` in the project's `.claude/settings.json`,
which is usually committed and shared with the team:

```json
"Skill(openspec-propose)", "Skill(openspec-apply-change)", "Skill(openspec-archive-change)",
"Skill(openspec-explore)", "Skill(openspec-sync-specs)"
```

`Skill(name)` is Claude Code's
[exact-match skill rule](https://code.claude.com/docs/en/skills) (section on restricting skill access).
**What it opens:** Claude Code starts that skill without asking, and the skill's own
`allowed-tools` then apply without a prompt. The skills that OpenSpec 1.14.0
generates declare `Bash(openspec:*)`, so `openspec` commands run unprompted while
they are active. Other edits and commands still follow your permission settings.
The rule names the skill, not its content: whoever can change
`.claude/skills/openspec-*` in the repository decides what is pre-approved, so
review changes there.

canonkit records which rules it added, in its private project receipt. `tool remove
openspec` and `uninstall --project` remove only those, and only while each is still
present exactly once; a rule you already had stays. `doctor` does not count the
added ones as saved approvals. The preview and `--dry-run` list the rules. A
`.claude/settings.json` that is a symbolic link or not valid JSON stops `tool add`
before anything runs. Other keys are kept; the file is rewritten with its
indentation and line endings.

In this repository, the generated skill/command copies and local runtime
settings are ignored. Keep `openspec/config.yaml` and the canonical change
artifacts versioned; regenerate integrations explicitly with the setup above.

OpenSpec holds the durable state; canonkit applies risk, ownership, gates and
reviews; Graphify provides evidence from the code. The handoff and closing bridge
is in [OpenSpec change lifecycle](../skills/orchestrate/SKILL.md#openspec-change-lifecycle):
reuse the change, the planning root and the artifacts of the selected schema.
Scott defines acceptance, Archie records structural decisions when needed, Bob
implements, Quinn validates behavior when review is needed, and Spencer checks for
drift before a MEDIUM/HIGH close. Completion depends on current evidence and
reviews, followed by a verified applicable sync and an authorized archive in the
project's workflow. A parallel PRD, plan or spec does not replace that state. When
no change is selected and MEDIUM/HIGH work spans sessions, or has both acceptance
criteria and decisions worth keeping, the agent asks whether to explore (`/opsx:explore`),
propose (`/opsx:propose`) or continue without a change; it never opens one
unasked and never asks for LOW work. The
contract was checked against the
[schema of the pinned version](https://github.com/Fission-AI/OpenSpec/blob/v1.14.0/schemas/spec-driven/schema.yaml)
and the
[archive workflow](https://github.com/Fission-AI/OpenSpec/blob/v1.14.0/src/core/templates/workflows/archive-change.ts).

## graphify

By default, the setup runs only `graphify update .`: it installs neither Git hooks
nor a merge driver. `--yes` skips the confirmation without enabling them.
`--with-git-hooks` is accepted only on `tool add graphify` and explicitly enables
`post-commit` and `post-checkout` in `.git/hooks/`, the merge driver in
`.git/config` and `.gitattributes`, with a risk warning before the confirmation.
In that mode it **does not run** if a `post-commit` or `post-checkout` that is not
graphify's already exists, or if `core.hooksPath` is set; in that case it prints
how to chain them by hand and exits with 1. It also refuses a `.gitattributes`
that is a symlink or not a regular file, since the merge driver would write
through it. A graphify `--dry-run` does not run
that check, so it does not show that refusal. In both modes it still requires Git,
the repository root, and the checks on files that could replace the package or the
hooks' interpreter.

**Migrating existing clones:** upgrading canonkit or repeating `tool add graphify`
without the flag preserves hooks, merge driver and attributes already configured.
The command detects existing automation and warns that it stays enabled; it does
not silently turn it off. To keep/reinstall the previous behavior, use
`npx canonkit tool add graphify --with-git-hooks` after weighing the risk. To move
to manual updates, review and run `graphify hook uninstall` (it removes the marked
blocks and the merge driver), check `graphify hook status`,
`git config --get-regexp '^merge\.graphify\.'` and the `.gitattributes` diff,
preserving the project's hooks. With hook managers, also check the manual
chaining. `tool remove` still removes only the entry in `AGENTS.md`. Decision and
upstream assessment: [ADR 0002](adr/0002-graphify-git-hooks-opt-in.md).

### What gets versioned

`tool add graphify` writes this block into the project's `.gitignore`, so only
the report is committed:

```gitignore
# agent-team-config:gitignore:graphify:start
# graphify: rebuilt locally; only the ! lines are versioned. Managed by canonkit tool add graphify.
graphify-out/*
!graphify-out/GRAPH_REPORT.md
# agent-team-config:gitignore:graphify:end
```

`GRAPH_REPORT.md` is what the project block tells agents to read first, so a
fresh clone has it. Everything else is rebuilt by `graphify update .` or is
local: `graph.json` (large, rewritten on every update), `cache/`, `manifest.json`
(mtime-based), `cost.json`, dated snapshots, saved queries in `memory/`, and
`.graphify_python`, the interpreter path graphify's hooks execute — keeping it
out of git is the same protection the preflight checks for.

- A `.gitignore` that already has rules for `graphify-out/` outside the block is
  left as it is: patterns are last-match-wins, and a block appended after them
  would overrule a decision the project made (versioning `graph.json`, say).
  `--dry-run` says which case applies.
- Ignoring does not untrack. If graphify output was committed before, `tool add`
  lists it and prints the command to stop tracking it
  (`git rm -r --cached -q -- graphify-out && git add -- graphify-out`); it never
  runs it.
- To version more (`graph.json`, for teammates who query without rebuilding), add
  a `!graphify-out/graph.json` line inside the block, or replace the block with
  your own rules.

### Keeping the graph fresh

Before using a report or query as structural evidence, check
`git status --porcelain --untracked-files=normal` in the project: the check
includes the index, unstaged changes and untracked files. If the query depends on
those changes, run `graphify update .` successfully before querying the graph. A
change that is demonstrably unrelated to the question does not require a rebuild
on its own. If the graph is known to be stale for the question, update it even
with a clean status: no local changes does not prove it matches HEAD. If the check
or refresh fails, is unavailable, or freshness remains unknown, say explicitly
that the graph may be stale and check the current files. This is guidance in the
project block (option A of the roadmap), with no new status command or automatic
monitoring. The four `graphify-*` eval cases calibrate these plans with the
existing judge; they do not run a real refresh.

### Before enabling the git hooks

> **Enable graphify's hooks/merge driver only where you trust every branch you
> check out.** The hooks and the merge driver start Python at the repository root
> (`-c` / `-m graphify`), and Python looks there first: a committed `graphify/` or
> `graphify.py` would run on commit, checkout or merge, before any review. The
> hooks also execute the interpreter named in `graphify-out/.graphify_python`.
> canonkit checks this only **once, at `tool add`** (it refuses if `graphify/` or
> `graphify.py` exists at the root, or if that file is versioned) and warns in the
> confirmation. Afterwards, a branch can bring a `graphify.py`, a module graphify
> imports (`networkx.py`, for example) or a `.pyc`/`.pyd`/`.so` without source, and
> the next checkout, commit or merge runs it with no signal at all. Only graphify
> can fix this (starting Python with `-I`/`-P`); reporting it upstream is open.

- The post-commit rebuild and the merge driver (which runs graphify on every
  merge) are third-party code **outside** canonkit's gate: the `git commit` is
  confirmed, what the hook does afterwards is not (see the warning above about what
  Python imports).
- graphify rewrites the skill copies it installed earlier at user level (for
  example `~/.claude/skills/graphify`) when a skill's stamp is older than the
  installed package: once per graphify upgrade, on any command (`--version`
  included), not on every run. On every run it makes, canonkit passes
  `GRAPHIFY_NO_AUTO_REFRESH=1`, graphify's documented option to avoid that. A
  graphify run outside canonkit (your shell, the hooks, agents running
  `graphify query`) still does it, unless `GRAPHIFY_NO_AUTO_REFRESH=1` is in your
  own environment.
- Git hooks are **per clone**: new clones only get them with
  `tool add graphify --with-git-hooks`.
- `GRAPH_REPORT.md` stays versioned (see [What gets versioned](#what-gets-versioned)),
  so with the hooks it gets dirty on every commit.
- canonkit never installs graphify's Claude hook. If you install it yourself, it
  and canonkit's hook both fire on `PreToolUse` with no guaranteed order; do not
  count on one running before the other.

## Experimental handoff checks

### Laya

Laya's MCP provides typed advisory signals. Use `laya_predict` with independent
`noul` questions for acceptance criteria and validation planning before dispatch,
then reported tests when applicable and review status after return.
Consult it selectively on HIGH handoffs when a concrete semantic uncertainty
about omissions warrants another signal and the MCP is available. Skip when
direct inspection suffices; reuse advice while task context and evidence are
unchanged. Signals prompt inspection of the source; high scores do not prove
completeness or establish that tests or review occurred.
See [the procedure](../skills/orchestrate/laya-handoffs.md) for request examples,
long-text and large-candidate tools, language hints, batching and fallback.

Maintainer direction on 2026-11-09: adopt this in real work rather than requiring
more synthetic evaluations. Quality takes priority over latency. Record a brief
useful finding, false alarm or missed problem in existing task evidence when
encountered; do not add a usage database, transcript archive or reporting quota.
Existing synthetic audits are historical, version-specific evidence, not a
prerequisite to practical use or a guarantee of real-task accuracy.

The earlier rejection recorded here concerned file selection/token savings.
Maintainer correction on 2026-11-09: Laya was not actually called; the rejection
was an adoption/integration failure, not a measurement of model quality. The
previous aggregate claims do not establish Laya efficacy without invocation
evidence and must not be used as a quality verdict.

For consultations actually selected, record decision-call evidence for the relevant
phase, with failures, abstentions and the orchestrator's response visible. It makes no
token-savings or accuracy claim. Laya remains advisory; direct validation and
independent HIGH review remain required. CanonKit does not install or configure
the server, and missing/failed calls fall back to the normal manual check with
an explicit status.

Historical integration smoke test on 2026-11-09 (previous three-label procedure):
two real `laya_decide` calls on a synthetic
HIGH authentication brief/return completed (`english`, CPU, no input truncation).
Both abstained on all four fields at the experimental 0.8 threshold; reported
confidence ranges were 0.0444–0.0524 before and 0.0026–0.0051 after. Disposition:
manual check; the synthetic return lacked validation and required review.
This verifies tool invocation/schema compatibility, not automatic agent
compliance or classifier usefulness on real HIGH delegations.

## Verificar

```bash
npx canonkit tool list
```
