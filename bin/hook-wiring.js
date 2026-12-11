/**
 * The runtime hooks of Claude Code, Codex and OpenCode: copying them, wiring
 * them into each harness's own configuration, undoing that wiring, and the
 * upgrade from the pre-rename hook.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { readFile } from "node:fs/promises";
import os from "node:os";
import { HOOK, HOOK_FILES, HOOKS_DIR, pathKey, tilde, slash, settingsPath, codexHome, opencodeDir, OPENCODE_PLUGIN, plain, claudeHome } from "./paths.js";
import { copyKeepingLocal, readRegularText, readRegularSync, toEol, usesCrlf, securityDigest, esc } from "./managed-files.js";
import { readSettingsText, readSecurityBytes } from "./security.js";
import { readWindowsRoots, resolveBin, windowsOnlyHits, binVersion, display } from "./exec.js";
import { migrateClaudeHooks } from "./claude-hooks.js";

// Every event each hook must be registered under, with the matcher it needs
// there (null: no matcher). Checked per event, not per file: a hook wired to
// some of its events half-works, which hides better than not working — the gates
// fire, so nobody goes looking for the dispatch metrics that are never written.
// SendMessage is there for the Stop gate: a reviewer resumed after the last
// gated edit is a review after it.
const HOOK_EVENTS = {
  [HOOK]: {
    PreToolUse: "Edit|Write|MultiEdit|NotebookEdit|Bash|PowerShell|Agent|Task|SendMessage",
    PostToolUse: "Agent|Task|Read|Grep|Glob|Bash|PowerShell",
    SubagentStop: null,
    UserPromptSubmit: null,
    Stop: null,
  },
};

/**
 * Install the runtime hooks. These are the [ENFORCED] half of the team rules:
 * the routing block promises gates that only exist while this file is on disk
 * and referenced by settings.json.
 *
 * Until this command existed the hook lived only in ~/.claude/hooks/, edited in
 * place, in one copy on one machine — the same "single list repeated nowhere"
 * problem the agents had, in its worse form, because nothing validated it.
 */
async function installHooks(ctx, dest, { wire = false } = {}) {
  const files = HOOK_FILES.claude.filter((f) => existsSync(path.join(HOOKS_DIR, f)));
  if (!files.length) return null;

  await copyKeepingLocal(ctx, HOOKS_DIR, dest, files);
  ctx.log(`Installed ${files.length} hook${files.length === 1 ? "" : "s"} -> ${dest}`);

  if (wire) return wireHooks(ctx, dest);
  await reportHookWiring(ctx, dest, files);
  return null;
}

/**
 * Before the rename, the hook, its log and its dashboard were called meu-time.
 * The log moves, so the dashboard and the Stop gate keep their history; both
 * also read the old location, which covers a move that could not happen.
 *
 * The old hook file is the delicate part. A settings.json may still run the old
 * name — the global one, which is the user's and is not rewritten here, or a
 * project's .claude/settings.json, which cannot even be found from here — and
 * deleting the file would turn every gate there off with no sign: the runtime
 * reports a hook that cannot start as a non-blocking error and carries on. So the
 * file becomes a forwarder, and only `--wire-hooks` — which the user asked for,
 * and which has just rewired settings.json — removes it, and only when nothing
 * it can see still runs it (retireForwarder). Its previous contents are kept as
 * .local.bak — there is no shipped copy left to tell an edit from.
 * Legacy handling sunsets in 2.0.
 */
const LEGACY = { hook: "meu-time-hook.js", log: "meu-time-activity", dashboard: "meu-time-dashboard" };
const FORWARDER_MARK = "canonkit-forwarder";
const HOOK_FORWARDER = `#!/usr/bin/env node
// ${FORWARDER_MARK}: written by \`canonkit install\`. A settings.json (the global
// one or a project's) may still run this pre-rename name; this runs
// canonkit-hook.js so the gates keep firing there. Point every settings.json at
// canonkit-hook.js, then delete this file.
require('./canonkit-hook.js').run();
`;
// What install leaves at meu-time-hook.js: the current forwarder, unless the file
// already is one and still calls run() — then it was edited by hand, works, and
// stays as it is. One that only require()s is an older forwarder, refreshed: the
// hook no longer runs on a bare require(). When HOOK_FORWARDER's text changes,
// its old text goes into SHIPPED_FORWARDERS, or every copy already installed
// would read as edited by hand: never refreshed, never removed.
const SHIPPED_FORWARDERS = [];
const forwarderFor = (current) =>
  current.includes(FORWARDER_MARK) && current.includes(".run()") && !SHIPPED_FORWARDERS.includes(current) ? current : HOOK_FORWARDER;
// The hook rotates its log at 2 MB. A merged log is split so the live file starts
// well under that: otherwise the first append rotates all of it out of the file
// the Stop gate reads, current session included.
const LOG_TAIL_BYTES = 1024 * 1024;

async function upgradeFromMeuTime(ctx, claudeDir, { wire = false, planned = null } = {}) {
  const notes = [];
  // History is user data, never an uninstall-owned artifact. Keep the existing
  // migration's merge/rollback guarantees without claiming ownership of logs.
  const history = ctx.historyContext ?? ctx;

  const oldLog = path.join(claudeDir, LEGACY.log);
  const newLog = path.join(claudeDir, "canonkit-activity");
  if (existsSync(oldLog)) {
    if (existsSync(newLog)) {
      notes.push(...(await mergeLegacyLog(history, oldLog, newLog)));
    } else {
      try {
        await history.move(oldLog, newLog);
        notes.push(`moved ~/.claude/${LEGACY.log} -> ~/.claude/canonkit-activity (history kept)`);
      } catch (err) {
        // A file held open (a running dashboard on Windows) blocks the move. The
        // read-through keeps the history visible, so the install goes on.
        notes.push(`could not move ~/.claude/${LEGACY.log} (${err.code ?? err.message}); it is still read in place.`);
        notes.push("  Re-run install once nothing holds it open.");
      }
    }
  }

  const oldHook = path.join(claudeDir, "hooks", LEGACY.hook);
  if (existsSync(oldHook)) {
    const current = await readFile(oldHook, "utf8");
    if (!current.includes(FORWARDER_MARK)) {
      if (!ctx.manifest) await ctx.copy(oldHook, `${oldHook}.local.bak`);
      notes.push(`previous ${LEGACY.hook} kept as ${LEGACY.hook}.local.bak`);
    }
    const next = forwarderFor(current);
    if (next !== current) await ctx.write(oldHook, next);
    else await ctx.manifest?.observe(oldHook);
    if (wire) {
      const retire = retireForwarder(ctx, claudeDir, oldHook, next, planned);
      if (retire.remove) await ctx.remove(oldHook);
      notes.push(...retire.notes);
    } else if (next !== HOOK_FORWARDER) {
      notes.push(`${LEGACY.hook} carries the forwarder mark but was edited by hand; left as is.`);
    } else if (settingsMention(claudeDir, LEGACY.hook)) {
      notes.push(`settings.json still runs ${LEGACY.hook}: it now forwards to canonkit-hook.js, so the gates`);
      notes.push(`  keep firing. Replace that command with canonkit-hook.js (wiring above), then delete ${LEGACY.hook}.`);
    } else {
      notes.push(`${LEGACY.hook} now forwards to canonkit-hook.js, in case a project's .claude/settings.json`);
      notes.push("  still runs it. Point those at canonkit-hook.js, then delete it.");
    }
  }

  if (existsSync(path.join(claudeDir, LEGACY.dashboard))) {
    notes.push(`~/.claude/${LEGACY.dashboard} is no longer updated: the dashboard is now ~/.claude/canonkit-dashboard.`);
    notes.push("  Delete the old one yourself.");
  }

  if (!notes.length) return;
  ctx.log("");
  ctx.log("Upgrade from meu-time:");
  for (const n of notes) ctx.log(`  ${n}`);
}

/**
 * Both logs exist when the renamed hook logged before install could move the old
 * one (the hook was updated first, or an earlier move failed). Merged oldest
 * first — old.1, old, new.1, new — because everything the old name wrote
 * predates the first line under the new one, and the dashboard reads in file
 * order. The old folder is then gone, so this runs once and never nags again.
 */
async function mergeLegacyLog(ctx, oldLog, newLog) {
  if (ctx.dryRun) return [`would merge ~/.claude/${LEGACY.log} into ~/.claude/canonkit-activity and remove it`];
  // Moved aside first: on Windows this is what fails while something (a running
  // dashboard) holds the folder, and then nothing has been touched yet.
  const staging = `${oldLog}.merging`;
  try {
    await ctx.move(oldLog, staging);
  } catch (err) {
    return [
      `could not merge ~/.claude/${LEGACY.log} into canonkit-activity (${err.code ?? err.message}); it is still read in place.`,
      "  Re-run install once nothing holds it open.",
    ];
  }
  const live = path.join(newLog, "events.jsonl");
  const rotated = `${live}.1`;
  const text = (f) => {
    try {
      return readRegularText(f);
    } catch {
      return "";
    }
  };
  const hadRotated = existsSync(rotated);
  const prevRotated = text(rotated);
  try {
    const before = text(live);
    const lines = [path.join(staging, "events.jsonl.1"), path.join(staging, "events.jsonl"), rotated]
      .map(text)
      .concat(before)
      .join("\n")
      .split("\n")
      .filter((l) => l.trim());
    let cut = lines.length;
    for (let bytes = 0; cut > 0 && bytes + Buffer.byteLength(lines[cut - 1]) + 1 <= LOG_TAIL_BYTES; cut--) {
      bytes += Buffer.byteLength(lines[cut - 1]) + 1;
    }
    const body = (ls) => (ls.length ? ls.join("\n") + "\n" : "");
    if (cut > 0) await ctx.writeAtomic(rotated, body(lines.slice(0, cut)));
    else await ctx.remove(rotated);
    // The hook appends while sessions run: whatever landed since the read above
    // is carried over right before the swap.
    await ctx.writeAtomic(live, body(lines.slice(cut)) + text(live).slice(before.length));
  } catch (err) {
    // Back to where it was, .1 included: a .1 that already holds the old lines,
    // next to a restored old folder, would merge them twice on the re-run.
    try {
      if (hadRotated) await ctx.writeAtomic(rotated, prevRotated);
      else await ctx.remove(rotated);
    } catch {
      /* best effort */
    }
    try {
      await ctx.move(staging, oldLog);
    } catch {
      /* left at .merging */
    }
    return [`could not merge ~/.claude/${LEGACY.log} into canonkit-activity (${err.code ?? err.message}); re-run install.`];
  }
  try {
    await ctx.removeTree(staging);
  } catch (err) {
    return [`merged ~/.claude/${LEGACY.log} into canonkit-activity; delete ~/.claude/${LEGACY.log}.merging (${err.code ?? err.message}).`];
  }
  return [`merged ~/.claude/${LEGACY.log} into ~/.claude/canonkit-activity (history kept) and removed it`];
}

/**
 * Every settings file this machine can be seen to run hooks from: the user's
 * own two, and the project's two for cwd and CLAUDE_PROJECT_DIR. Other projects'
 * cannot be found from here — which is why removing the forwarder says so.
 * Raw bytes, not parsed: a file that is not valid JSON can still run the hook.
 * `override` stands in for a file's planned bytes (a dry run writes nothing).
 */
function legacyRunners(claudeDir, override = {}) {
  const dirs = [claudeDir, ...[process.cwd(), process.env.CLAUDE_PROJECT_DIR].filter(Boolean).map((d) => path.join(d, ".claude"))];
  const seen = new Set();
  const running = [];
  const unreadable = [];
  for (const file of dirs.flatMap((d) => ["settings.json", "settings.local.json"].map((f) => path.join(d, f)))) {
    if (seen.has(pathKey(file))) continue;
    seen.add(pathKey(file));
    let bytes;
    try {
      bytes = pathKey(file) in override ? Buffer.from(override[pathKey(file)]) : readRegularSync(file);
    } catch (err) {
      if (err.code !== "ENOENT" && err.code !== "ENOTDIR") unreadable.push(file);
      continue;
    }
    // Without the extension: `node .../meu-time-hook` runs the same file.
    if (bytes.includes(LEGACY.hook.replace(/\.js$/, ""))) running.push(file);
  }
  return { running, unreadable };
}

/**
 * Under --wire-hooks, after settings.json was rewired: the forwarder goes only
 * when it is exactly the one install writes (an edited one is the user's), and
 * no settings file in sight still runs it — one that cannot be read counts as
 * running it. Returns the notes, and whether the caller removes the file.
 */
function retireForwarder(ctx, claudeDir, file, content, planned) {
  const shown = tilde(file);
  const keep = (notes) => ({ remove: false, notes });
  if (content !== HOOK_FORWARDER) {
    return keep([`kept ${shown}: it was edited by hand (not the forwarder install writes). Delete it yourself once no settings.json runs it.`]);
  }
  const { running, unreadable } = legacyRunners(claudeDir, planned ? { [pathKey(planned.file)]: planned.text } : {});
  if (running.length || unreadable.length) {
    return keep([
      ...running.map((f) => `kept ${shown}: ${slash(f)} still runs ${LEGACY.hook}. Point it at ${HOOK}, then re-run.`),
      ...unreadable.map((f) => `kept ${shown}: could not read ${slash(f)}, which may still run it.`),
    ]);
  }
  if (ctx.manifest) {
    return keep([
      `kept ${shown}: other projects cannot be enumerated. Point their .claude/settings.json at canonkit-hook.js, then delete the forwarder manually.`,
    ]);
  }
  if (ctx.dryRun) return keep([`would remove ${shown}: no settings file in sight runs it any more.`]);
  return {
    remove: true,
    notes: [
      `removed ${shown}: no settings file in sight runs it any more. Other projects cannot be seen from here:`,
      `  a project's .claude/settings.json that still runs it now runs nothing — no gate fires there;`,
      `  \`npx canonkit doctor\` run in that project FAILs and names the file.`,
    ],
  };
}

// Raw text, not parsed: a settings file that is not valid JSON can still run the hook.
function settingsMention(claudeDir, name) {
  return ["settings.json", "settings.local.json"].some((f) => {
    try {
      return readRegularText(path.join(claudeDir, f)).includes(name);
    } catch {
      return false;
    }
  });
}
const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * The events a hook is not registered under with the coverage it needs. An
 * entry missing a tool of its matcher half-works — an Agent|Task PostToolUse
 * still writes dispatch metrics and silently misses main-thread volume; a
 * PreToolUse without SendMessage still gates edits and never credits a resumed
 * reviewer — so coverage is checked tool by tool. The matcher is read anchored:
 * misreading `Edit|Write` as covering MultiEdit would be a false pass, and a
 * false FAIL costs one --wire-hooks run. Shared by install's print-only report,
 * --wire-hooks and doctor.
 */
function wiringGaps(hooks, file) {
  const covers = (entry, tool) => {
    if (!entry.matcher || entry.matcher === "*") return true;
    try {
      return new RegExp(`^(?:${entry.matcher})$`).test(tool);
    } catch {
      return false;
    }
  };
  const gaps = [];
  for (const [event, matcher] of Object.entries(HOOK_EVENTS[file])) {
    const own = (Array.isArray(hooks[event]) ? hooks[event] : []).filter((e) => isObject(e) && JSON.stringify(e.hooks ?? []).includes(file));
    const covered = own.length > 0 && (!matcher || matcher.split("|").every((tool) => own.some((e) => covers(e, tool))));
    if (!covered) gaps.push([event, matcher]);
  }
  return gaps;
}

/**
 * A hook on disk that no event references does nothing and reports nothing —
 * the failure mode is a gate everyone believes is running. Without --wire-hooks
 * the wiring is printed, never applied.
 */
async function reportHookWiring(ctx, dest, files) {
  const settings = settingsPath();

  let parsed = {};
  if (existsSync(settings)) {
    try {
      parsed = JSON.parse(readSettingsText(await readFile(settings, "utf8")));
    } catch {
      ctx.log("  ~/.claude/settings.json is not valid JSON — cannot check hook wiring");
      return;
    }
  }

  const hooks = isObject(parsed.hooks) ? parsed.hooks : {};
  const missing = []; // [file, event, matcher]
  for (const file of files) {
    if (HOOK_EVENTS[file]) {
      for (const [event, matcher] of wiringGaps(hooks, file)) missing.push([file, event, matcher]);
    } else if (!JSON.stringify(hooks).includes(file)) {
      // A hook this map does not describe: the most that can be said is whether
      // anything references it at all.
      missing.push([file, null, null]);
    }
  }
  if (!missing.length) return;

  ctx.log("");
  for (const file of new Set(missing.map(([f]) => f))) {
    const events = missing.filter(([f, e]) => f === file && e).map(([, e]) => e);
    ctx.log(`  ${file} is not referenced by ~/.claude/settings.json with required coverage${events.length ? ` under: ${events.join(", ")}` : ""}`);
  }
  ctx.log("  These hooks are optional; native approvals remain authoritative. To opt in explicitly (backup first):");
  ctx.log("    npx canonkit install --wire-hooks");
  ctx.log('  or add under "hooks" in settings.json yourself:');
  ctx.log("  If an entry already exists, update its matcher instead of adding a duplicate hook.");
  for (const [file, event, matcher] of missing) {
    const entry = `{ ${matcher ? `"matcher": "${matcher}", ` : ""}"hooks": [{ "type": "command", "command": "node ${slash(path.join(dest, file))}" }] }`;
    ctx.log(event ? `    "${event}": [${entry}]` : `    ${entry}`);
  }
}

/**
 * settings.json for --wire-hooks, or a refusal. settings.json carries the user's
 * permissions, env and model; anything this would have to guess about — not
 * JSON, not an object, a `hooks` or an event of the wrong shape — stops the
 * install before it writes anything. Messages name key paths, never values.
 * Codex's hooks.json has the same shape under `hooks` and gets the same rule.
 */
const readSettingsForWiring = (file) => readHooksFileForWiring(file, "~/.claude/settings.json");

async function readHooksFileForWiring(file, label) {
  if (!existsSync(file)) return { text: null, data: {} };
  const text = (await readSecurityBytes(file)).toString("utf8");
  const refuse = (why) => new Error(`Refusing --wire-hooks: ${label} ${why}. Nothing was written; fix it, then re-run.`);
  let data;
  try {
    data = JSON.parse(readSettingsText(text));
  } catch {
    throw refuse("is not valid JSON");
  }
  if (!isObject(data)) throw refuse("is not a JSON object");
  if (data.hooks !== undefined) {
    if (!isObject(data.hooks)) throw refuse('has a "hooks" that is not an object');
    for (const [event, entries] of Object.entries(data.hooks)) {
      if (!Array.isArray(entries)) throw refuse(`has hooks.${event}, which is not an array`);
    }
  }
  return { text, data };
}

// Exactly `node <path>/canonkit-hook.js` or the pre-rename name, the path quoted
// or not. Anything else that mentions the file wraps it (a redirect, a shell, a
// timeout): rewriting it would drop what it does around the hook, so it is left
// and reported.
// The path takes no shell syntax (`;|&$` and backticks, parentheses,
// redirects): `node x;curl|sh;/canonkit-hook.js` is a wrapper, not the shape.
const EXACT_HOOK_COMMAND =
  /^\s*node\s+(?:"(?:[^"$`]*[\\/])?(?:meu-time-hook|canonkit-hook)\.js"|'(?:[^']*[\\/])?(?:meu-time-hook|canonkit-hook)\.js'|(?:[^\s"';|&$`()<>]*[\\/])?(?:meu-time-hook|canonkit-hook)\.js)\s*$/;
const isOurHook = (h) => isObject(h) && h.type === "command" && typeof h.command === "string" && EXACT_HOOK_COMMAND.test(h.command);
const mentionsHook = (h) => isObject(h) && typeof h.command === "string" && /(?:meu-time-hook|canonkit-hook)\.js/.test(h.command);

/**
 * The settings with the hook wired, and what changed, by key path. Per required
 * event: one entry of its own runs the hook, with the canonical command; an old
 * matcher on it is widened in place; duplicates go; a hook sharing an entry with
 * the user's own hooks moves out to its own entry, leaving the user's matcher as
 * it was (widening it would run their hook on tools they never chose). Under any
 * other event an exact pre-rename command is only renamed. Nothing else moves.
 */
function wireSettings(data, command) {
  const out = structuredClone(data);
  out.hooks ??= {};
  const hooks = out.hooks;
  const changes = [];
  const wrappers = [];
  const entriesOf = (entry) => (isObject(entry) && Array.isArray(entry.hooks) ? entry.hooks : []);
  const canonical = (h) => ({ ...h, type: "command", command });

  for (const [event, entries] of Object.entries(hooks)) {
    entries.forEach((entry, i) =>
      entriesOf(entry).forEach((h, j) => {
        if (mentionsHook(h) && !isOurHook(h)) wrappers.push(`hooks.${event}[${i}].hooks[${j}]`);
      }),
    );
  }

  const required = HOOK_EVENTS[HOOK];
  for (const [event, entries] of Object.entries(hooks)) {
    if (event in required) continue;
    hooks[event] = entries.map((entry) => {
      const list = entriesOf(entry);
      if (!list.some((h) => isOurHook(h) && h.command !== command)) return entry;
      changes.push(`hooks.${event}: command now runs ${HOOK}`);
      return { ...entry, hooks: list.map((h) => (isOurHook(h) ? canonical(h) : h)) };
    });
  }

  for (const [event, matcher] of Object.entries(required)) {
    const note = (what) => changes.push(`hooks.${event}: ${what}`);
    let own = null;
    const next = [];
    for (const entry of hooks[event] ?? []) {
      const list = entriesOf(entry);
      const mine = list.filter(isOurHook);
      if (!mine.length) {
        next.push(entry);
        continue;
      }
      const theirs = list.filter((h) => !isOurHook(h));
      if (theirs.length) {
        next.push({ ...entry, hooks: theirs });
        note("moved out of an entry shared with other hooks (their matcher unchanged)");
        continue;
      }
      if (own) {
        note("duplicate removed");
        continue;
      }
      own = { ...entry, hooks: [canonical(mine[0])] };
      if (mine.length > 1) note("duplicate removed");
      if (mine[0].command !== command) note(`command now runs ${HOOK}`);
      if (wiringGaps({ [event]: [own] }, HOOK).some(([e]) => e === event)) {
        own.matcher = matcher;
        note("matcher widened");
      }
      next.push(own);
    }
    if (!own) {
      next.push({ ...(matcher ? { matcher } : {}), hooks: [{ type: "command", command }] });
      note("added");
    }
    hooks[event] = next;
  }
  return { data: out, changes: [...new Set(changes)], wrappers };
}

/**
 * The file's own formatting where it can be kept: its indentation, line ending
 * and BOM. A rewrite is still a rewrite of the whole file, which is why it only
 * happens when the parsed settings actually change.
 */
function serializeSettings(data, original) {
  const indent = (original && /\n([ \t]+)"/.exec(original)?.[1]) || "  ";
  const text = JSON.stringify(data, null, indent) + "\n";
  return (original?.startsWith("﻿") ? "﻿" : "") + toEol(text, original ? usesCrlf(original) : false);
}

/**
 * install --wire-hooks: the hook registered under every event with its matcher,
 * in ~/.claude/settings.json only (settings.local.json is never written). The
 * original bytes are backed up first, only when they change, and the file is
 * replaced atomically keeping its mode. Returns the planned file for a dry run.
 */
async function wireHooks(ctx, dest) {
  const file = settingsPath();
  const { text, data } = await readSettingsForWiring(file);
  if (ctx.networkSecurityPlan && securityDigest(text === null ? null : Buffer.from(text)) !== securityDigest(ctx.networkSecurityPlan.before))
    throw new Error("Concurrent edit of user Claude settings; wiring was preserved");
  const command = `node "${slash(path.join(dest, HOOK))}"`;
  const { data: wired, changes, wrappers } = wireSettings(ctx.networkSecurityPlan?.data ?? data, command);
  changes.push(...(ctx.networkSecurityPlan?.changes ?? []).map((key) => `${key}: restrictive user-scope setting applied`));
  const after = serializeSettings(wired, text);

  ctx.log("");
  // Its own entry is still written beside a wrapper: wired is not left to a
  // command canonkit cannot read. Until the wrapper goes, the hook runs twice.
  for (const w of wrappers) {
    ctx.log(`  ${w}: a command that wraps the hook — left as is. If it runs it under an event wired below,`);
    ctx.log(`    the hook runs twice there (every gate asks twice): remove the wrapper or point it elsewhere.`);
  }
  if (JSON.stringify(wired) === JSON.stringify(data)) {
    await ctx.manifest?.observe(file);
    ctx.log(`  ${HOOK} is already wired in ~/.claude/settings.json.`);
    return null;
  }
  if (ctx.dryRun) {
    ctx.log(`would wire ${HOOK} into ~/.claude/settings.json (backup first):`);
  } else {
    const bak = text === null ? null : await ctx.backup(file);
    await ctx.writeAtomic(file, after);
    ctx.log(`Wired ${HOOK} into ~/.claude/settings.json${bak ? ` (previous copy: ${path.basename(bak)})` : ""}:`);
    // The copy holds whatever settings.json holds, env tokens included.
    if (bak) ctx.log(`  The backup carries the same values as settings.json (env included): keep it out of a dotfiles repo.`);
  }
  for (const c of changes) ctx.log(`  ${c}`);
  return ctx.dryRun ? { file, text: after } : null;
}

/* ------------------------------------------------------ codex hook wiring */

// One group. Slice 7 (codex-cli 0.166.0) saw a shell call fire `Bash` and an
// apply_patch call fire both `apply_patch` and `Edit|Write`: these two names
// cover every call the adapter gates, and adding Edit|Write would run it twice.
const CODEX_MATCHER = "Bash|apply_patch";
const CODEX_ADAPTER = HOOK_FILES.codex[0];
const codexHooksDir = () => path.join(codexHome(), "canonkit");
const codexHooksPath = () => path.join(codexHome(), "hooks.json");
// Fixed, absolute, quoted. Codex's /hooks trust covers the command and not the
// files it runs (slice 7), so a command that never changes is trusted once and
// a refresh of canonkit/ asks for nothing. No commandWindows: Codex runs this
// through powershell.exe, where `node "<path>"` works as it does in sh.
const codexCommand = () => `node "${slash(path.join(codexHooksDir(), CODEX_ADAPTER))}"`;
const readCodexHooksForWiring = (file) => readHooksFileForWiring(file, tilde(file));

// Inside double quotes sh and PowerShell still expand `$` and a backtick, and a
// `"` ends the quote: a CODEX_HOME holding one would run another path or none,
// and Codex says nothing when a hook cannot start. Refused before any write.
function refuseUnquotableCodexPath() {
  const dir = slash(codexHooksDir());
  if (/["$`]/.test(dir)) {
    throw new Error(
      `Refusing --wire-hooks: the Codex hook path ${dir} holds ", $ or a backtick, which the shell Codex runs it through would expand. Nothing was written; set CODEX_HOME to a plain path, then re-run.`,
    );
  }
}

// Exactly `node <path>/canonkit-codex.js`, quoted or not, the same shape rule as
// EXACT_HOOK_COMMAND: a command that wraps the adapter is the user's.
const EXACT_CODEX_COMMAND =
  /^\s*node\s+(?:"(?:[^"$`]*[\\/])?canonkit-codex\.js"|'(?:[^']*[\\/])?canonkit-codex\.js'|(?:[^\s"';|&$`()<>]*[\\/])?canonkit-codex\.js)\s*$/;
const isOurCodexHook = (h) => isObject(h) && h.type === "command" && typeof h.command === "string" && EXACT_CODEX_COMMAND.test(h.command);

/**
 * hooks.json with the adapter wired, what changed and what was left, by key
 * path. Codex keys trust by position (`hooks.json:pre_tool_use:<group>:<hook>`
 * in config.toml), so nothing of the user's moves: a new group goes last, an
 * existing one of ours is fixed where it stands, a second one is reported and
 * left (removing it would shift every index after it), and a group shared with
 * the user's hooks keeps its matcher (changing it would change when theirs run).
 */
function wireCodexHooks(data, command) {
  const out = structuredClone(data);
  out.hooks ??= {};
  const groups = (out.hooks.PreToolUse ??= []);
  const handlersOf = (g) => (isObject(g) && Array.isArray(g.hooks) ? g.hooks : []);
  const mine = groups.flatMap((g, i) => handlersOf(g).flatMap((h, j) => (isOurCodexHook(h) ? [[i, j]] : [])));
  const changes = [];
  const notes = [];

  if (!mine.length) {
    groups.push({ matcher: CODEX_MATCHER, hooks: [{ type: "command", command }] });
    return { data: out, changes: ["hooks.PreToolUse: added"], notes };
  }
  const [i, j] = mine.find(([g, h]) => groups[g].hooks[h].command === command) ?? mine[0];
  const group = groups[i];
  if (group.hooks[j].command !== command) {
    group.hooks[j] = { ...group.hooks[j], command };
    changes.push(`hooks.PreToolUse[${i}]: command now runs ${slash(path.join(codexHooksDir(), CODEX_ADAPTER))}`);
  }
  if (group.matcher !== CODEX_MATCHER) {
    if (group.hooks.length === 1) {
      group.matcher = CODEX_MATCHER;
      changes.push(`hooks.PreToolUse[${i}]: matcher set to ${CODEX_MATCHER}`);
    } else {
      notes.push(
        `hooks.PreToolUse[${i}]: shared with other hooks, so its matcher is left as is — give ${CODEX_ADAPTER} a group of its own with matcher ${CODEX_MATCHER}`,
      );
    }
  }
  for (const [g, h] of mine) {
    if (g !== i || h !== j)
      notes.push(
        `hooks.PreToolUse[${g}].hooks[${h}]: a second ${CODEX_ADAPTER} hook, left in place (removing it would shift the trust of the hooks after it) — remove it yourself`,
      );
  }
  return { data: out, changes, notes };
}

/**
 * The Codex hook: HOOK_FILES.codex into $CODEX_HOME/canonkit/, and with
 * --wire-hooks the group in $CODEX_HOME/hooks.json, after the files so the
 * command never names a file that is not there yet. Without --wire-hooks only a
 * folder that already exists is refreshed: a copy nothing runs is one more place
 * a gate looks present and is off.
 */
async function installCodexHooks(ctx, { wire = false } = {}) {
  const dest = codexHooksDir();
  if (!wire && !existsSync(dest)) return;
  await copyKeepingLocal(ctx, HOOKS_DIR, dest, HOOK_FILES.codex);
  ctx.log(`Installed ${HOOK_FILES.codex.length} Codex hook files -> ${dest}`);
  if (wire) await wireCodexHooksFile(ctx);
}

// The same write as wireHooks: backup only on a change, atomic, the file's
// own formatting kept. Trust is the one difference: Codex skips a new or
// changed hook until /hooks approves it, so the line is printed only then.
async function wireCodexHooksFile(ctx) {
  const file = codexHooksPath();
  const where = tilde(file);
  const { text, data } = await readCodexHooksForWiring(file);
  const { data: wired, changes, notes } = wireCodexHooks(data, codexCommand());

  ctx.log("");
  for (const n of notes) ctx.log(`  ${n}`);
  if (JSON.stringify(wired) === JSON.stringify(data)) {
    await ctx.manifest?.observe(file);
    ctx.log(`  ${CODEX_ADAPTER} is already wired in ${where}.`);
    return;
  }
  if (ctx.dryRun) {
    ctx.log(`would wire ${CODEX_ADAPTER} into ${where} (backup first):`);
  } else {
    const bak = text === null ? null : await ctx.backup(file);
    await ctx.writeAtomic(file, serializeSettings(wired, text));
    ctx.log(`Wired ${CODEX_ADAPTER} into ${where}${bak ? ` (previous copy: ${path.basename(bak)})` : ""}:`);
  }
  for (const c of changes) ctx.log(`  ${c}`);
  if (!ctx.dryRun) ctx.log("  Codex skips a new or changed hook until it is trusted: run /hooks in Codex to trust it.");
}

/* --------------------------------------------------- opencode hook wiring */

const opencodeHooksDir = () => path.join(opencodeDir(), "canonkit");
const opencodePluginPath = () => path.join(opencodeDir(), OPENCODE_PLUGIN.to);
const opencodeConfigPath = () => path.join(opencodeDir(), "opencode.json");

// A plugin cannot ask, so the prompt before a commit or a push is config: V2
// `permissions`, an ordered list where the last matching rule wins (slice 9,
// opencode v2.1.4). V1 `permission` is never written: OpenCode puts its rules
// before every V2 one, so an ask there loses to a V2 `shell * allow`. A
// pattern ending in ` *` also matches the bare command.
const OPENCODE_ASKS = Object.freeze([
  Object.freeze({ action: "shell", resource: "git commit *", effect: "ask" }),
  Object.freeze({ action: "shell", resource: "git push *", effect: "ask" }),
]);
const sameRule = (e, r) => isObject(e) && e.action === r.action && e.resource === r.resource && e.effect === r.effect;
const ruleText = (r) => `${r.action} "${r.resource}" ${r.effect}`;
// A rule that can decide a shell call: action `shell`, `*`, or a glob matching
// shell. Its resource is not compared: telling whether `git *` or `npm *`
// overlaps `git commit *` is pattern against pattern.
const decidesShell = (e) => isObject(e) && typeof e.action === "string" && new RegExp(`^${e.action.split("*").map(esc).join(".*")}$`).test("shell");
const isDeny = (e) => isObject(e) && e.effect === "deny";

/**
 * The asks a later allow or ask could override, or that are not there at all.
 * A later deny does not count: it is stricter than the ask, and moving the ask
 * past it would turn what it denies into a prompt.
 */
function asksNotInEffect(list) {
  const ours = (e) => OPENCODE_ASKS.some((r) => sameRule(e, r));
  return OPENCODE_ASKS.filter((ask) => {
    const last = list.findLastIndex((e) => sameRule(e, ask));
    return last === -1 || list.slice(last + 1).some((e) => decidesShell(e) && !isDeny(e) && !ours(e));
  });
}

// Whether the config denies any shell call, in V2 `permissions` or in V1
// `permission` (OpenCode puts V1 first, so a V1 deny sits before every V2 rule).
// An ask appended after a deny it overlaps would win over it, and without
// comparing resources there is no telling which do.
function deniesShell(data) {
  if ((Array.isArray(data.permissions) ? data.permissions : []).some((e) => decidesShell(e) && isDeny(e))) return true;
  const v1 = data.permission;
  const hasDeny = (v) => v === "deny" || (isObject(v) && Object.values(v).some(hasDeny));
  return v1 === "deny" || (isObject(v1) && ["bash", "shell", "*"].some((k) => hasDeny(v1[k])));
}

/**
 * opencode.json with both asks in effect, what changed, and the asks it left
 * to the user. An ask that is missing is appended; one a later allow overrides
 * moves to the end, its earlier copies removed. Only these two rules ever move:
 * the user's keep their order. Someone who passes --wire-hooks asked for the
 * prompt, so a later allow that silenced it does not win. Where the config
 * denies shell calls, nothing is written: appending could undo a deny.
 */
function wireOpencodePermissions(data) {
  const gaps = asksNotInEffect(Array.isArray(data.permissions) ? data.permissions : []);
  if (gaps.length && deniesShell(data)) return { data, changes: [], left: gaps };
  const out = structuredClone(data);
  const list = (out.permissions ??= []);
  const changes = [];
  for (const ask of gaps) {
    const had = list.some((e) => sameRule(e, ask));
    for (let i = list.length - 1; i >= 0; i--) if (sameRule(list[i], ask)) list.splice(i, 1);
    list.push({ ...ask });
    changes.push(`permissions: ${ruleText(ask)} ${had ? "moved to the end, after a rule that allowed shell calls first" : "added at the end"}`);
  }
  return { data: out, changes, left: [] };
}

// What to do by hand when a deny keeps --wire-hooks from writing the asks.
const asksByHand = (asks) =>
  `add ${asks.map((r) => JSON.stringify(r)).join(" and ")} to "permissions" yourself, after the rules that allow shell calls and before your deny rules`;

/**
 * opencode.json for --wire-hooks, or a refusal, the same rule as settings.json:
 * anything this would have to guess about stops the install before it writes.
 * An opencode.jsonc refuses too, even beside an opencode.json: its comments
 * would not survive a rewrite, and which file wins is OpenCode's business.
 */
async function readOpencodeConfigForWiring() {
  const file = opencodeConfigPath();
  const jsonc = path.join(opencodeDir(), "opencode.jsonc");
  const label = tilde(file);
  const refuse = (why, fix = "fix it, then re-run") => new Error(`Refusing --wire-hooks: ${why}. Nothing was written; ${fix}.`);
  if (existsSync(jsonc)) {
    throw refuse(
      `${tilde(jsonc)} exists, and its comments would not survive a rewrite`,
      `move its settings into ${label} and re-run, or add these at the end of its "permissions" yourself: ${OPENCODE_ASKS.map((r) => JSON.stringify(r)).join(", ")}`,
    );
  }
  if (!existsSync(file)) return { text: null, data: {} };
  const text = await readFile(file, "utf8");
  let data;
  try {
    data = JSON.parse(text.replace(/^﻿/, ""));
  } catch {
    throw refuse(`${label} is not plain JSON (comments or a trailing comma?)`);
  }
  if (!isObject(data)) throw refuse(`${label} is not a JSON object`);
  if (data.permissions !== undefined) {
    if (!Array.isArray(data.permissions)) throw refuse(`${label} has a "permissions" that is not an array`);
    if (!data.permissions.every(isObject)) throw refuse(`${label} has a "permissions" entry that is not an object`);
  }
  return { text, data };
}

// The plugin is an OpenCode 2 plugin ({ id, setup }), which OpenCode 1 does not
// run: wiring it there would be a gate that looks installed and is off. A
// version that cannot be read refuses for the same reason.
function refuseOpencodeBelow2() {
  const refuse = (why, fix) =>
    new Error(`Refusing --wire-hooks: ${why}, and the canonkit plugin runs only in OpenCode 2 or later. Nothing was written; ${fix}, then re-run.`);
  // PATH entries inside the folder install runs from are skipped (npx puts
  // <cwd>/node_modules/.bin first, where a planted binary would sit). Run from
  // home, that would skip %APPDATA%\npm and ~/.local/bin too, so there only
  // home's node_modules is skipped.
  const cwd = process.cwd();
  const toHome = path.relative(cwd, os.homedir());
  const root = toHome === "" || (!toHome.startsWith("..") && !path.isAbsolute(toHome)) ? path.join(cwd, "node_modules") : cwd;
  // On WSL a Windows opencode would run through interop: skipped, and named below.
  const windowsRoots = readWindowsRoots();
  const abs = resolveBin("opencode", { cwd: root, windowsRoots });
  if (!abs) {
    const windows = windowsOnlyHits("opencode", { cwd: root, windowsRoots });
    if (windows.length)
      throw refuse(
        `opencode was found only on the Windows side (${plain(windows[0])}) and is not run through WSL interop, so its version cannot be checked`,
        "run it inside WSL with a Linux-side install of OpenCode 2 or later",
      );
    throw refuse("opencode is not on PATH, so its version cannot be checked", "install OpenCode 2 or put it on PATH");
  }
  const version = binVersion(abs, { project: root, windowsRoots });
  if (!version) throw refuse(`${display(abs, ["--version"])} printed no version`, "check that OpenCode runs");
  if (Number(version.split(".")[0]) < 2) throw refuse(`OpenCode is ${version}`, "upgrade OpenCode");
}

/**
 * The OpenCode hook: HOOK_FILES.opencode into opencodeDir()/canonkit/, then the
 * plugin into plugins/ (its presence there is the wiring: OpenCode loads every
 * file in that folder), then with --wire-hooks the asks in opencode.json.
 * Without --wire-hooks the files are refreshed only where either already is.
 */
async function installOpencodeHooks(ctx, { wire = false } = {}) {
  const dest = opencodeHooksDir();
  if (!wire && !existsSync(dest) && !existsSync(opencodePluginPath())) return;
  await copyKeepingLocal(ctx, HOOKS_DIR, dest, HOOK_FILES.opencode);
  ctx.log(`Installed ${HOOK_FILES.opencode.length} OpenCode hook files -> ${dest}`);
  await copyKeepingLocal(ctx, HOOKS_DIR, opencodeDir(), [OPENCODE_PLUGIN]);
  ctx.log(`Installed the OpenCode plugin -> ${opencodePluginPath()} (loaded when OpenCode starts)`);
  if (wire) await wireOpencodeConfig(ctx);
}

// The same write as wireCodexHooksFile: backup only on a change, atomic, the
// file's own formatting kept.
async function wireOpencodeConfig(ctx) {
  const file = opencodeConfigPath();
  const where = tilde(file);
  const { text, data } = await readOpencodeConfigForWiring();
  const { data: wired, changes, left } = wireOpencodePermissions(data);

  ctx.log("");
  if (left.length) {
    ctx.log(`  ${where} denies shell calls, and an ask after a deny it overlaps wins over it: the git commit/push asks were not added.`);
    ctx.log(`  To have them, ${asksByHand(left)}.`);
    return;
  }
  if (!changes.length) {
    await ctx.manifest?.observe(file);
    ctx.log(`  The git commit/push asks are already in effect in ${where}.`);
    return;
  }
  if (ctx.dryRun) {
    ctx.log(`would add the git commit/push asks to ${where} (backup first):`);
  } else {
    const bak = text === null ? null : await ctx.backup(file);
    await ctx.writeAtomic(file, serializeSettings(wired, text));
    ctx.log(`Added the git commit/push asks to ${where}${bak ? ` (previous copy: ${path.basename(bak)})` : ""}:`);
  }
  for (const c of changes) ctx.log(`  ${c}`);
  ctx.log("  They match the command as typed (git -c x=y commit is not matched), and opencode run rejects an ask unless --auto.");
}

const equalJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function configuration(bytes) {
  if (bytes === null) return {};
  let value;
  try {
    value = JSON.parse(readSettingsText(bytes));
  } catch {
    throw new Error("Configuration is not valid JSON; runtime retained");
  }
  if (!isObject(value)) throw new Error("Configuration is not a JSON object; runtime retained");
  return value;
}

function unwireTrackedHooks(beforeBytes, afterBytes, currentBytes, harness) {
  const before = configuration(beforeBytes),
    after = configuration(afterBytes),
    current = configuration(currentBytes);
  const ours = harness === "claude" ? isOurHook : isOurCodexHook;
  const handlers = (data) => {
    if (data.hooks !== undefined && !isObject(data.hooks)) throw new Error("Invalid hooks object; runtime retained");
    const out = [];
    for (const [event, groups] of Object.entries(data.hooks ?? {})) {
      if (!Array.isArray(groups)) throw new Error("Invalid hook event; runtime retained");
      groups.forEach((group, gi) => {
        if (Array.isArray(group?.hooks))
          group.hooks.forEach((hook, hi) => {
            if (ours(hook)) out.push({ event, gi, hi, hook });
          });
      });
    }
    return out;
  };
  // Existing hooks may have been renamed, moved, deduplicated or widened by
  // install. Without an unambiguous inverse they and their runtime stay.
  const installed = handlers(after);
  const present = handlers(current);
  if (harness === "claude" && !present.length) return currentBytes;
  const baseline = harness === "claude" ? migrateClaudeHooks(before, claudeHome()).data : before;
  if (handlers(baseline).length) throw new Error("Hook wiring predates its recorded change; restore it manually before uninstalling this runtime");
  for (const entry of present) {
    if (!installed.some((record) => record.event === entry.event && equalJson(record.hook, entry.hook)))
      throw new Error("Hook wiring was edited; runtime retained");
  }
  for (const record of installed) {
    if (
      present.filter((entry) => entry.event === record.event && equalJson(entry.hook, record.hook)).length >
      installed.filter((entry) => entry.event === record.event && equalJson(entry.hook, record.hook)).length
    )
      throw new Error("Duplicate hook ownership is ambiguous; runtime retained");
  }
  const removed = new Set(present.map(({ event, gi, hi }) => `${event}:${gi}:${hi}`));
  if (harness === "codex") {
    for (const [event, groups] of Object.entries(current.hooks ?? {})) {
      groups.forEach((group, gi) => {
        const hooks = Array.isArray(group?.hooks) ? group.hooks : [];
        const mine = hooks.map((_, hi) => removed.has(`${event}:${gi}:${hi}`));
        if (!mine.some(Boolean)) return;
        if (hooks.some((_, hi) => !mine[hi] && mine.slice(0, hi).some(Boolean)))
          throw new Error("Removing this Codex handler would shift another hook's trust index; remove it manually and review /hooks");
        if (
          mine.every(Boolean) &&
          groups.slice(gi + 1).some((g, offset) => Array.isArray(g?.hooks) && g.hooks.some((_, hi) => !removed.has(`${event}:${gi + offset + 1}:${hi}`)))
        ) {
          throw new Error("Removing this Codex group would shift another hook's trust index; remove it manually and review /hooks");
        }
      });
    }
  }
  const out = structuredClone(current);
  for (const [event, groups] of Object.entries(out.hooks ?? {})) {
    out.hooks[event] = groups.flatMap((group, gi) => {
      if (!Array.isArray(group?.hooks)) return [group];
      const hooks = group.hooks.filter((_, hi) => !removed.has(`${event}:${gi}:${hi}`));
      if (hooks.length === group.hooks.length) return [group];
      if (hooks.length) return [{ ...group, hooks }];
      const installedGroup = installed.find((entry) => entry.event === event && equalJson(after.hooks[event][entry.gi], group));
      if (!installedGroup) throw new Error("Hook group metadata was edited; runtime retained");
      if (Object.keys(group).some((key) => !["matcher", "hooks"].includes(key))) return [{ ...group, hooks: [] }];
      return [];
    });
    if (out.hooks[event].length === 0 && baseline.hooks?.[event] === undefined) delete out.hooks[event];
  }
  if (out.hooks && Object.keys(out.hooks).length === 0 && baseline.hooks === undefined) delete out.hooks;
  return Buffer.from(serializeSettings(out, currentBytes.toString("utf8")));
}

function unwireTrackedPermissions(beforeBytes, afterBytes, currentBytes) {
  const before = configuration(beforeBytes),
    after = configuration(afterBytes),
    current = configuration(currentBytes);
  for (const data of [before, after, current]) {
    if (data.permissions !== undefined && !Array.isArray(data.permissions)) throw new Error("Invalid OpenCode permissions; runtime retained");
  }
  const old = before.permissions ?? [],
    installed = after.permissions ?? [],
    list = current.permissions ?? [];
  if (!equalJson(installed.slice(0, old.length), old))
    throw new Error("OpenCode moved preexisting permission rules; restore their order manually before uninstalling");
  const added = installed.slice(old.length);
  if (added.some((rule) => !OPENCODE_ASKS.some((ask) => equalJson(ask, rule)) || old.some((ruleBefore) => sameRule(ruleBefore, rule)))) {
    throw new Error("OpenCode permission provenance is ambiguous; runtime retained");
  }
  for (const rule of added) {
    if (list.filter((entry) => equalJson(entry, rule)).length > 1) throw new Error("Duplicate OpenCode ask ownership is ambiguous; runtime retained");
  }
  const out = structuredClone(current);
  if (out.permissions) out.permissions = list.filter((rule) => !added.some((entry) => equalJson(entry, rule)));
  return Buffer.from(serializeSettings(out, currentBytes.toString("utf8")));
}

/* ---------------------------------------------------------- doctor's rows */

// Each takes doctor's environment: { claudeDir, add(status, check, detail,
// more, scope), text(file) -> normalized contents or null }.

/** Adds the "hook wiring" row; returns whether any canonkit hook is wired. */
function checkClaudeWiring({ claudeDir, add, text }) {
  // hook wiring: registered per event with its matcher. settings.local.json is
  // read as well: the runtime merges it, so a hook wired there runs.
  const hooks = {};
  const bad = [];
  for (const f of ["settings.json", "settings.local.json"]) {
    const raw = text(path.join(claudeDir, f));
    if (raw === null) continue;
    if (f === "settings.local.json" && raw === "") continue; // empty: a sandbox placeholder, nothing wired
    let parsed;
    try {
      parsed = JSON.parse(readSettingsText(raw));
    } catch {
      bad.push(f);
      continue;
    }
    for (const [event, entries] of Object.entries(isObject(parsed?.hooks) ? parsed.hooks : {})) {
      if (Array.isArray(entries)) hooks[event] = [...(hooks[event] ?? []), ...entries];
    }
  }
  const gaps = wiringGaps(hooks, HOOK);
  const claudeHooksActive = Object.values(hooks)
    .flat()
    .some((group) => Array.isArray(group?.hooks) && group.hooks.some(mentionsHook));
  if (bad.length) {
    add("FAIL", "hook wiring", `${bad.map((f) => `~/.claude/${f}`).join(", ")} is not valid JSON: the runtime cannot read its hooks`);
  } else if (!claudeHooksActive) {
    add("OK", "hook wiring", "optional canonkit hooks inactive; native approval modes remain authoritative");
  } else if (gaps.length) {
    add("FAIL", "hook wiring", `not registered with the required matcher under: ${gaps.map(([e]) => e).join(", ")} — run npx canonkit install --wire-hooks`);
  } else {
    add("OK", "hook wiring", `registered with its matcher under ${Object.keys(HOOK_EVENTS[HOOK]).join(", ")}`);
  }
  return claudeHooksActive;
}

// The installed copies against this package's, by name. Bytes, not text: the
// files are copies, and any difference is not this package's code.
function compareHookFiles(files) {
  const missing = [],
    stale = [];
  for (const [name, at, ours] of files) {
    let bytes;
    try {
      bytes = readRegularSync(at);
    } catch {
      bytes = null;
    }
    if (bytes === null) missing.push(name);
    else if (!bytes.equals(readFileSync(ours))) stale.push(name);
  }
  return { missing, stale };
}

// A hand-editable config doctor only reads: undefined when it is not JSON.
const parsedOrUndefined = (raw) => {
  try {
    return raw === null ? null : JSON.parse(raw.replace(/^﻿/, ""));
  } catch {
    return undefined;
  }
};

// codex hook: checked where it was installed, which only --wire-hooks starts.
// Required, not a nicety: a Codex hook that cannot load lets every call through
// and Codex shows nothing (slice 7), so this is the one place it is seen.
function checkCodexHook(env) {
  const codexDir = codexHooksDir();
  if (!existsSync(codexDir)) return;
  checkCodexHookFiles(env, codexDir);
  checkCodexHookWiring(env);
}

function checkCodexHookFiles({ add }, codexDir) {
  const { missing, stale } = compareHookFiles(HOOK_FILES.codex.map((f) => [f, path.join(codexDir, f), path.join(HOOKS_DIR, f)]));
  const where = tilde(codexDir);
  if (missing.length)
    add("FAIL", "codex hook files", `missing from ${where}: ${missing.join(", ")} — Codex lets every call through; run npx canonkit install --codex`);
  else if (stale.length)
    add(
      "FAIL",
      "codex hook files",
      `differ from this package's in ${where}: ${stale.join(", ")} — run npx canonkit install --codex (a local edit is kept as .local.bak)`,
    );
  else add("OK", "codex hook files", `${HOOK_FILES.codex.length} files in ${where}, same as this package's`);
}

function checkCodexHookWiring({ add, text }) {
  const hooksFile = codexHooksPath();
  const fix = "run npx canonkit install --codex --wire-hooks";
  const raw = text(hooksFile);
  const parsed = parsedOrUndefined(raw);
  // Found by the exact command install writes: one naming another copy runs
  // files these rows did not check.
  const own = (Array.isArray(parsed?.hooks?.PreToolUse) ? parsed.hooks.PreToolUse : []).filter(
    (g) => isObject(g) && Array.isArray(g.hooks) && g.hooks.some((h) => isObject(h) && h.type === "command" && h.command === codexCommand()),
  );
  if (raw === null) add("FAIL", "codex hook wiring", `${tilde(hooksFile)} does not exist: Codex never runs the hook — ${fix}`);
  else if (parsed === undefined) add("FAIL", "codex hook wiring", `${tilde(hooksFile)} is not valid JSON: Codex cannot read its hooks`);
  else if (!own.length) add("FAIL", "codex hook wiring", `no PreToolUse group in ${tilde(hooksFile)} runs ${codexCommand()} — ${fix}`);
  else if (!own.some((g) => g.matcher === CODEX_MATCHER))
    add("FAIL", "codex hook wiring", `its PreToolUse matcher is ${JSON.stringify(own[0].matcher ?? null)}, not ${CODEX_MATCHER} — ${fix}`);
  else add("OK", "codex hook wiring", `registered under PreToolUse with matcher ${CODEX_MATCHER} (whether it is trusted is Codex's: /hooks)`);
}

// opencode hook: checked where either half was installed. As with Codex, a
// plugin that cannot load lets every call through, and its one warning shows
// only under --print-logs (slice 9), so this is where a broken install is seen.
function checkOpencodeHook(env) {
  const ocHooks = opencodeHooksDir();
  const ocPlugin = opencodePluginPath();
  if (!existsSync(ocHooks) && !existsSync(ocPlugin)) return;
  checkOpencodeHookFiles(env, ocHooks, ocPlugin);
  checkOpencodeAsks(env);
}

function checkOpencodeHookFiles({ add }, ocHooks, ocPlugin) {
  const files = [
    ...HOOK_FILES.opencode.map((f) => [`canonkit/${f}`, path.join(ocHooks, f), path.join(HOOKS_DIR, f)]),
    [OPENCODE_PLUGIN.to, ocPlugin, path.join(HOOKS_DIR, OPENCODE_PLUGIN.from)],
  ];
  const { missing, stale } = compareHookFiles(files);
  const where = tilde(opencodeDir());
  if (missing.length)
    add("FAIL", "opencode hook files", `missing from ${where}: ${missing.join(", ")} — OpenCode lets every call through; run npx canonkit install --opencode`);
  else if (stale.length)
    add(
      "FAIL",
      "opencode hook files",
      `differ from this package's in ${where}: ${stale.join(", ")} — run npx canonkit install --opencode (a local edit is kept as .local.bak)`,
    );
  else add("OK", "opencode hook files", `${files.length} files in ${where}, same as this package's (OpenCode 2 only)`);
}

// The asks are config, not a gate, so a gap is a WARN.
function checkOpencodeAsks({ add, text }) {
  const cfg = opencodeConfigPath();
  const jsonc = path.join(opencodeDir(), "opencode.jsonc");
  const fix = "run npx canonkit install --opencode --wire-hooks";
  const raw = text(cfg);
  const parsed = parsedOrUndefined(raw);
  const list = isObject(parsed) ? (parsed.permissions ?? []) : null;
  const warn = (detail) => add("WARN", "opencode permissions", detail);
  if (existsSync(jsonc))
    return warn(`${tilde(jsonc)} exists and doctor does not read it: check that its "permissions" end with ${OPENCODE_ASKS.map(ruleText).join(" and ")}`);
  if (raw === null) return warn(`${tilde(cfg)} does not exist: OpenCode does not ask before git commit/git push — ${fix}`);
  if (!Array.isArray(list)) return warn(`${tilde(cfg)} is not a JSON object with a "permissions" list: cannot check the git commit/push asks`);
  const gaps = asksNotInEffect(list);
  if (!gaps.length) return add("OK", "opencode permissions", `git commit/git push ask, in effect in ${tilde(cfg)} (as typed: pattern-limited)`);
  const missing = `${gaps.map(ruleText).join(" and ")} missing from ${tilde(cfg)} or followed by a rule that allows shell calls`;
  if (deniesShell(parsed)) return warn(`${missing}, and it denies shell calls, so --wire-hooks leaves them to you: ${asksByHand(gaps)}`);
  warn(`${missing} (the last match wins) — ${fix}`);
}

// forwarder: the pre-rename file, and any settings in sight still running it.
function checkForwarder({ claudeDir, add }) {
  const forwarder = path.join(claudeDir, "hooks", LEGACY.hook);
  const { running, unreadable } = legacyRunners(claudeDir);
  const runBy = running.map(slash).join(", ");
  const unread = unreadable.length ? `; could not read ${unreadable.map(slash).join(", ")}` : "";
  // The file in ~/.claude/hooks is user level; a row is project scope only when every
  // settings file it names (running it or unreadable) sits in the project, not in ~/.claude.
  const projectOnly = [...running, ...unreadable].every((f) => pathKey(path.dirname(f)) !== pathKey(claudeDir));
  if (existsSync(forwarder)) {
    add(
      "WARN",
      "forwarder",
      `${tilde(forwarder)} is still on disk${runBy ? `, run by ${runBy}` : ""}${unread}. npx canonkit install --wire-hooks rewires ~/.claude/settings.json; check other projects, then remove the forwarder manually`,
    );
  } else if (running.length) {
    add(
      "FAIL",
      "forwarder",
      `${runBy} still run ${LEGACY.hook}, which is not on disk: every gate there is off. Point it at ${HOOK}${unread}`,
      [],
      projectOnly ? "project" : undefined,
    );
  } else if (unreadable.length) {
    add("WARN", "forwarder", `no ${LEGACY.hook} left${unread}`, [], projectOnly ? "project" : undefined);
  } else {
    add("OK", "forwarder", `no ${LEGACY.hook} left, and no settings in sight run it`);
  }
}

export {
  installHooks,
  LEGACY,
  upgradeFromMeuTime,
  isObject,
  wiringGaps,
  readSettingsForWiring,
  codexHooksPath,
  readCodexHooksForWiring,
  refuseUnquotableCodexPath,
  installCodexHooks,
  opencodeConfigPath,
  readOpencodeConfigForWiring,
  refuseOpencodeBelow2,
  installOpencodeHooks,
  configuration,
  unwireTrackedHooks,
  unwireTrackedPermissions,
  checkClaudeWiring,
  checkCodexHook,
  checkOpencodeHook,
  checkForwarder,
};
