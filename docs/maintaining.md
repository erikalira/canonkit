# Maintaining canonkit

For whoever changes agents, blocks, skills or the installer in this repository.
Measuring whether the instructions still work is in [evals.md](evals.md).

## Editing an agent

### 1. Edit the canonical source

```bash
"${EDITOR:-vi}" agents/NAME.md
```

Replace `NAME` with the agent's filename; set `EDITOR` to use another editor.

Syncing the global blocks is not a step, because `install` already does it.

Do not edit `~/.claude/agents`, a project's `.claude/agents/`, or the
managed block in `~/AGENTS.md` — the next install overwrites them. This repository
is the only source of truth.

### 2. Update a core agent installation

```bash
npx canonkit install
```

For a source clone, use its matching installer wrapper.

### 3. Update a specialist installation

```bash
npx canonkit add NAME
```

Replace `NAME` with the specialist ID, and re-run the command in each consuming project that uses it.

### 4. Validate the change

```bash
npm run validate
npm test
```

### 5. Optional: run a model eval

Not a release step: a technically clear improvement ships without one. Evals spend
credit, so run one only when the maintainer asks, once, on the affected cases:

```bash
npm run eval -- --only CASE_ID            # routing; measures what is installed
npm run eval:quality -- --only CASE_ID    # an agent body, from this checkout
```

### 6. Review and commit

```bash
git diff --check
git status --short
```

Commit only after reviewing the changes.

## File format

```markdown
---
name: <agent-id>
description: "Use when/for <trigger>. <authority>."   # < 300 characters
tier: core | specialist
model: opus | sonnet | haiku
---

You are <Name>, the agent team's <domain> agent.

## Mission
...
```

The `name` must match the filename. The `description` is what the delegating
model reads when deciding whether the agent fits a request, so it should say what
the agent owns and end with a short "Not for ..." routing boundary. Keep the
entire description line below 300 UTF-8 bytes. The `model` must be declared in the file
itself: stated anywhere else — a table, a note, a habit — it is an intention, and
the runtime quietly uses the session default instead. The `tier` decides where the
agent installs, and is read by every installer; it lives here for the same reason
the model does — a fact kept beside the thing it describes cannot drift from it.

The declared model is a **floor for the agent's normal work**, not a ceiling. A
dispatch may override it for a task that is clearly an outlier — up for a
structural or irreversible decision, down for a mechanical pass — and says so when
it does. Calibrate the floor on the work the agent usually gets; a floor set by
the hardest imaginable task makes every agent expensive for no gain.

The conventions every agent body follows are in
[team.md](team.md#conventions).

## Product-neutral examples

Agents and skills install in every project of whoever uses canonkit, so their
examples stay domain-free: an example taken from one product (its entities, its
stack, its business rules) reads as a rule in every other project. The team was
once cleaned of the domain it grew up in; a new example that names a product or
its flows is that drift coming back. Domain knowledge goes in a specialist,
installed only where it applies, or in the project's own `AGENTS.md`.

## On-demand role procedures

`skills/orchestrate/roles/*.md` hold procedures that one core agent needs only for
some tasks (`devops-operations.md`, `performance-reviewer-measurement.md`, `software-engineer-screens.md`). They
are not part of the always-loaded context: the agent body names the file and the
task that triggers reading it, and the agent reads it then, from the
`orchestrate` skill's folder (`~/.claude/skills/orchestrate/`,
`~/.agents/skills/orchestrate/` or `~/.copilot/skills/orchestrate/`). If the file
cannot be read, the agent says so in its report instead of working from memory.
`install` copies them with the skill and `uninstall` removes them.

`npm run validate` (`validate_role_procedures` in `scripts/validate-python.py`)
fails when:

- an agent cites `roles/<name>.md` and no such file ships;
- a file in `roles/` ships and no agent cites it;
- the citing agent is not `tier: core`, because a project-installed specialist
  cannot rely on a user-level skill;
- the citing agent lacks any of the three `~/<root>/skills/orchestrate/` paths
  (`.claude`, `.agents`, `.copilot`).

To add one: write the file, cite it from the core agent's body with the three
paths, then run `npm run validate`.

## Why these resident rules exist

Some rules stay in `reference/agents-block.md` (always loaded) even though the
`orchestrate` skill could hold them. The branch rule is the reason: on
2026-10-30 a session created `feat/universal-layout` from `origin/main`, which
set `origin/main` as the branch's upstream, and an ordinary push sent all of
canonkit 2.1 to main with no PR. The session then blamed the user's branching
habit, but branches the user creates did not have this problem. The rule is
resident so that it applies without a skill load. After a git mishap, check the transcripts and the reflog
for who caused it before giving advice.

## Validation

### 1. Run portable validation

```bash
npm run validate                # portable checks; reports Bash checks as not run
npm run validate:portable       # explicit portable mode
npm run validate:full           # complete checks, including bash -n
npm run validate -- --quiet     # failures and summary only
```

Validation is read-only and exits non-zero on a failure. Node.js and Python 3.11+
are required: Python retains the AST and TOML parser checks. The default and
portable commands run natively on Windows, Linux and macOS without invoking Bash.
They report a partial result because they do not run `bash -n`; they never count
that check as passed. Full validation also requires Bash and checks every
`scripts/*.sh` file. CI must use `npm run validate:full`.
Set `CANONKIT_PYTHON` or `CANONKIT_BASH` to select an explicit interpreter when
automatic executable discovery is unsuitable.

The `validate` scripts first run `npm run format:check`, `npm run lint` and
`npm run typecheck`, so run `npm ci` once. `npm run format` applies Prettier to JS, TS, CSS and YAML;
`.prettierignore` says what stays untouched. List a commit that only reformats in
`.git-blame-ignore-revs`, by its hash on main: merge that pull request with a merge
commit, or after a squash or rebase merge replace the listed hash with the new one.

The lint covers unused code, undeclared names, import cycles and complexity.
`eslint-suppressions.json` records the functions that were already over the
complexity limit; `eslint.config.js` explains how that ratchet works. After
simplifying one of them, run `npm run lint:prune`.

The type check covers `bin/` through JSDoc, with no build step. Adoption is file
by file: only a file that starts with `// @ts-check` reports errors, under the
options in `tsconfig.json`. To add one, put the comment on top, run
`npm run typecheck` and annotate until it passes. `@types/node` is pinned to the
oldest Node major in `engines`.

### 2. Run validation in PowerShell

```powershell
npm.cmd run validate
npm.cmd run validate:full
npm.cmd run validate -- --quiet
```

Use `npm.cmd` if the local execution policy blocks `npm.ps1`; `validate:full` requires Bash on PATH.

The legacy `./scripts/validate.sh` entry point remains available in Bash and
selects full validation. Validation automates the harness-maintainer's protocol and checks the
conventions in [team.md](team.md#conventions):

- frontmatter — `name` matches the filename, `model` and `tier` declared and
  valid, `description` opening with "Use ...", including "Not for ..." and under 300 UTF-8 bytes (Claude
  Code lists the description of every installed agent on every turn: it is the
  delegation trigger, not a biography);
- structure — Mission, Responsibilities, Collaboration, Expected Output,
  authority, boundaries and risk: the team's **Risk scale** (in `AGENTS.md`) plus
  what the domain raises, or a domain-specific scale (performance-reviewer, specialists) — never a
  private copy of the generic one;
- bounded report — the Expected Output opens with the verdict, omits empty fields
  and has a line cap, because the report is re-read on every turn of whoever
  dispatched it;
- core does not name a specialist — a core agent installed in every project would,
  in most of them, point to an agent that does not exist; it points to the
  specialists the project installed;
- the veto rule — whoever declares a veto also says what to do when overruled;
- the core/specialist split — every agent declares `tier`, all have a summary line
  in   `reference/agents-block.md`, the roster lists no name without a file, and the
  roster's two sections match the declared `tier`; the README core table matches
  its names, order, ownership and authority;
- the escalation graph — no isolated core agent, and nobody escalating to a
  generic role ("the security owner") instead of a named agent;
- the roster and the routing block — every agent appears in the roster, the
  core/specialist split matches the installers, the authority column matches who
  declares a veto in their own file, the model rule matches the frontmatter, and
  the routing block points to `AGENTS.md` (without importing it) instead of
  repeating the table;
- skills cited by the blocks — every skill that `agents-block.md` or
  `routing-block.md` mentions must be shipped in `skills/`. The blocks load in
  every project of whoever installs; a skill that only exists on the package
  maintainer's machine becomes an instruction to call something that is not there;
- stack packs — `stack-packs/` matches the shared catalog, installed names are
  `canonkit-<stack>`, metadata is valid and every pack has a quality case;
- the npm package — `bin/cli.js` compiles, `files[]` includes `agents/` and
  `reference/` (the published CLI reads them at runtime, and a clone always has
  them — it is the packaging mistake that running from a clone never catches),
  `bin` points to the right file, LICENSE exists;
- Node and Python script syntax, shell-script syntax in full mode, and repository
  hygiene.

It checks the rule, not uniformity: `devops` uses "Operational authority", `harness-maintainer`
does not classify product risk, and both pass.

### 3. Run tests

```bash
npm run test:fast
npm test
```

`test:fast` runs unit and light-integration tests in `test/*.test.js`; `npm test`
also runs `test/e2e/*.test.js` and is the publish gate. Tests use the real CLI in
a throwaway `HOME`.

`npm test` is what `prepublishOnly` and CI run. Use `test:fast` while editing and
`npm test` once after your last edit. The end-to-end files live in `test/e2e/`;
a file that spawns the CLI for most of its tests belongs there, and moving it is
all it takes to change its tier.

No mocks: the failure this installer can actually cause is writing the wrong bytes
into a file you already had — `~/AGENTS.md`, `~/.claude/CLAUDE.md`, a project's
`AGENTS.md` — and a mocked filesystem proves nothing about that.

Tests spawn the CLI only through `test/helpers/cli-harness.js` (`runCli`,
`startCli`); a structural test fails if a test file spawns `bin/cli.js` itself.
The harness gives each run a clean environment and a `PATH` with no `claude` or
`codex`, so runtime discovery never executes your own binaries; a test that needs
one puts a stub on its own `PATH`. On Windows it also stubs the ACL tools
(`test/support/stub-acl.mjs`, a `node --import` preload; production code has no
switch for it). The real ACLs are covered, with no stub, by
`test/e2e/acl-windows.test.js`; a test that is about permissions passes
`realAcl: true`. Shared fixtures for the `cli-*` files are in
`test/helpers/cli-fixtures.js`.

`scripts/`, `test/`, `evals/` and `docs/` do not go into the npm package — the
tarball carries `bin/`, `agents/`, `reference/`, `hooks/`, `dashboard/`, `skills/`,
`stack-packs/`, `tools/`, the README and LICENSE. These checks belong to the clone.

## Module map

Test names are files in `test/`, without `.test.js`.

`bin/`, from the bottom layer up. A module imports only from lower-numbered
layers (JSDoc type imports aside), and no module imports `cli.js`
(`test/bin-boundaries.test.js`; import cycles fail the lint).

| Layer | Module | Owns | Tests |
|---|---|---|---|
| 0 | `paths.js` | package folders, hook file lists, block markers, harness home and settings paths | through the CLI: `e2e/cli-install`, `e2e/cli-hooks` |
| 0 | `exec.js` | starting another program: safe `PATH` lookup, no shell, Windows binaries on WSL | `exec`, `e2e/cli-wsl-resolvers` |
| 0 | `agent-access.js` | the `access:` levels of agent sources and their Claude Code restriction | `agent-access` |
| 0 | `change-rows.js` | rendering current/recommended rows | `recommended-models` |
| 0 | `recommended-models.js` | recommended model and effort per need level | `recommended-models` |
| 0 | `claude-hooks.js` | recognizing and migrating canonkit's Claude Code hook entries | `claude-hooks` |
| 0 | `doctor-report.js` | the short `doctor` report | `doctor-report` |
| 0 | `install-report.js` | the grouped `install` summary | `install-report` |
| 0 | `install-manifest.js` | install receipts, lock, backups, recovery and uninstall | `install-manifest`, `e2e/uninstall` |
| 0 | `stack-packs.js` | the stack pack catalog and its project receipt | `e2e/stack-packs`, `eval` |
| 1 | `security.js` | security settings: parsing, recommendation, ownership and undo, environment, assessment | `security`, `e2e/security-cli`, `e2e/git-ignore-sandbox-files` |
| 2 | `managed-files.js` | safe reads, managed blocks, copies that keep a local edit | `e2e/cli-install`, `e2e/cli-doctor` |
| 2 | `model-config.js` | the person's model choices, how they resolve and the copy Claude Code reads | `model-config`, `model-choices-copy` |
| 2 | `model-discovery.js` | asking each harness which models it offers | `model-discovery` |
| 3 | `agents.js` | parsing `agents/*.md` and rendering them per harness | `agent-access`, `e2e/cli-install` |
| 3 | `hook-wiring.js` | installing, wiring, unwiring and checking the runtime hooks | `e2e/cli-hooks`, `e2e/cli-doctor`, `e2e/uninstall` |
| 3 | `sandbox-files.js` | sandbox placeholder files, `git-ignore-sandbox-files`, the safe `git` call | `e2e/git-ignore-sandbox-files`, `e2e/cli-tools` |
| 3 | `models-command.js` | `models refresh`, `show`, `setup` and the model checks of `doctor` | `models-command` |
| 4 | `tools.js` | `tool add` and `tool remove` over the `tools/` registry | `e2e/cli-tools`, `unsafe-write-root` |
| 4 | `install-catalog.js` | the only destinations install may write and later remove | `e2e/uninstall`, `e2e/cli-install` |
| 5 | `doctor.js` | the read-only `doctor` checks | `e2e/cli-doctor`, `e2e/security-cli` |
| 6 | `cli.js` | argument parsing, the install flow and command dispatch | `e2e/cli-*`, `bin-boundaries` |

`hooks/` is CommonJS (except the OpenCode plugin) and imports nothing from `bin/`:
it is copied into each harness's folder and runs from there.

| Module | Owns | Tests |
|---|---|---|
| `canonkit-hook.js` | the gates and the activity log; the Claude Code entry point | `canonkit-hook`, `hook-core`, `dashboard` |
| `canonkit-codex.js` | the Codex adapter over that core | `hook-codex` |
| `canonkit-opencode.js` | the OpenCode adapter over that core | `hook-opencode` |
| `opencode-plugin.mjs` | the OpenCode plugin that loads the adapter | `hook-opencode` |

## Stack packs

Edit `stack-packs/<stack>/SKILL.md`, not a consuming project's generated copy.
Packs can supply language/framework or design-practice knowledge. Keep each source
self-contained in one `SKILL.md` under the current lifecycle; optional knowledge
creates no owner, automatic installation or mandatory dispatch.
Its YAML name is `canonkit-<stack>`, matching the installed directory; the short
source ID is the argument to `canonkit add`. Keep pack sources outside `skills/`,
whose direct children are automatically installed at user scope.

`bin/stack-packs.js` is the single catalog and implements the project receipt,
lock and per-file pending intent. Destinations derive from that catalog, never
from paths in the receipt. New target files require a deliberate catalog and
receipt-compatibility decision; do not discard descriptors for previously owned
files. Keep project receipt logic separate from the global install manifest.

Use `test/e2e/stack-packs.test.js` for installation/removal, isolation, local-file
preservation, dry-run, links, lock contention and interrupted-operation recovery.
Each pack needs a quality fixture declaring `stackPack` in
`evals/quality-cases.json`. `test/eval.test.js` checks explicit content loading
and lexical calibration, not behavioral efficacy. Run `npm test`,
`npm run validate`, `npm pack --dry-run` and the quality runner's `--dry-run`.
Real-model evals remain manual and need authorization when they incur cost.

Re-add a pack in a consuming project to update intact installed copies; a core
reinstall does not update it. Retain `.canonkit/stack-packs.json` with copies
whose ownership should survive a checkout or clone. This project receipt stores
IDs/hashes/pending metadata; the global `~/.canonkit/` backups discussed below
may contain private configuration. Neither kind of lock is versioned.

## Global install receipts

`bin/install-manifest.js` implements the schema-1 global manifest, exclusive lock,
one pending operation, private backups and recovery. `installCatalog()` in the CLI
is the closed destination allowlist, derived from shipped artifacts. Manifest paths
never grant write authority. Keep provenance across repeat installs; preexisting
identical files remain observed, and shared owners are released individually.
Activity history is user data outside the uninstall-owned artifacts.

When removing or renaming a distributed artifact, retain its descriptor (ID, root,
relative path, owners and any markers/undo function) in
`RETIRED_GLOBAL_ARTIFACTS`. Add an upgrade fixture that loads the previous manifest,
preserves its receipt and uninstalls the retired artifact. A schema change requires
an explicit migration; unsupported schemas and unrecognized IDs refuse writes.
Never broaden the allowlist using paths read from a manifest.

The lifecycle tests are `test/e2e/uninstall.test.js`. Keep tests for interruptions at
intent/mutation boundaries, concurrent config edits after preflight, protected
backups, shared owners and per-harness wiring. Final unwiring changes require
independent security review. Paid routing/quality evals are not needed for uninstall.

Do not commit a user's `~/.canonkit/` state or `.local*.bak`/dated config backups.
They can contain private configuration and credentials.

## Do not version

- tokens, `.env`, auth profiles, credentials
- caches, logs, local databases
- any file generated by the runtime
- personal data: anyone can download canonkit, so no local usernames, machine paths or
  names of private projects, in audits and handoffs too. A fact about one machine goes
  in `~/AGENTS.md`, outside the managed markers. The project's public identity (author,
  repository URLs, trusted publisher) stays.

## Verificar

```bash
npm run validate
npm test
```
