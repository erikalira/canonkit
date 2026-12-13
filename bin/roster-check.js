/**
 * Doctor, read-only: does Claude Code load the team roster (~/AGENTS.md) in the
 * current project? Answered from files, the way Claude Code documents it (memory
 * docs, "Project instructions"): no session is started.
 *
 * Under the default value (claude-md-or-agents-md) Claude Code reads AGENTS.md only
 * when no CLAUDE.md, CLAUDE.local.md or .claude/CLAUDE.md exists in the working
 * directory or above it (the filesystem root is skipped). ~/.claude/CLAUDE.md does
 * not count. AGENTS.md is read from the working folder and above only. The setting is
 * read from managed settings and user settings only.
 */
import path from "node:path";
import { readdirSync } from "node:fs";
import { plain } from "./paths.js";
import {
  atLeast,
  parseSecuritySettings,
  readSecurityBytes,
  INSTRUCTION_FILES_DEFAULT,
  INSTRUCTION_FILES_FLOORS,
  INSTRUCTION_FILES_PLUGINS,
  INSTRUCTION_FILES_VALUE,
  instructionFilesPlugin,
} from "./security.js";

const KNOWN = new Set([INSTRUCTION_FILES_DEFAULT, INSTRUCTION_FILES_VALUE, "claude-md", "managed-only"]);
/** Claude Code follows imports to this many hops (memory docs). */
export const MAX_IMPORT_HOPS = 4;
const BLOCKING = ["CLAUDE.md", "CLAUDE.local.md", path.join(".claude", "CLAUDE.md")];

/** The Project instructions value a settings object holds under either plugin ID, or undefined. */
export function instructionFilesValue(data) {
  for (const id of [INSTRUCTION_FILES_PLUGINS.current, INSTRUCTION_FILES_PLUGINS.legacy]) {
    const value = data?.pluginConfigs?.[id]?.options?.instructionFiles;
    if (value !== undefined) return value;
  }
  return undefined;
}

/**
 * Where Claude Code reads managed settings on this OS. Fixed paths on purpose: no environment
 * variable or flag may point doctor elsewhere and so hide what an administrator set.
 */
export function managedSettingsDir(platform = process.platform) {
  if (platform === "win32") return "C:\\Program Files\\ClaudeCode";
  return platform === "darwin" ? "/Library/Application Support/ClaudeCode" : "/etc/claude-code";
}

/**
 * Managed settings (managed-settings.json, then managed-settings.d/*.json by name; later files win)
 * reduced to the Project instructions value. `error` when a file or the drop-in folder cannot be read.
 * The parameters exist for tests only; doctor passes none.
 */
export async function readManagedInstructionFiles(dir = managedSettingsDir(), list = readdirSync) {
  const dropInDir = path.join(dir, "managed-settings.d");
  let dropIns = [];
  try {
    dropIns = list(dropInDir)
      .filter((name) => name.endsWith(".json"))
      .sort()
      .map((name) => path.join(dropInDir, name));
  } catch (err) {
    // Only "there is no folder" means no drop-ins; an unreadable one makes the managed value unknown.
    if (!["ENOENT", "ENOTDIR"].includes(err.code)) return { error: true };
  }
  let value;
  for (const file of [path.join(dir, "managed-settings.json"), ...dropIns]) {
    try {
      const bytes = await readSecurityBytes(file);
      const found = bytes === null ? undefined : instructionFilesValue(parseSecuritySettings(bytes, "managed settings"));
      if (found !== undefined) value = found;
    } catch {
      return { error: true };
    }
  }
  return { data: value === undefined ? null : { pluginConfigs: { [INSTRUCTION_FILES_PLUGINS.current]: { options: { instructionFiles: value } } } } };
}

/**
 * Managed settings win over user settings; project and local settings are ignored by Claude Code for this key.
 *
 * @param {{ data?: object | null, error?: boolean } | null} managed
 * @param {{ data?: object | null, error?: boolean } | null} user
 * @returns {{ value: string, source: "managed" | "user" | "default" } | { unknown: string }}
 */
export function effectiveInstructionFiles(managed, user) {
  if (managed?.error) return { unknown: "managed settings could not be read" };
  const fromManaged = instructionFilesValue(managed?.data);
  if (fromManaged !== undefined) return { value: fromManaged, source: "managed" };
  if (user?.error) return { unknown: "user settings could not be read" };
  const fromUser = instructionFilesValue(user?.data);
  if (fromUser !== undefined) return { value: fromUser, source: "user" };
  return { value: INSTRUCTION_FILES_DEFAULT, source: "default" };
}

/** `@path` tokens outside fenced blocks and code spans. */
export function memoryImports(text) {
  const out = [];
  let fenced = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    for (const match of line.replace(/`[^`]*`/g, " ").matchAll(/(?:^|\s)@(\S+)/g)) {
      const token = match[1].replace(/[.,;:!?)\]]+$/, "");
      if (token) out.push(token);
    }
  }
  return out;
}

const fold = (file, platform) => (platform === "win32" ? file.toLowerCase() : file);

/**
 * Whether `file` (or a file it imports, to the hop limit) imports `target`.
 * `unknown` lists what could not be followed: an unreadable file or imports past the hop limit.
 */
function findImport(file, target, { home, readText, platform }, hop = 0, seen = new Set()) {
  const result = { found: false, unknown: [], direct: [] };
  const key = fold(path.resolve(file), platform);
  if (seen.has(key)) return result;
  seen.add(key);
  let text;
  try {
    text = readText(file);
  } catch {
    result.unknown.push(file);
    return result;
  }
  if (text === null) return result;
  const imports = memoryImports(text).map((token) => {
    const expanded = token === "~" || token.startsWith("~/") ? path.join(home, token.slice(1)) : token;
    return path.resolve(path.dirname(file), expanded);
  });
  if (hop === 0) result.direct = imports;
  for (const resolved of imports) {
    if (fold(resolved, platform) === target) {
      result.found = true;
      return result;
    }
  }
  if (hop >= MAX_IMPORT_HOPS) {
    if (imports.length) result.unknown.push(file);
    return result;
  }
  for (const resolved of imports) {
    const inner = findImport(resolved, target, { home, readText, platform }, hop + 1, seen);
    result.unknown.push(...inner.unknown);
    if (inner.found) return { ...result, found: true };
  }
  return result;
}

/**
 * CLAUDE.md-style files from `cwd` up to, not including, the filesystem root; nearest first.
 * The user's own memory file (`ignore`) sits at `<home>/.claude/CLAUDE.md`, which the walk would
 * otherwise find as an ancestor's `.claude/CLAUDE.md`; Claude Code does not count it.
 * A candidate that cannot be checked is collected in `unchecked`, never read as "no file".
 */
export function blockingFiles(cwd, exists, ignore = [], unchecked = []) {
  const skip = new Set(ignore.map((file) => path.resolve(file)));
  const found = [];
  for (let dir = path.resolve(cwd); path.dirname(dir) !== dir; dir = path.dirname(dir))
    for (const name of BLOCKING) {
      const file = path.join(dir, name);
      if (skip.has(file)) continue;
      try {
        if (exists(file)) found.push(file);
      } catch {
        unchecked.push(file);
      }
    }
  return found;
}

const isInside = (dir, file, platform) => {
  const rel = path.relative(fold(path.resolve(dir), platform), fold(path.resolve(file), platform));
  return rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
};

/** The AGENTS.md paths Claude Code reads by itself from `cwd`: that folder and each one above, the filesystem root skipped. */
function autoLoadedAgentsFiles(cwd, platform) {
  const files = new Set();
  for (let dir = path.resolve(cwd); path.dirname(dir) !== dir; dir = path.dirname(dir)) files.add(fold(path.join(dir, "AGENTS.md"), platform));
  return files;
}

/**
 * With both files loading, a CLAUDE.md import of an AGENTS.md that loads by itself is redundant: Claude Code
 * skips a file it already loaded. Any other AGENTS.md loads only through the import, so it is never flagged.
 */
function redundantImportRows(searches, cwd, platform) {
  const loaded = autoLoadedAgentsFiles(cwd, platform);
  return searches.flatMap((entry) =>
    (entry.direct ?? [])
      .filter((file) => loaded.has(fold(file, platform)))
      .map((file) => ({
        status: "WARN",
        detail: `${entry.file} imports ${file}; with ${INSTRUCTION_FILES_VALUE} Claude Code skips a file it has already loaded, so the import is redundant and can be removed`,
      })),
  );
}

const APPROVAL = "an import outside the working folder loads only after you approve the external-import dialog";

/** The ways to make the roster load, for the cause at hand. An import in the user memory file needs no approval. */
function fixes({ value, source, fixSetting, blocking, underHome, userMemory }) {
  const userImport = `add "@~/AGENTS.md" to ${userMemory}`;
  const projectImport = blocking.length ? `add "@~/AGENTS.md" to ${blocking[0]} (${APPROVAL})` : "";
  const managed = source === "managed" ? "ask your administrator to change the managed value" : "";
  if (value === "claude-md") return [userImport, projectImport, managed || fixSetting].filter(Boolean).join(", or ");
  // The setting reads AGENTS.md from the working folder and above only, so it cannot help outside home.
  if (!underHome) return userImport;
  return [managed || fixSetting, projectImport, userImport].filter(Boolean).join(", or ");
}

/** The roster does not load: name the cause (the setting, the blocking file or the folder) and the fixes. */
function notLoadedRow(input) {
  const { value, by, adminOnly, blocking, underHome, cwd } = input;
  const why =
    value === "claude-md"
      ? `Project instructions is claude-md in ${by}, which never loads AGENTS.md${adminOnly}`
      : underHome
        ? `${blocking[0]} exists and does not import ~/AGENTS.md, so Claude Code skips AGENTS.md under the ${by}`
        : `${cwd} is outside your home folder, and Claude Code reads AGENTS.md only from the working folder and above it (${by}${adminOnly})`;
  return {
    status: "WARN",
    detail: `~/AGENTS.md does not load here: ${why}. Fix: ${fixes(input)}. Until then the routing block tells the agent to read ~/AGENTS.md itself`,
  };
}

/** The one roster row (plus redundant-import notes) once the value and the files are known. */
function verdict(input) {
  const { value, source, by, adminOnly, fixSetting, searches, blocking, unchecked, underHome, cwd, platform, target } = input;
  if (value === "managed-only") {
    const fix = source === "managed" ? adminOnly : `; to load the roster, ${fixSetting}`;
    return [
      {
        status: "WARN",
        detail: `~/AGENTS.md does not load here: Project instructions is managed-only in ${by}, which excludes your CLAUDE.md files and every AGENTS.md${fix}`,
      },
    ];
  }
  const combined = value === INSTRUCTION_FILES_VALUE;
  if (combined && underHome)
    return [
      { status: "OK", direct: true, detail: `~/AGENTS.md loads here: Project instructions is ${value} in ${by}${adminOnly}` },
      ...redundantImportRows(searches, cwd, platform),
    ];
  const user = searches.at(-1);
  if (user.found)
    return [{ status: "OK", detail: `~/AGENTS.md loads here through an import in ${user.file} (Project instructions is ${value} in ${by}${adminOnly})` }];
  const imported = searches.find((entry) => entry.found)?.file;
  if (imported) {
    // An import is external, and needs approval, only when its target is outside the working folder.
    if (isInside(cwd, target, platform))
      return [{ status: "OK", detail: `~/AGENTS.md loads here through an import in ${imported} (Project instructions is ${value} in ${by}${adminOnly})` }];
    return [
      {
        status: "WARN",
        detail: `~/AGENTS.md may not load here: its only import is in ${imported}, and ${APPROVAL} (declining keeps it disabled) (${by}${adminOnly}). Fix: approve it, or add "@~/AGENTS.md" to ${input.userMemory}`,
      },
    ];
  }
  if (!KNOWN.has(value))
    return [
      {
        status: "WARN",
        detail: `unknown: Project instructions is ${JSON.stringify(value)} in ${by}, not a value this doctor knows; whether ~/AGENTS.md loads here cannot be told`,
      },
    ];
  if (value === "claude-md" || blocking.length || !underHome) return [notLoadedRow(input)];
  if (unchecked.length)
    return [{ status: "WARN", detail: `unknown: ${unchecked[0]} could not be checked, so whether it blocks ~/AGENTS.md here cannot be told` }];
  return [
    { status: "OK", direct: true, detail: `~/AGENTS.md loads here: no CLAUDE.md, CLAUDE.local.md or .claude/CLAUDE.md in this folder or above it (${by})` },
  ];
}

/** An OK that rests on Claude Code reading AGENTS.md itself does not hold for every session before 2.1.281. */
function olderVersionCaveat(row, claudeVersion) {
  if (!row.direct || !claudeVersion || atLeast(claudeVersion, INSTRUCTION_FILES_FLOORS.allSessions)) return row;
  const none = !atLeast(claudeVersion, INSTRUCTION_FILES_FLOORS.plugin);
  const why = none
    ? `does not load here: Claude Code reads AGENTS.md itself only from ${INSTRUCTION_FILES_FLOORS.plugin}`
    : `may not load here: before Claude Code ${INSTRUCTION_FILES_FLOORS.allSessions} some sessions (Amazon Bedrock, telemetry disabled) read CLAUDE.md files only`;
  return {
    status: "WARN",
    detail: `~/AGENTS.md ${why}, and ${claudeVersion} is installed. Fix: update Claude Code`,
  };
}

/** Why there is no roster file to load, or null when ~/AGENTS.md is there. */
function missingRoster(file, exists) {
  try {
    if (exists(file)) return null;
  } catch {
    return `unknown: ${file} could not be checked, so whether the roster loads cannot be told`;
  }
  return `~/AGENTS.md does not exist, so there is no roster to load; run canonkit reference`;
}

/**
 * @param {object} input
 * @param {string} input.home  resolved (realpath), like cwd
 * @param {string} input.cwd
 * @param {string} input.claudeDir  ~/.claude (its CLAUDE.md is always loaded and may import the roster)
 * @param {{ data?: object | null, error?: boolean } | null} input.managed
 * @param {{ data?: object | null, error?: boolean } | null} input.user
 * @param {string | null} [input.claudeVersion]
 * @param {(file: string) => string | null} input.readText  null when absent; throws when unreadable
 * @param {(file: string) => boolean} input.exists  throws when it cannot be told
 * @param {NodeJS.Platform} [input.platform]
 * @returns {{ status: "OK" | "WARN", detail: string }[]}
 */
export function diagnoseRoster(input) {
  // Paths and import tokens come from files anyone may have written, so control characters never reach the terminal.
  return rosterRows(input).map((row) => ({ ...row, detail: plain(row.detail) }));
}

function rosterRows({ home, cwd, claudeDir, managed, user, claudeVersion = null, readText, exists, platform = process.platform }) {
  const rosterFile = path.resolve(home, "AGENTS.md");
  const missing = missingRoster(rosterFile, exists);
  if (missing) return [{ status: "WARN", detail: missing }];
  const effective = effectiveInstructionFiles(managed, user);
  if ("unknown" in effective) return [{ status: "WARN", detail: `unknown: ${effective.unknown}, so whether ~/AGENTS.md loads here cannot be told` }];
  const { value, source } = effective;
  const target = fold(rosterFile, platform);
  const plugin = instructionFilesPlugin(claudeVersion) ?? INSTRUCTION_FILES_PLUGINS.current;
  const userMemory = path.join(claudeDir, "CLAUDE.md");
  const unchecked = [];
  const blocking = blockingFiles(cwd, exists, [userMemory, path.join(home, ".claude", "CLAUDE.md")], unchecked);
  // Imports can come from the project's CLAUDE.md files and, last, from the user memory file, which always loads.
  const searches = [...blocking, userMemory].map((file) => ({ file, ...findImport(file, target, { home, readText, platform }) }));
  const rows = verdict({
    value,
    source,
    by: source === "default" ? "default value" : `${source} settings`,
    adminOnly: source === "managed" ? "; only an administrator can change it" : "",
    fixSetting: `set Project instructions to ${INSTRUCTION_FILES_VALUE} (canonkit install --recommended does it, or put {"pluginConfigs":{"${plugin}":{"options":{"instructionFiles":"${INSTRUCTION_FILES_VALUE}"}}}} in ~/.claude/settings.json)`,
    searches,
    blocking,
    unchecked,
    underHome: isInside(home, cwd, platform),
    userMemory,
    cwd,
    platform,
    target,
  });
  const caveat = olderVersionCaveat(rows[0], claudeVersion);
  // On such a version an import may be what loads the file, so updating is the only advice: no note to remove one.
  if (caveat !== rows[0]) rows.splice(0, rows.length, caveat);
  const unknown = searches.flatMap((entry) => entry.unknown);
  if (unknown.length && rows[0].status === "WARN" && !searches.some((entry) => entry.found))
    rows.push({
      status: "WARN",
      detail: `unknown: imports in ${unknown[0]} could not be followed (unreadable file or more than ${MAX_IMPORT_HOPS} hops), so an import of ~/AGENTS.md may exist there`,
    });
  return rows;
}
