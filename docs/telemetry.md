# Dispatch metrics, context contributors and the dashboard

The Claude Code hook records numbers and metadata about what each session spends,
including paths and identifiers in some event types. New records omit dispatch
descriptions (`task`) and command fragments (`detail`); older records may retain
them until rotation. New `gate` records still keep the `project` and, when a gate
fired on a file, that `file` (secret-looking files included). No existing logs are
rewritten or deleted by this change.
Hook telemetry stays on your machine, in `~/.claude/canonkit-activity/`. Optional
[Learning Loop contributions](learning-loop.md#contributing-a-general-improvement)
send only user-reviewed, explicitly authorized sanitized issues, not raw logs.

## Dashboard

`install` copies the dashboard to `~/.claude/canonkit-dashboard/`. Run:

```bash
node ~/.claude/canonkit-dashboard/serve.js              # Linux, macOS and Git Bash
node $HOME\.claude\canonkit-dashboard\serve.js          # Windows (PowerShell)
```

PowerShell does not expand `~` in arguments to external programs: with `~/`, Node
looks for the file inside the current folder and fails with `MODULE_NOT_FOUND`.

Then open `http://127.0.0.1:4317`. The Activity overview groups dispatches by
(model, effort) and by agent, with dispatch counts, average tokens, report size
and duration.

The main page is the **Execution Graph**. It shows observed Claude Code
dispatches and gate events for the selected sessions, each in its own lane, with
a detail inspector and a filterable timeline merged across those sessions. The
separate Activity overview keeps the existing metrics and context-contributor
views. From a source checkout, run
`npm run dashboard:build` before starting the server; published packages contain
the compiled assets. The frontend toolchain is a development dependency and the
installed dashboard runs with Node alone.

### Execution read model, schema version 1

`/execution.json` projects retained hook records into a versioned, allowlisted
read model. Its top level contains `schemaVersion`, `generatedAt`, `sessions`,
`agents` and `observations`. Each observation carries a timestamp, runtime, source,
confidence, optional session/dispatch/agent identifiers, event type and a small
type-specific `data` object. `eventId` is `null` because the source log has no
stable event ID; dispatch lifecycle records correlate by their observed session
plus source dispatch ID. A stop event joins only when its runtime agent ID maps
to exactly one dispatch in that session. Dispatch state is derived from every
retained event, but the emitted `observations` arrays (top level and per session)
keep only the latest 300, as `/events.json` does; each session also reports
`observationCount` and `omittedObservations`. Invalid identifiers, malformed timestamps, arbitrary event
fields, prompt/task text, tool results, paths, project names and transcript
content are omitted.

The model only includes events the hook already emits: `prompt`, `gate`,
`agent_start`, `agent_launch`, `agent_end`, `agent_stop` and `agent_resume`.
Dispatch starts and ends use the session plus dispatch ID. A stop can close a
dispatch only when its runtime agent ID identifies exactly one dispatch in that
session. Resume targets do not carry an ID and therefore remain uncorrelated.
Cumulative `agent_end` lines for one dispatch are read in timestamp order; the
latest cumulative record wins, including when a measurement is missing. A
stop/end means the execution ended, not that its work succeeded or passed
review. Agent presence is projected only where a real
runtime agent ID links to a dispatch; it describes an active or ended invocation,
not code-writing activity, task quality or review.

Execution state, workflow state and approval state are separate. Gate records
are classified by their observed rule: some indicate an allow, some a block, and
some a request for confirmation. The log does not record the user's response,
so approval remains unknown. LOW, MEDIUM and HIGH routes are shown in a separate
reference view as conditional CanonKit guidance; no route is selected from
runtime data. Nodes in those reference routes stay unknown.

The current hooks do not provide a stable project ID, worktree, branch, OpenSpec
change link, Graphify freshness signal, or full Codex/OpenCode/Copilot execution
stream. Those fields remain unavailable. In particular, a project basename is
not used to merge sessions. The execution view adds no hooks, starts no sessions,
scans no OpenSpec/Graphify data and collects no telemetry of its own (it reads
the records the hook already writes; the new dispatch cost fields are described
under [Stable fields](#stable-fields)). Runtime adapters, richer
evidence links, and the future Agent Office remain roadmap work; the Agent Office
is not implemented here.

The dashboard binds to `127.0.0.1`, validates loopback `Host` and same-origin
`Origin` headers, serves only compiled files under its static directory, and
does not enable CORS. New JSON uses a `nosniff` response; the compiled page has a
restrictive content policy. The older Activity page retains its inline script
under a path-specific policy for compatibility.

### Sandboxed commands

The folder is yours to read: you, and anything you run outside the Claude Code
sandbox, can read it, as can other local users if your file permissions allow.
When the sandbox denies reads of your home directory, sandboxed commands (an
agent that runs the dashboard, or the Learning Loop reading telemetry) cannot
see it, and canonkit leaves it that way unless you opt in. Opening it means:

> Every sandboxed command could read your activity history: session IDs, project names, agent names, tool names, models, token and size counts, timestamps, and the paths of files that gates flagged, including secret-looking files. Older records can also hold the first 80 characters of commands and dispatch descriptions. It holds no prompts and no tool output.

That includes a command run by an agent following injected instructions. The
**No, customize** review of `canonkit install` offers the read exception, with
"Keep closed" preselected; no other path adds it. When a loaded settings scope
enables the sandbox and canonkit is installed for Claude Code, `canonkit doctor`
shows the current state as an OK line, open or closed; otherwise it says nothing
about it. The entry, its user-settings location and
the symbolic-link rule are in [tools.md](tools.md).

Running the dashboard from your own terminal needs no exception. Observed once,
after opening the folder: a sandboxed `curl` could not reach a dashboard that
another sandboxed command served on `127.0.0.1:4317`, while a browser outside the
sandbox could. So an agent-run dashboard may not be reachable from other
sandboxed commands; canonkit does not work around this.

## Engineering baseline coverage

Reuse the existing measurements for engineering questions; no second collector
or dashboard is needed:

| Question | Available evidence / limit |
|---|---|
| Tokens per dispatch | Transcript-derived token fields, with output only a floor and missing data kept null. |
| Estimated financial cost | Not calculated: requires verified model prices and a policy for incomplete output counts. |
| Delegation time | `duration_ms`; cumulative ends must be deduplicated. |
| Report size | `report_chars`, not the report text. |
| Tool-result volume | Recognized textual payload chars/lines, separately for main and subagent contexts. |
| Dispatch frequency | Counts within the displayed retention/time window, not a lifetime rate. |
| Context growth | Exact growth is UNMEASURED; payload/report sizes are contributors, not tokenized context or growth deltas. |

These signals do not establish task success, review quality, human approval or
false-positive rates. Missing or rotated records are coverage limits. See
[offline protocol fixtures](evals.md#engineering-protocol-fixtures) for the
separate deterministic baseline, which does not measure model behavior.

## Dispatch metrics

Each subagent dispatch becomes two lines in
`~/.claude/canonkit-activity/events.jsonl`, linked by `id` (the `tool_use_id`):
`agent_start` (agent, `model`, `effort`; empty = inherited the
default) and `agent_end` (resolved model, duration, input / output / cache read /
cache write tokens, number of API calls, and `report_chars`, the size of the
report that came back into the dispatcher's context — it is re-read on every
later turn, so it is a cost separate from what the subagent spent). Only numbers
and metadata — never the text of the prompt or the result.

### Stable fields

Other tools may read these. There are two files in `~/.claude/canonkit-activity/`,
each rotating at 2 MB to a single `.1`:

- `events.jsonl` holds only low-volume enforcement and dispatch events;
  high-volume measurement events never go there, because the Stop gate reads it
  and a large volume would push the session's gates out of it.
- `tool-results.jsonl` holds `tool_result` (fields under
  [Context contributors](#context-contributors), below).

Up to 1.1.5, `tool_result` was written to `events.jsonl`; since 1.2.0 it goes to
`tool-results.jsonl`. The 1.1.5 lines stay in `events.jsonl` and its `.1` until
rotation pushes them out, and the dashboard reads both.

On every line: `ts` (ms since the epoch), `session` and `event`. In
`events.jsonl`, the events are `prompt`, `gate`, `agent_start`, `agent_launch`,
`agent_end`, `agent_stop` and `agent_resume`.

- `gate`: `kind` (`git`, `gh`, `git-bypass`, `shell-file-access`, `high-risk-surface`, `secret-block`,
  `secret-ask`, `perf-budget`, `excluded-by-config`, `context-size`,
  `definition-of-done`), `file`, `tool`, `project`; in `git` and `git-bypass`,
  older records may contain `detail` (the first 80 characters of the command).
  New records omit it. In `git-bypass`, `flag` identifies the denied flag family
  without config values or short-option message suffixes; in `excluded-by-config`, `glob`; in
  `high-risk-surface`, `rule`, the rule that matched (`config`, `include`,
  `secret-path`, `strong`, `auth`, `migration`, `word`, `ambiguous`); in
  `definition-of-done` (the Stop gate blocked the turn), `files` (how many files)
  and `rules` (the rules of the gates that made it fire).
- `agent_resume`: `to`, `has_message` (boolean), `message_chars` (length of the
  resume message, `null` when absent; never its text) and `project`.
- `agent_start`/`agent_end`: `id`, `agent`, `model`, `effort`; in `agent_start`,
  also `brief_chars` (length of the dispatch prompt, `null` when absent; never its
  text); in `agent_end`, also `resolved_model`, `mode`, `duration_ms`,
  `tool_uses`, `tokens`, `report_chars` and, on background dispatches only,
  `complete`.
- `agent_end.tokens` carries, besides `api_calls`, `input`, `output`,
  `cache_read`, `cache_creation` and `total`: `cache_creation_5m` and
  `cache_creation_1h` (cache writes by lifetime; `null`, not 0, when no call in
  the transcript reports the split, so `cache_creation` stays the sum when
  present) and `first_call` (`input`, `cache_read`, `cache_creation`, `context` =
  their sum), the first API call of the dispatch: its cold-start floor, which the
  totals mix with every later call.
- `complete` (background `agent_end`): `true` when the current round's
  `SubagentHandback` entry was in the transcript, `false` when it never appeared within the 1.5 s wait, so
  the last API call may be missing from `tokens` and `report_chars` may come from
  the fallback. Foreground lines omit it. Lines from before this field have the
  race described below and no flag.

Readers must accept absent `task` and `detail` fields. The dashboard already
falls back to a generic dispatch label and omits absent command details. Agent
names, resume targets, project names and file paths still require sanitization
before sharing; omitting descriptions is not a guarantee that records are anonymous.

Unknown fields must be ignored by readers: new ones may appear without notice.

### One dispatch can have more than one `agent_end`

A continued or resumed agent writes a new line with the same `id` at every stop,
with **cumulative** tokens and duration. For cost, keep the last line per `id`
(that is what the dashboard does). Adding up every line counts the same work
again: on a real log, the naive sum gave 642M tokens against 495M deduplicated.

### Where the token numbers come from

Tokens are **summed from the subagent's transcript**, not read from the hook
payload: the `usage` that `PostToolUse` delivers describes only the last API call
(≈ the final context size) and underestimates exactly the dispatches with many
turns. On a background dispatch (the default), `PostToolUse` arrives at launch,
with no numbers, and `agent_end` is written on `SubagentStop`. If the transcript
cannot be read, `tokens` is `null` — never estimated.

Two limits, checked on a real transcript (2026-10-19). **Output is a floor**: the
transcript repeats, across several lines of the same call, the count from the
start of streaming, and for many calls the final count is never written. The hook
keeps the largest value seen per call; input and cache are complete. **In the
background, the report comes back through the `SubagentHandback` tool**, not as
the last text message, so `report_chars` measures the `message` of the last
`SubagentHandback` in the transcript and only falls back to
`last_assistant_message` when there is none.

**The final call can lag the stop.** At `SubagentStop` the last assistant entry
(the `SubagentHandback` call) is sometimes not yet on disk; before 2026-11-18 that
left `report_chars` null on about 60% of background lines and dropped the largest
call from the totals, so earlier totals are underestimates. The hook now waits
for it when it is missing: every 100 ms, for at most 1.5 s, rescanning only when
the file grew, and never when the handback is already there. If it still does not
appear, the line is written with `complete: false`. A resumed or continued agent
keeps one transcript, so only a handback after the latest prompt (a user entry
that is not a tool result) counts: an earlier round's is waited past like a
missing one, while `tokens` stay cumulative. Foreground dispatches do not
wait (their report comes from the `PostToolUse` payload); whether their totals
suffer the same lag is unmeasured. `CANONKIT_HANDBACK_WAIT_MS` shortens the wait
(capped at 1500) and exists for the test suite.

## Context contributors

The same `PostToolUse` writes to `tool-results.jsonl` a single `tool_result` line
per recognized textual result of `Read`, `Grep`, `Glob`, `Bash` and `PowerShell`,
on the **main thread** and **inside subagents**:

```json
{"ts": 1234567890000, "session": "synthetic-session", "event": "tool_result", "thread": "main", "tool": "Read", "tool_use_id": "toolu_01Abc", "chars": 1200, "lines": 40}
{"ts": 1234567890001, "session": "synthetic-session", "event": "tool_result", "thread": "subagent", "agent_id": "a1b2c3d4e5f6a7b8c", "agent_type": "software-engineer", "tool": "Bash", "tool_use_id": "toolu_01Def", "chars": 28000, "lines": 750}
```

`thread` says whose context received the result: `main` (the payload has no
`agent_id` key), `subagent` (a valid `agent_id` — the same one `agent_launch` /
`agent_end` record, and it is how the dashboard links the result to the dispatch)
or `unknown` (the key exists but the value is empty or invalid: it never becomes
main and is never attributed to an agent). A line **without** `thread` predates
the field and was only written for the main thread. `tool_use_id` (omitted when
missing or invalid) lets a reader drop the second line of a hook registered twice;
`agent_type` only appears when it passes the agent-type validator (the ID one plus
`.` and `:`, up to 128 characters, so that plugin agents like `plugin:reviewer`
keep their own row); a type with a space, slash or quote is omitted and the agent
shows up as `unknown`.

Only these fields are persisted: no content, input, prompt, command, path, project
basename or arbitrary status. `session` goes through the existing ID validator; a
missing/invalid session produces no measurement. `chars` uses UTF-16 units (like
`report_chars`); `lines` counts text lines, with CRLF counted once, no extra line
for a final terminator, and empty output is zero. For the shells, the numbers are
the sum of stdout and stderr, counted separately. Collection/write failures stay
silent and fail open. Gates and dispatch metrics are unchanged.

The contract was checked against `sdk-tools.d.ts` in
[`@anthropic-ai/claude-agent-sdk@0.3.300`](https://unpkg.com/@anthropic-ai/claude-agent-sdk@0.3.300/sdk-tools.d.ts)
and the local Claude Code 2.1.302 schemas (PowerShell and main-thread
identification). `Read` uses `file.content` when `type` is `text`; `Grep` uses
`content` in the `content`/`count` modes, or `filenames` in files mode; `Glob`
uses `filenames` joined by newline; the shells use `stdout`/`stderr`. Only
`agent_id` identifies a subagent; `agent_type` alone also exists on the main
thread with `--agent` and does not make it a subagent. Older runtimes without this
subagent identification have no guaranteed separation.

**Limits:** [PostToolUse](https://code.claude.com/docs/en/hooks#posttooluse)
exposes structured output, before the final formatting of the tool result: the
volume is the text in the payload, **not** tokens or exact context growth. It does
not include line prefixes, banners, images, other Read formats, or results of an
unknown schema. Those cases stay unmeasured, rather than an invented zero.
Truncated/persisted/background outputs measure only the text available in that
payload, without opening output files. There is no guaranteed exit code; success
or failure is not inferred from stderr. Tool failures that only produce
`PostToolUseFailure` are outside this phase.

### In the dashboard

The **session overview** panel on the Execution graph page shows one card for
every session with **recent activity**: at least one observation within 15
minutes of the snapshot's `generatedAt` (`recentActivity` in `execution.json`).
A card lists the agents with an observed active dispatch, the dispatches without
an end signal, and the last event with its age. Recent activity does not mean a
session is running: the runtime emits no session-end signal, and a quiet session
can still be open. Sessions outside the window leave the panel but stay in the
Add session selector. Project and branch show as unavailable, since the hooks do
not record them.

You choose which sessions the graph shows. Each card is a toggle; by default the
graph shows every session with recent activity, and "Show all recent" returns to
that after a manual choice. Each shown session has its own lane, and the timeline
merges their events in time order, labelled by session. Nothing is inferred
between sessions: no edge or order connects one lane to another. With several
sessions, prompts, resumes and stops without a dispatch link collapse into one
"Runtime signals" node per session; the timeline still lists each one.

The **Context contributors** section has a "retained history" window (all
sessions, subagents grouped by agent type) and one per session. In each: tool
results received by the main thread × subagents × unidentified (chars, calls,
average); the main thread's context by tool (total, share, calls, average and
largest result), where "Agents" reuses `agent_end.report_chars`, keeping the last
cumulative report per session/dispatch; and each subagent with its tools. Main and
subagents are separate contexts: a subagent's result stays in its context, and
only the report goes back to main. In the retained window, "dispatches" per type
counts the subagents identified by `agent_id` (in a `tool_result`,
`agent_launch` or `agent_end`), not the rows of the dispatch table: an
`agent_end` without `agent_id` adds its report to "Agents" but does not enter that
count.

A subagent without a measured result shows up with the reason, never as zero:
`no tool use` (`agent_end.tool_uses` = 0), `insufficient data` (the session has no
line written by a hook that measures subagents — earlier history) or
`no measured result` (it only used tools outside the five, an unknown payload, or
it is still running). The denominator is only the volume measured in the retained
files (`tool-results.jsonl` and `.1`, plus the 1.1.5 lines still in
`events.jsonl` and `.1`), not the whole session if earlier data was already
dropped. No "Other" category is invented for unknown volume.

**Windows.** The top counters and the timeline use the **last 300 events**
(excluding `tool_result`) and count *started* dispatches; the per-model and
per-agent tables use **the whole retained history** and count *finished*
dispatches. The numbers differ when the history passes 300 events, when a dispatch
is still running or when its start has already left the log. The dashboard shows
where each window starts.

**Tokens.** The per-model and per-agent tables show, besides the averages, Σ total,
input, output, cache read, cache write, API calls and "cache read %" = cache read ÷
(input + cache read + cache write), summed over the dispatches that have tokens
(the "with tokens" column). Every API call resends the whole context, so cache
read is counted again on every call: Σ total is volume processed, not new tokens
nor cost. Output is a floor (see above) and appears with `≥`. There is no cost
calculation: it would need verifiable per-model prices and a methodology for the
incomplete output.

The tool-result volume, including the subagents', has its own retention in
`tool-results.jsonl` and does not shorten the gate and dispatch history in
`events.jsonl`. The more tools a session uses, the less time the *volume* history
covers.

### Collecting on an existing installation

Reinstall from this checkout and update **the existing** `PostToolUse` entry to
the [current matcher](hooks.md#events-it-must-be-registered-for), avoiding duplicate hooks (or run
`npx canonkit install --wire-hooks`, which updates the entry instead of adding a
second one). The installer warns if it finds the old `Agent|Task` matcher, but
without `--wire-hooks` it still does not write to `settings.json`. Editing the
installed copies does not replace changing the source in this repository.
