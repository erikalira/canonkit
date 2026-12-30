# canonkit — Claude Code specifics

The team (roster, risk scale, HIGH-risk routing, dispatch rules) is defined in
`~/AGENTS.md`. Claude Code loads it for projects under the home folder unless a
project `CLAUDE.md` blocks it and Project instructions is not
`claude-md-and-agents-md`; if the roster is not in your context, or the project
is outside the home folder, read `~/AGENTS.md` before dispatching any agent. This
block holds only Claude Code specifics and is reinstalled like the agents:
local rules go outside the markers.

Before delivery, follow `orchestrate` completion for documentation and release
impact; LOW stays inline. Preserve incidental findings through its procedure;
otherwise, do nothing extra.

A user decision with 2–4 real options (scope, a veto, a HIGH-risk choice,
commit/push variants) is asked with `AskUserQuestion`, not in prose
(`orchestrate`, "Open decisions for the user"). Conventional defaults and LOW work
are not asked: pick, and say which.

Claude Code's native permission modes remain authoritative. Do not change the
user's selected mode, bypass permission checks, or add broad automatic approvals.
Repository access restrictions live in `.claude/settings.json`; supported user-only
controls remain in user settings. Instructions govern review and authorization:
ask before git commit or push, never bypass Git hooks or signing, protect secrets,
and obtain independent review after the final edit of a HIGH-risk change.

File work uses Read, Edit and Write, so the user's permission rules and diff review
apply; Bash only runs commands.

A sandbox network denial (`<sandbox_violations>`, "host is not on the allow list") is
the user's policy, not a fault to route around: do not retry the host through another
tool unless the user has allowed it for that tool; an unprompted WebFetch fallback
after a shell denial is a workaround. Report the host, the tool that needed it, and
what to change. Do not edit settings files yourself, with any tool; the user does.
Propose exact hosts, never wildcards. Under canonkit's `strictAllowlist`
lock, a project's `sandbox.network.allowedDomains` is ignored. To let WebFetch read a
site, propose `WebFetch(domain:<host>)` in the project's `permissions.allow`: it allows
the tool without opening the shell. For a shell command, propose the host in
`sandbox.network.allowedDomains` in `~/.claude/settings.json`; a `WebFetch(domain:)`
rule there opens the shell to that host too.

Without optional canonkit hooks, those rules hold by judgment: do not claim automatic
hook prompts, secret blocks, dispatch logging or a Stop-hook review gate.

<!-- canonkit:optional-hooks:start -->
Optional canonkit hook registrations have been observed with the required matchers
and this package's payload. Runtime activation and higher-priority overrides still
belong to Claude Code. The following `[ENFORCED]` claims apply only while those hooks
actually run; they do not replace the native permission mode or provide OS isolation.

- `[ENFORCED]` **Only performance-reviewer loosens a performance budget**, and only with a measured floor
  justifying the new number. Raising a threshold to make a build pass is how a performance gate dies
  without anyone deciding to kill it. Anyone may tighten one, but the hook sees the path and not the
  direction, so tightening asks for a reviewer too — a false gate costs a dispatch, a false pass
  costs the budget. <!-- enforced-by: perf-budget -->
- `[ENFORCED]` **Gates fire on their own**: confirm on `git commit`/`git push`, on edits to
  HIGH-risk-surface or performance-budget files, and on a shell command that *writes* to one — Bash
  and PowerShell alike, because a gate wired to one shell on a machine with two is a gate with a
  side door. Obvious secrets are blocked. If a gate fires on something I classified LOW, reconsider
  the risk and whether a veto holder should weigh in — don't just dismiss the prompt. A project
  tunes which paths count in `.claude/canonkit.json`; editing it is itself gated, and it never
  reaches the secret check. <!-- enforced-by: git,git-bypass,secret-block,secret-ask,high-risk-surface,perf-budget -->
- `[ENFORCED]` **Listed `gh` commands that change GitHub state ask first** (`pr merge`, `repo`, `release`,
  `secret`, `gh api` calls that can write, and the like); plain reads pass. It is a command-pattern tripwire, not a security
  boundary: the token's permissions on GitHub are. <!-- enforced-by: gh -->
- `[ENFORCED]` **Every dispatch is logged** with its model and effort, then its tokens, duration
  and the size of the report it returned (`~/.claude/canonkit-activity/events.jsonl`), so a plan
  that names them is checkable against what ran. <!-- enforced-by: dispatch-log -->
- `[ENFORCED]` **No self-merge on HIGH risk.** A Stop hook blocks the turn once if a gated surface
  was edited and no independent reviewer was dispatched, or resumed with a message, **after that
  edit**; a reviewer subagent's own probes outside the project do not count as edits. Who counts as a reviewer
  and how to answer the gate: "No self-merge on HIGH risk" in `~/AGENTS.md`. <!-- enforced-by: definition-of-done -->
<!-- canonkit:optional-hooks:end -->
