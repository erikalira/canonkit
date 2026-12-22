# Design

## Context

See proposal.md for motivation. The name is the identifier everywhere:

- `agents/<name>.md` must match its `name` (`bin/agents.js`); installed files,
  Codex TOML and Copilot `.agent.md` derive from it.
- `bin/install-catalog.js` lists core names (`PROJECT_CORE_NAMES`).
- `hooks/canonkit-hook.js` recognizes reviewers with a name regex (`REVIEWER`).
- `models.json` keys overrides by `harnesses.<h>.agents.<name>`.
- `dashboard/activity.html` maps names to label and color.
- Specialists are added per project and listed in the project's managed block.
- Install already preserves some unowned files and reports "possible older
  copies" (`olderCopies`, `bin/cli.js`); that matcher uses current names only.

## Goals / Non-Goals

**Goals:** role names as the only installed identifiers; an upgrade that never
deletes or overwrites a person's work.

**Non-Goals:** changing authority, access, need levels, risk rules or routing;
merging roles; generic worker/reviewer profiles (`software_factore.md` §28);
selective delegation (§22) and knowledge skills (§23); installing alias agents;
rewriting logs, audits or release notes.

## Decisions

- **One rename table, one module.** The old→new map lives once, next to the agent
  loader, and serves cleanup, `add`/`remove`, model-choice lookup, doctor and the
  older-copy matcher. `hooks/` and the dashboard are distributed standalone and
  keep their own copy, checked against the table by a test.
  Alternative, a `formerly:` frontmatter field: it would not reach the hooks or
  the dashboard either, and would ship history into every agent file.
- **Clean cut, no alias agents.** Aliases cost description tokens every turn and
  let routing pick either. Kept old files are the person's, and are reported.
- **Retired descriptors stay in the catalog.** `InstallManifest.validate` rejects
  a receipt with an unknown id, so without them 4.0 cannot read any 3.x receipt
  and every install, uninstall and doctor run stops. The table generates them for
  the four global agent formats, the project Codex overrides and the renamed
  `skills/orchestrate/roles/` files. A fixture of all 3.4.0 ids guards it.
- **Deletion needs a receipt.** Ownership is a `created` or `modified` record
  plus an unchanged hash; `observed` is not ownership. `retire()` today requires
  `preserveModified` and does not check provenance, so the retired descriptors
  set the flag and `retire()` detaches `observed` entries. Comparing with the
  current source cannot work: every renamed file differs at least in `name`.
- **Collision needs an explicit check.** `manifest.write` backs up and overwrites
  an unrecorded file, so the four user-level writers skip one that exists with no
  record.
- **Specialists have no receipt.** `add` and `remove` delete old-named copies, as
  `remove` does today and as the project block warns ("copies the next add
  overwrites"). Install does not touch them.
- **Read-time alias for choices.** Rewriting `models.json` on read would edit a
  repository file for the project layer. The `orchestrate` skill, which reads the
  files directly at dispatch, gets the same fallback. Setting or clearing a
  role's choice drops the old key, or a cleared choice would come back.
- **No fuzzy matching for old names.** `olderCopies` stays, now matching the exact
  file stem against the new and old names from the table; it no longer splits
  filenames into words, which cannot match a hyphenated name.
- **Persona labels only in the dashboard.** No new frontmatter field: the
  dashboard is the single consumer.
- **Role names in prose too.** Managed blocks and agent bodies stop using
  personas, so instructions and identifiers cannot drift apart.

## Risks / Trade-offs

- [Role names are common; a person may already have `architect` or
  `software-engineer`] → never overwrite an unowned file; report it at install and in
  doctor.
- [A team member on the old version and one on the new share a repository] →
  project files carry both names until both upgrade; release notes say so.
- [Custom instructions still say "call Gard"] → release notes with the table;
  CanonKit does not edit text outside its markers.
- [A blind search-and-replace corrupts words: `pipe` (stdio), `echo` (shell),
  `bob` (sudo example), `nova`] → replace by reviewed occurrence, not globally.
- [Old names in the gate accept a user's own agent called `quinn`] → same as
  today.
- [Large diff over tests and eval cases] → one change, no behavior edits mixed in.

## Migration Plan

1. Release as 4.0.0 with the table and required actions.
2. The person runs `install` again (and `add` in projects with specialists).
3. Rollback, since 3.4 also rejects receipts with new ids: with 4.0, run
   `uninstall --project` in each project with Codex overrides (global `uninstall`
   keeps project receipts), then `uninstall`, then install 3.4.x.

Accepted limit, to record in the ADR: files recorded as `observed` (installed
before 2.3.0 and never changed since) keep old and new agents side by side until
deleted by hand. Doctor lists them.
