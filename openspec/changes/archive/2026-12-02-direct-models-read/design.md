# Design

## Context

See proposal.md for the motivation. Facts confirmed in the tree on 2026-12-02:

- Installed Claude Code agents keep `need: <level>` in their frontmatter next to `model:` and
  `effort:` (for example `~/.claude/agents/archie.md`). Install copies the source frontmatter
  and adds the person's choices to it.
- Generated Codex agents (`codexAgent` in `bin/cli.js`) carry `model` and
  `model_reasoning_effort` but no need level, and Codex lets the agent file win over spawn
  overrides.
- `bin/model-config.js` holds the reference resolution. Model and effort resolve independently,
  in the order project agent, project level, user agent, user level, inherit. It also rejects any
  version other than 1, does not follow links for the project file, caps file size, and accepts
  only short printable values.
- Install appends `~/.canonkit/models.json` (the file alone) to the user-level
  `sandbox.filesystem.allowRead`. `canonkit doctor` warns when the strict sandbox is on and that
  entry is missing.
- The Agent tool's `model` parameter takes aliases only (for example `opus`, `sonnet`, `haiku`).
  `effort` takes the effort levels.

## Goals / Non-Goals

**Goals:**

- A planned Claude Code dispatch gets the person's current choices using only file reads that the
  sandbox already allows.
- Keep the rules `models show` already applies (version gate, alias-only model, refusing links,
  naming project-sourced values) so that both paths give the same answer.

**Non-Goals:**

- No CLI change: no new command, no new resolved-cache file, no change to `models show` output.
- No need level written into Codex TOML files.
- No change to how install writes frontmatter or to the `allowRead` entry.

## Decisions

1. **The lead reads the files directly instead of the CLI writing a resolved cache.** A cache
   such as `~/.canonkit/resolved.json`, written at install or setup, would go stale the same way
   the frontmatter does, and would need its own `allowRead` entry. The source files are already
   readable, and the order has five steps. Rejected alternative: keep the CLI as a prerequisite
   and only widen the fallback. That keeps an `npx` call that usually fails in the sandbox.

2. **The need level comes from the installed agent file the dispatch will run**: the project's
   `.claude/agents/<name>.md` if present, otherwise `~/.claude/agents/<name>.md`. This is the
   same file the harness loads, so the level cannot disagree with it. Rejected alternative: a
   table of agent levels in the managed block. It would duplicate the sources and drift.

3. **Project root is the Git repository root** (`git rev-parse --show-toplevel`), or the current
   directory outside a repository. This matches `projectRoot` in `bin/model-config.js`.

4. **Validation the lead applies.** Before a file is used as a layer:
   - It must parse as JSON with `"version": 1`.
   - For the project file, check `test -L` with Bash: a link means the layer is skipped.
   - Values are used only if they look like a model or effort name. The Agent tool's own enum
     already rejects anything else, so no other format check is restated.
   - A skipped layer is named, with the reason, in the plan.

5. **The alias rule moves from `models show` fields to a plain rule.** Pass `model` only if the
   resolved value is an alias the Agent tool accepts. Otherwise omit it and let the frontmatter
   carry it, which install wrote from the same choice when the harness honors it.

6. **Project-sourced values stay visible.** A value that came from the project file is named as
   such in the plan. Giving a veto-holding reviewer a weaker model or lower effort than the
   user's own level is still raised with the person. The comparison is now against the user's
   file, read directly, instead of `canonkit doctor`.

7. **`models show` remains the verification path.** The skill says it may be run to confirm a
   resolution, and that its answer wins if the two disagree, because it is the reference
   implementation.

8. **Codex.** The agent file stays authoritative for the agent's own values, so the block drops
   the "run `models show` first" step. "Up" and "down" mean the `deep` and `light` levels, which
   do not depend on the agent's own level, so they are read from `harnesses.codex.levels` with the
   same precedence and passed as `model` and `reasoning_effort` spawn overrides where supported.

9. **Fallback naming.** "frontmatter (models show unavailable)" becomes
   "frontmatter (choices unreadable)", because the CLI is no longer the dependency.

## Risks / Trade-offs

- [The prose resolution drifts from `bin/model-config.js`] → The skill states the order once,
  points to `model-config.js` as the reference, and says `models show` wins if the two disagree.
  A test checks that the skill and the managed block name the same five-step order.
- [A cloned project's `.canonkit/models.json` lowers a reviewer's model] → The same safeguard as
  today: name project-sourced values and raise weaker reviewer choices with the person. A linked
  project file is skipped.
- [The lead misreads JSON or picks the wrong agent file] → The order is short. The plan names the
  model, effort and source layer, so the person can check them, as with `models show`.
- [Extra reads per dispatch] → At most three small files (agent frontmatter, two `models.json`).
  The project and user files can be read once per session while they are unchanged.

## Migration Plan

- Ship in the next minor release with a release note. Installed copies of the managed blocks and
  of the `orchestrate` skill update on the next `canonkit install`, and until then the old rule
  still works.
- Rollback: revert the block and skill text. No data or file format changes.
