# Tasks

## 1. Claude Code rule in the orchestrate skill

- [x] 1.1 Rewrite the Claude Code bullet in `skills/orchestrate/SKILL.md`:
  - Read `need:` from the agent file the dispatch will run, the project `.claude/agents/<name>.md`
    first, otherwise `~/.claude/agents/<name>.md`.
  - Read `<repo root>/.canonkit/models.json`, after `test -L`, and `~/.canonkit/models.json`.
  - Apply project agent → project level → user agent → user level → inherit, for model and effort
    independently.
  - Pass `model` only for an alias, and omit inherit.
  - Name project-sourced values, and raise any weaker reviewer choice against the user's file.
  - Say that `models show` is optional verification and wins on disagreement.

  Verify: the scenarios "CLI unavailable inside the sandbox", "Choice changed after the last
  install" and "Model value is not an alias" can each be followed in the text without `npx`.
- [x] 1.2 Replace the "When `models show` cannot run" bullet with the degradation rule:
  - Skip a missing, unparsable, non-version-1 or linked (project) file, and name it with its
    reason.
  - With no usable layer, pass nothing, name the dispatch "frontmatter (choices unreadable)" and
    point to `canonkit doctor`.

  Verify: the three scenarios of "Unreadable choice files degrade to the agent file" are covered
  by the text.
- [x] 1.3 Update the "Up or down" bullet to read the `deep` or `light` level from the same files,
  and the closing note about install-written `model:`/`effort:`. Verify by rereading the section:
  no remaining sentence makes `models show` a prerequisite.

## 2. Codex rule

- [x] 2.1 Update the Codex bullet in `skills/orchestrate/SKILL.md` and the model bullet in
  `reference/codex-block.md`:
  - The agent file is authoritative for the agent's own values.
  - Do not require `models show`.
  - For up or down, read `harnesses.codex.levels.deep|light` with the same precedence and pass
    `model` and `reasoning_effort` spawn overrides where supported.
  - Keep the reinstall note for project core overrides.

  Verify: both Codex scenarios of "Codex dispatches do not depend on the CLI" are covered.

## 3. Managed AGENTS.md block

- [x] 3.1 Rewrite the orchestration rule in `reference/agents-block.md`:
  - The dispatch names model and effort resolved from the agent's `need:` and the choice files,
    in the five-step order, never from memory.
  - The up/down guidance stays.
  - The fallback is "frontmatter (choices unreadable)".
  - The procedure lives in the `orchestrate` skill.

  Verify: `npm test` passes, including the install and roster tests that read the block.
- [x] 3.2 Add a test, in the existing suite that reads `reference/agents-block.md` and
  `skills/orchestrate/SKILL.md`, asserting that:
  - both name the order "project agent, project level, user agent, user level, inherit";
  - neither contains "models show unavailable".

  Verify: the test fails against the old text and passes against the new.

## 4. Documentation

- [x] 4.1 Update `docs/install.md`: the dispatch section around `models show --json` and the
  sandbox section around line 298, to say that dispatches read the files directly and `models
  show` is for inspection. Update `README.md` if it presents `models show` as required. Verify:
  `grep -n "models show"` in both files shows no sentence that makes it a dispatch prerequisite.
- [x] 4.2 Add a release-notes entry in the next unreleased version's file under
  `docs/release-notes/` that covers:
  - what changed for npx-only users;
  - the new fallback name;
  - that a reinstall refreshes the installed block and skill.

  Verify: the entry links to `docs/install.md` and names no internal file outside the published
  docs.
- [x] 4.3 Spencer drift check across the skill, both blocks, `docs/install.md`, the README and
  the release note. Verify: Spencer reports no contradictions, or they are fixed.

## 5. Integration

- [x] 5.1 Manual check in a sandboxed Claude Code session where `npx canonkit` is unavailable:
  plan a dispatch of one `standard` and one `deep` agent and confirm that the planned model and
  effort match `~/.canonkit/models.json`. Then compare with `canonkit models show --json` where
  it can run. Verify: record the result in this change's `evidence.md`.
- [x] 5.2 Run `npm test`, then `npx canonkit validate` or the project's equivalent check. Then run
  `openspec validate direct-models-read --strict`. Verify: all three pass.
