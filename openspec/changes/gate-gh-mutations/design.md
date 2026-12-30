# Design

## Context

`decide()` handles shells in one path for Bash and PowerShell and already tokenizes commands (`shellSegments`, `commandIndex`, `CMD_PREFIX`) for the git gates. The `gh` gate reuses that path and sits after every other deny and ask.

## Goals / Non-Goals

Goal: a confirmation on the ordinary ways an agent writes to GitHub through `gh`, with no prompt on reads. Non-goal: containment.

## Decisions

1. **New kind `gh`**, not a reuse of `git`: the log and the mode maps stay truthful. It is not in the Stop gate's `GATED` list, the same as `git`.
2. **Parsed tokens only, no raw-text match.** A raw `gh pr merge` regex would fire on `grep "gh pr merge"` and break "reads never ask". Instead the parser recurses into: the script after any shell option cluster containing `c` (`bash|sh|zsh|dash -c`, `-lc`, `-ec`, `-o pipefail -c`), `eval`, `pwsh|powershell -Command`, and every `$( )` or backtick substitution, **including inside double quotes** (the tokenizer keeps a quoted string as one token, so it is scanned separately). Depth is bounded; exceeding it asks. The parser has its own `try/catch`, so a bug in it costs only this gate.
3. **`gh` is found** after env assignments and wrappers, by basename (`/usr/bin/gh`, `gh.exe`). Any flag, in separate, `=` and pasted forms, is skipped wherever it appears between `gh`, the group and the verb (`gh pr --admin=true merge 60`, `gh -R a/b pr merge`).
4. **Braces.** `shellSegments` splits on `{` and `}`, which would cut off later flags (`gh api repos/${R}/x -X DELETE`, `xargs -I{} gh api repos/{} -X DELETE`). For `gh` detection the tokenizer keeps a brace that is part of a word (an option only this gate passes; the text is not rewritten, so quoted queries are untouched). Bash: `{` groups only as a word of its own before a space. PowerShell script blocks need no space (`else{gh ...}`), so there only `${`, `/{` and `{}` count as part of a word. Redirections are dropped from the words. Tests pin each form.
4a. **`--help`** passes only when it is a flag of its own, not the value of another one (`--body --help` still merges): any preceding flag without `=` disqualifies it, as does a `--help=` anywhere (`--help --help=false` merges).
4b. **Placement.** The `gh` ask is the last check before `allow()`, after every deny (including `shell-file-access`) and every other ask, so a compound command still logs `high-risk-surface` and still opens the Stop gate.
5. **`gh api` method.** Explicit `-X/--method` (`-X DELETE`, `-XDELETE`, `-X=DELETE`, `--method=DELETE`, clustered `-iXDELETE`; the last one wins). Without it, any of `-f/-F/--raw-field/--field/--input` (all forms, clusters such as `-if a=b` included) means POST; otherwise GET. Ask unless the result is GET or HEAD.
6. **GraphQL** (endpoint `graphql`, `/graphql` or its full URL). The method rule does not apply. Allow only when **every** `query` field is inline, starts (trimmed) with `{`, `query` or `fragment`, and has no `mutation` word outside strings and comments. Ask when: there is any `--input` (it replaces the body); a query comes from `@file`, stdin or a variable, or is missing; the query holds `$(`, a backtick, `${`, a backslash, an unterminated string, or a `$name` the operation does not declare; or the endpoint carries a `?` query string (it could hold a second `query`). This is an allow-list: what cannot be read is treated as a write.
7. **Command list** (ask):

   | Group | Verbs | Why |
   | --- | --- | --- |
   | `pr` | `merge` | the reported problem |
   | `repo` | `create`/`new`, `sync`, `delete`, `edit`, `archive`, `unarchive`, `rename`, `deploy-key add/delete` | publishes a tree, overwrites a branch, visibility, access keys |
   | `gist` | `create`/`new` | publishes files |
   | `release` | `create`/`new`, `edit`, `delete`, `delete-asset`, `upload` | publishes to users; can create tags |
   | `secret`, `variable` | `set`, `delete`/`remove` | change what CI runs with |
   | `workflow` | `run`, `enable`, `disable` | can deploy; can switch required checks off |
   | `ssh-key`, `gpg-key` | `add` | persistent access to the account |
   | `auth` | `token`, `status --show-token` | prints the owner's token into the transcript |
   | `alias` | `set`, `import` | creates a name that hides any of the above |
   | `extension`/`ext` | `install`, `upgrade` | runs third-party code with the `gh` token |

   Built-in aliases of each verb count (`remove`, `new`, `ext`, `extensions`); confirm them against the installed `gh` while implementing. Left out on purpose: `pr create/comment/close/edit`, `issue *`, `run rerun/cancel/delete`, `cache delete`, other `auth` verbs. They are part of the normal PR flow or outside this change's threat.
8. **Codex and OpenCode: `text`.** A Codex ask fails open, and a deny would remove `gh pr merge` from interactive users. Their blocks state the rule. No OpenCode permission rules: patterns cannot tell a `gh api` GET from a write.

## Limits (to be written in the docs)

Not seen: `curl`/`Invoke-RestMethod` with a token, pre-existing aliases (`gh alias list`) and extensions, scripts and `python -c`, variables (`$GH pr merge`), `$(which gh)`, `/usr/bin/env gh`, `Start-Process gh`, heredocs piped into a shell, `ssh host`, `cmd /c`, `$'...'` quoting, `$(...)` in a PowerShell `@"..."@` here-string, brace expansion (`gh {pr,merge}`), `find -exec`, MCP GitHub tools, and the `Monitor` tool, which runs shell commands and is not in the hook matcher. The hook fails open on internal errors and applies only when wired. Do not document "ask means denied" for auto mode as fact until task 4.2 has confirmed it.

**The boundary is on GitHub's side.** An agent with the owner's login can do what the owner can, including deleting a ruleset. What actually limits it: a token without the Administration permission for unattended runs, or a separate machine account without admin or bypass. A "require a pull request" rule with zero approvals does not stop the same identity from merging its own PR.

## Risks / Trade-offs

- False prompts on a GraphQL query read from a file: accepted; inline the query.
- Unattended jobs that call `gh release` or `gh workflow run` start failing: release note.
- Evidence that an ask is a denial headless: observed in an unattended `claude -p` run where the git gate's ask was refused; the documentation states that calls needing approval are denied in `-p`, and states less precisely how a hook ask behaves in auto mode. Task 4.2 checks it.

## Migration / Rollback

Ships with the next `install`. Rollback: revert the commit and reinstall; no stored data changes.
