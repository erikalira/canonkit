// @ts-check
/**
 * The person's model and effort choices, and how they resolve per agent.
 *
 * Two files with one shape (version 1):
 *   ~/.canonkit/models.json             user choices, every project
 *   <project>/.canonkit/models.json     project choices, committable
 *
 * The user file also has a derived copy inside Claude Code's orchestrate skill
 * (claudeCopyPath): Claude Code's Read tool refuses ~/.canonkit when reads are
 * limited to the working directories, and no permission rule opens it.
 *
 *   { "version": 1, "harnesses": { "claude": {
 *       "levels": { "deep": { "model": "opus", "effort": "high" } },
 *       "agents": { "qa-reviewer": { "effort": "high" } } } } }
 *
 * Need levels (light, standard, deep) are the recommended path; a per-agent
 * entry overrides its level. Model and effort resolve independently, in the
 * order: project agent, project level, user agent, user level, inherit.
 * Nothing here ships a default: no configuration means inherit everywhere.
 *
 * Unknown keys are kept on rewrite, and a file with another `version` is
 * refused rather than overwritten, so an older canonkit never erases what a
 * newer one wrote. Additive keys stay at version 1; the version changes only
 * when an existing field changes meaning.
 *
 * "The project" is one thing everywhere: the enclosing Git repository's root,
 * or the current directory outside one (projectRoot). A project file comes
 * from whoever wrote the repository, so it is read and written without
 * following links, and it never reaches a user-level file.
 */
import { readFile, writeFile, mkdir, rename, rm, lstat, stat, realpath } from "node:fs/promises";
import { existsSync, realpathSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { repositoryRoot } from "./security.js";
import { formerName } from "./renames.js";
import { claudeHome } from "./paths.js";

/**
 * @typedef {object} ChoiceEntry One level or agent entry.
 * @property {string} [model]
 * @property {string} [effort]
 * @property {boolean} [unverified]
 */
/**
 * @typedef {object} HarnessChoices
 * @property {Record<string, ChoiceEntry>} [levels] Keyed by need level.
 * @property {Record<string, ChoiceEntry>} [agents] Keyed by agent name.
 */
/**
 * @typedef {object} ModelChoices A models.json document; unknown keys are kept.
 * @property {number} version
 * @property {Record<string, HarnessChoices>} [harnesses]
 */
/** @typedef {{ value: string | null, source: string, unverified: boolean }} ResolvedField */

const CONFIG_VERSION = 1;
// Two small documents; anything larger is not one canonkit wrote.
const MAX_BYTES = 64 * 1024;

/**
 * The fields each harness is verified to act on in a generated agent file,
 * and so the harnesses whose choices are applied at all. A choice is written
 * only into a field listed here; a field is added only with its source and
 * the date it was checked. The other harnesses get theirs in the change that
 * adds their discovery adapter.
 *
 * @type {Record<string, string[]>}
 */
const HONORED_FIELDS = {
  // code.claude.com/docs/en/sub-agents, "Frontmatter reference", checked
  // 2026-11-10: `model` takes an alias, a full model ID or inherit; `effort`
  // (low..max) overrides the session effort level. `model` was also verified
  // by running Claude Code 2.1.322; `effort` is documented but showed no
  // observable effect (kept by decision; openspec/changes/runtime-model-discovery/evidence.md).
  claude: ["model", "effort"],
  // learn.chatgpt.com/docs/agent-configuration/subagents, checked 2026-11-10:
  // custom agent TOML accepts model and model_reasoning_effort. The latter is
  // named `effort` in canonkit choices and mapped when the file is generated.
  codex: ["model", "effort"],
  opencode: [],
  copilot: [],
};
const APPLIED = Object.keys(HONORED_FIELDS).filter((h) => HONORED_FIELDS[h].length);
const FIELDS = /** @type {const} */ (["model", "effort"]);
// A model or effort is passed to a harness as a parameter and written into
// generated files. It is serialized safely there; this keeps it a short,
// printable string so a cloned project's file cannot smuggle structure in.
// Brackets are allowed for Claude Code's `[1m]` suffix (`sonnet[1m]`); the
// value is always written JSON-quoted, never raw.
const VALUE = /^[A-Za-z0-9][A-Za-z0-9._:/@+\[\]-]{0,127}$/;
const NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;

const userConfigPath = (home = os.homedir()) => path.join(home, ".canonkit", "models.json");
const projectConfigPath = (/** @type {string} */ root) => path.join(root, ".canonkit", "models.json");

/** @returns {ModelChoices} */
const empty = () => ({ version: CONFIG_VERSION, harnesses: {} });

/**
 * @param {string} file
 * @param {string} where
 * @param {any} entry Unchecked input.
 */
function checkEntry(file, where, entry) {
  if (typeof entry !== "object" || entry === null || Array.isArray(entry)) throw new Error(`${file}: ${where} must be an object`);
  for (const field of FIELDS) {
    if (entry[field] !== undefined && (typeof entry[field] !== "string" || !VALUE.test(entry[field]))) {
      throw new Error(`${file}: ${where}.${field} must be a model or effort name (letters, digits and . _ : / @ + - [ ])`);
    }
  }
  if (entry.unverified !== undefined && typeof entry.unverified !== "boolean") throw new Error(`${file}: ${where}.unverified must be true or false`);
}

/**
 * Throws on anything resolve() could not use as-is.
 *
 * @param {string} file
 * @param {any} data Unchecked input.
 * @returns {ModelChoices}
 */
function validate(file, data) {
  if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error(`${file}: not a JSON object`);
  if (data.version !== CONFIG_VERSION) {
    throw new Error(
      `${file}: version ${JSON.stringify(data.version)} is not supported by this canonkit (expected ${CONFIG_VERSION}); refusing to read or overwrite it`,
    );
  }
  const harnesses = data.harnesses ?? {};
  if (typeof harnesses !== "object" || harnesses === null || Array.isArray(harnesses)) throw new Error(`${file}: harnesses must be an object`);
  for (const [harness, choice] of Object.entries(harnesses)) {
    // Keys are written into messages escaped: a hostile key must not put
    // terminal escapes or new lines into output a person or a model reads.
    const h = JSON.stringify(harness);
    if (typeof choice !== "object" || choice === null || Array.isArray(choice)) throw new Error(`${file}: harnesses[${h}] must be an object`);
    for (const kind of ["levels", "agents"]) {
      const map = choice[kind] ?? {};
      if (typeof map !== "object" || map === null || Array.isArray(map)) throw new Error(`${file}: harnesses[${h}].${kind} must be an object`);
      for (const [name, entry] of Object.entries(map)) {
        if (!NAME.test(name)) throw new Error(`${file}: harnesses[${h}].${kind} has an invalid name ${JSON.stringify(name)}`);
        checkEntry(file, `harnesses[${h}].${kind}.${name}`, entry);
      }
    }
  }
  return data;
}

/**
 * Refuse a project path that is, or sits in a `.canonkit` folder that is, a
 * link: a cloned repository could point it at a file of the person's.
 *
 * @param {string} file
 */
async function refuseProjectLinks(file) {
  for (const p of [path.dirname(file), file]) {
    try {
      if ((await lstat(p)).isSymbolicLink()) throw new Error(`${p} is a symbolic link or junction; refusing to use project model choices through it`);
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
    }
  }
}

/**
 * The choices in `file`, or an empty version-1 document when it does not
 * exist. `project: true` refuses links; the user's own file may be one (a
 * dotfile manager), but it must still be a small regular file. A leading
 * U+FEFF is ignored, and a file that is empty or only whitespace/BOM counts
 * as missing.
 *
 * @param {string} file
 * @param {{ project?: boolean }} [options]
 */
async function readChoices(file, { project = false } = {}) {
  if (project) await refuseProjectLinks(file);
  let info;
  try {
    info = await stat(file);
  } catch (err) {
    if (err.code === "ENOENT") return empty();
    throw err;
  }
  if (!info.isFile()) throw new Error(`${file}: not a regular file`);
  if (info.size > MAX_BYTES) throw new Error(`${file}: larger than ${MAX_BYTES} bytes; not a model choices file`);
  let text = await readFile(file, "utf8");
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (text.trim() === "") return empty();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`${file}: not valid JSON`);
  }
  return validate(file, data);
}

/**
 * Atomic rewrite; the document is validated first, unknown keys included as they are.
 *
 * @param {string} file
 * @param {ModelChoices} data
 * @param {{ project?: boolean }} [options]
 */
async function writeChoices(file, data, { project = false } = {}) {
  validate(file, data);
  if (project) await refuseProjectLinks(file);
  const target = !project && existsSync(file) ? realpathSync(file) : file;
  await mkdir(path.dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.tmp`;
  try {
    await writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`);
    await rename(tmp, target);
  } catch (err) {
    await rm(tmp, { force: true });
    throw err;
  }
}

// CLAUDE_CONFIG_DIR belongs to the real home only: another `home` is self-contained.
const claudeCopyPath = (home = os.homedir()) =>
  path.join(home === os.homedir() ? claudeHome() : path.join(home, ".claude"), "skills", "orchestrate", "models.json");

// What a protected, read-only or busy folder answers; anything else propagates.
const UNWRITABLE = new Set(["EACCES", "EPERM", "EROFS", "EBUSY", "EEXIST"]);

/** @param {string} file */
async function lstatOrNull(file) {
  try {
    return await lstat(file);
  } catch (err) {
    if (err.code === "ENOENT") return null;
    throw err;
  }
}

/**
 * Whether the skill is installed. Not existsSync(), which also answers false
 * for a folder that cannot be entered.
 *
 * @param {string} folder
 */
async function probeSkill(folder) {
  try {
    await stat(path.join(folder, "SKILL.md"));
    return "installed";
  } catch (err) {
    if (err.code === "ENOENT" || err.code === "ENOTDIR") return "absent";
    if (!UNWRITABLE.has(err.code)) throw err;
    return "denied";
  }
}

/**
 * The copy compared with the user choices; null while the orchestrate skill is
 * not installed for Claude Code. `source` is null when there are no choices.
 * "link" covers the copy and its folder, neither of which is ever followed.
 * A skill folder that cannot be entered is "unreadable", not absent.
 * Throws on a user file readChoices() refuses.
 *
 * @param {string} [home]
 */
async function inspectChoicesCopy(home = os.homedir()) {
  const file = claudeCopyPath(home);
  const folder = path.dirname(file);
  const skill = await probeSkill(folder);
  if (skill === "absent") return null;
  await readChoices(userConfigPath(home));
  let source = null;
  try {
    const bytes = await readFile(userConfigPath(home));
    if (bytes.toString("utf8").trim() !== "") source = bytes;
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
  }
  const found = (/** @type {"current" | "missing" | "outdated" | "leftover" | "link" | "not-a-file" | "unreadable"} */ state) => ({ file, source, state });
  if (skill === "denied") return found("unreadable");
  const info = await lstatOrNull(file);
  if ((await lstatOrNull(folder))?.isSymbolicLink() || info?.isSymbolicLink()) return found("link");
  if (!info) return found(source ? "missing" : "current");
  if (!info.isFile()) return found("not-a-file");
  if (!source) return found("leftover");
  let copy;
  try {
    copy = await readFile(file);
  } catch (err) {
    if (!UNWRITABLE.has(err.code)) throw err;
    return found("unreadable");
  }
  return found(copy.equals(source) ? "current" : "outdated");
}

/**
 * Bring the copy in line with the user choices. A copy that cannot be written
 * is reported, never an error: the choices themselves are already saved.
 *
 * @param {{ log: (line: string) => void, dryRun?: boolean }} ctx
 * @param {{ home?: string, planned?: boolean }} [options] `planned`: this run installs
 *   the skill and has choices, so a dry run names a copy that does not exist yet.
 */
async function refreshChoicesCopy(ctx, { home = os.homedir(), planned = false } = {}) {
  const found = await inspectChoicesCopy(home);
  if (!found || (found.state === "current" && !found.source)) {
    if (ctx.dryRun && planned) ctx.log(`would write the model choices copy -> ${claudeCopyPath(home)}`);
    return;
  }
  if (found.state === "current") return;
  const { file, source, state } = found;
  const warn = (/** @type {string} */ why) =>
    ctx.log(`WARN the model choices copy Claude Code reads (${file}) was not updated: ${why}, then run npx canonkit install --claude from your own terminal`);
  if (state === "link") return warn("it, or its folder, is a link; replace the link");
  if (state === "not-a-file") return warn("it is not a regular file; move it away");
  if (state === "unreadable") return warn("it, or its folder, cannot be read; fix the permissions");
  if (ctx.dryRun) return ctx.log(source ? `would write the model choices copy -> ${file}` : `would remove the model choices copy: ${file}`);
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    if (source) {
      // "wx" never writes through something already at the temporary name.
      await writeFile(tmp, source, { flag: "wx" });
      await rename(tmp, file);
    } else await rm(file);
  } catch (err) {
    await rm(tmp, { force: true }).catch(() => {});
    if (!UNWRITABLE.has(err.code)) throw err;
    return warn(`${err.code}; check that the folder is writable`);
  }
  ctx.log(source ? `Installed model choices copy -> ${file}` : `Removed model choices copy: ${file}`);
}

/**
 * Uninstall's half: drop the copy whatever the user file says. A link is the
 * person's and stays.
 *
 * @param {{ log: (line: string) => void, dryRun?: boolean }} ctx
 * @param {{ home?: string }} [options]
 */
async function removeChoicesCopy(ctx, { home = os.homedir() } = {}) {
  const file = claudeCopyPath(home);
  if ((await lstatOrNull(path.dirname(file)))?.isSymbolicLink()) return;
  if (!(await lstatOrNull(file))?.isFile()) return;
  if (ctx.dryRun) return ctx.log(`would remove the model choices copy: ${file}`);
  try {
    await rm(file);
  } catch (err) {
    if (!UNWRITABLE.has(err.code)) throw err;
    return ctx.log(`WARN could not remove the model choices copy ${file}: ${err.code}; delete it by hand`);
  }
  ctx.log(`Removed model choices copy: ${file}`);
}

/**
 * Set (or with null, clear) one level or agent entry in a loaded document.
 * Keeps the rest of the document, unknown keys included.
 *
 * @param {ModelChoices} data
 * @param {string} harness
 * @param {"levels" | "agents"} kind
 * @param {string} name
 * @param {ChoiceEntry | null} entry
 */
function setChoice(data, harness, kind, name, entry) {
  if (kind !== "levels" && kind !== "agents") throw new Error(`setChoice: kind must be levels or agents, not ${kind}`);
  data.harnesses ??= {};
  data.harnesses[harness] ??= {};
  data.harnesses[harness][kind] ??= {};
  if (entry === null) delete data.harnesses[harness][kind][name];
  else data.harnesses[harness][kind][name] = entry;
  // The old-named entry goes too, or a cleared choice would come back.
  const old = kind === "agents" ? formerName(name) : undefined;
  if (old) delete data.harnesses[harness][kind][old];
  return data;
}

/**
 * An agent's own entry in one document. A file written before 4.0 keys it by the
 * old name; an entry under the role name replaces that one whole. Reading never
 * rewrites the file.
 *
 * @param {ModelChoices | null | undefined} doc
 * @param {string} harness
 * @param {string} name
 * @returns {ChoiceEntry | undefined}
 */
function agentEntry(doc, harness, name) {
  const agents = doc?.harnesses?.[harness]?.agents;
  const old = formerName(name);
  return agents?.[name] ?? (old ? agents?.[old] : undefined);
}

/**
 * The project from `cwd`, for every command: the enclosing Git repository's
 * root, or `cwd` itself outside one. Never a parent outside the repository,
 * and never the home folder, whose ~/.canonkit is the user layer. Throws on
 * a repository marker security.js does not trust.
 */
async function projectRoot(cwd = process.cwd(), home = os.homedir()) {
  const root = (await repositoryRoot(cwd)) ?? (await realpath(cwd));
  const homeReal = await realpath(home).catch(() => path.resolve(home));
  return path.resolve(root) === path.resolve(homeReal) ? null : root;
}

const SOURCES = {
  projectAgent: "project agent override",
  projectLevel: "project level",
  userAgent: "user agent override",
  userLevel: "user level",
  inherit: "inherit",
};

/**
 * One agent's effective model and effort for one harness. `project` may be
 * null (outside a project, or for user-level installed agents). Each field is
 * { value, source, unverified }; value is null when it resolves to inherit.
 *
 * @param {{ name: string, need: string }} agent
 * @param {string} harness
 * @param {{ user?: ModelChoices, project?: ModelChoices | null }} [documents]
 * @returns {{ model: ResolvedField, effort: ResolvedField }}
 */
function resolve(agent, harness, { user = empty(), project = null } = {}) {
  /** @type {{ entry: ChoiceEntry, source: string }[]} */
  const layers = [];
  const add = (/** @type {ChoiceEntry | undefined} */ entry, /** @type {string} */ source) => {
    if (entry) layers.push({ entry, source });
  };
  add(agentEntry(project, harness, agent.name), SOURCES.projectAgent);
  add(project?.harnesses?.[harness]?.levels?.[agent.need], SOURCES.projectLevel);
  add(agentEntry(user, harness, agent.name), SOURCES.userAgent);
  add(user.harnesses?.[harness]?.levels?.[agent.need], SOURCES.userLevel);
  const out = /** @type {{ model: ResolvedField, effort: ResolvedField }} */ ({});
  for (const field of FIELDS) {
    const hit = layers.find((l) => l.entry[field] !== undefined);
    out[field] = hit
      ? { value: /** @type {string} */ (hit.entry[field]), source: hit.source, unverified: hit.entry.unverified === true }
      : { value: null, source: SOURCES.inherit, unverified: false };
  }
  return out;
}

export {
  CONFIG_VERSION,
  HONORED_FIELDS,
  APPLIED,
  SOURCES,
  userConfigPath,
  projectConfigPath,
  projectRoot,
  readChoices,
  writeChoices,
  claudeCopyPath,
  inspectChoicesCopy,
  refreshChoicesCopy,
  removeChoicesCopy,
  setChoice,
  agentEntry,
  resolve,
  validate,
  VALUE,
};
