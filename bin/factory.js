/**
 * `canonkit factory install|uninstall`: copies the factory (factory/) into one
 * folder, registers the GitHub clones found there in its config.json and keeps
 * one crontab line that runs it every 6 hours. `canonkit install` never calls this.
 */
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { chmod, lstat, mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { PACKAGE_ROOT } from "./paths.js";
import { readWindowsRoots, resolveBin } from "./exec.js";

const SOURCE = path.join(PACKAGE_ROOT, "factory");
const MARKER = "# canonkit-factory";
const TOOLS = ["crontab", "git", "jq", "gh", "claude", "bwrap"];
const SCRIPTS = ["lint", "typecheck", "test", "build"];
const USAGE = "Usage: canonkit factory install [--dir <folder>] [--yes] | canonkit factory uninstall [--dir <folder>]";

/** Runs a program found by `which`; argv only, never a shell. */
function spawn(file, args, { cwd, input, env = process.env, encoding = "utf8" } = {}) {
  const r = spawnSync(file, args, { cwd, input, env, encoding, timeout: 60 * 1000, windowsHide: true });
  return { status: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "", error: r.error?.message ?? null };
}

function dependencies(dir, deps) {
  const platform = deps.platform ?? process.platform;
  return {
    platform,
    run: deps.run ?? spawn,
    which: deps.which ?? ((name) => resolveBin(name, { cwd: dir, windowsRoots: readWindowsRoots() })),
  };
}

/* ------------------------------------------------------------------ crontab */

// cron reads `%` as a newline and the line quotes the folder for sh.
function cronFolder(dir) {
  const folder = dir.split(path.sep).join("/");
  if (/[%"'$`\\\r\n]/.test(folder)) throw new Error(`The folder name cannot go in a crontab line (% quotes $ \` \\ or a newline): ${JSON.stringify(dir)}`);
  return folder;
}

const cronLine = (folder) => `0 */6 * * * cd "${folder}" && ./run.sh --once >/dev/null 2>>"${folder}/logs/cron.err" ${MARKER}`;

/**
 * True for the folder's marked line, or for a hand-added line that is nothing but
 * a schedule, `cd <folder> && ./run.sh [--once]` and redirections. Anything with
 * more in it is someone's own command and is never claimed.
 */
function isFactoryLine(line, folder, home) {
  if (line.trimStart().startsWith("#")) return false;
  const homeDir = home.split(path.sep).join("/");
  const command = line.replace(/\$\{HOME\}|\$HOME\b/g, () => homeDir).replace(/(^|[\s"'=])~(?=[/\s"']|$)/g, (_, before) => before + homeDir);
  const dir = folder.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const cd = `cd\\s+(?:"${dir}/?"|'${dir}/?'|${dir}/?)\\s*&&`;
  if (command.trimEnd().endsWith(MARKER)) return new RegExp(cd).test(command);
  const schedule = "(?:@\\w+|(?:[\\d*/,A-Za-z-]+\\s+){4}[\\d*/,A-Za-z-]+)";
  const redirection = `(?:\\s*(?:\\d?>>?|&>)\\s*(?:&\\d|"[^"$\`]*"|'[^']*'|[^\\s;&|<>"'$\`()#]+))`;
  return new RegExp(`^\\s*${schedule}\\s+${cd}\\s*\\./run\\.sh(?:\\s+--once)?${redirection}*\\s*$`).test(command);
}

/** The crontab with the folder's lines replaced by `replacement` (removed when null); other bytes kept. */
function rewriteCrontab(text, folder, home, replacement) {
  const lines = text.split(/(?<=\n)/).filter(Boolean);
  const mine = lines.map((line) => isFactoryLine(line.replace(/\n$/, ""), folder, home));
  const first = mine.indexOf(true);
  const claimed = lines.filter((_, i) => mine[i]).map((line) => line.replace(/\n$/, ""));
  const out = lines.filter((_, i) => !mine[i]);
  if (replacement !== null) {
    if (first >= 0) out.splice(first, 0, `${replacement}\n`);
    else {
      if (out.length && !out[out.length - 1].endsWith("\n")) out[out.length - 1] += "\n";
      out.push(`${replacement}\n`);
    }
  }
  return { text: out.join(""), claimed };
}

// The crontab is handled as bytes (latin1 keeps each one as a character), so lines
// that are not UTF-8 survive; what is compared with or added to it is converted.
const asBytes = (text) => Buffer.from(text, "utf8").toString("latin1");
const asText = (bytes) => Buffer.from(bytes, "latin1").toString("utf8");

function readCrontab({ run, which }) {
  const crontab = which("crontab");
  if (!crontab) throw new Error("Missing: crontab (install cron); nothing was changed.");
  const r = run(crontab, ["-l"], { env: { ...process.env, LC_ALL: "C" }, encoding: "latin1" });
  if (r.status === 0) return r.stdout;
  if (r.status === 1 && /no crontab for/i.test(r.stderr)) return "";
  throw new Error(`Cannot read the crontab (${r.error ?? (r.stderr.trim() || `exit ${r.status}`)}); nothing was changed.`);
}

function writeCrontab({ run, which }, text) {
  const r = run(/** @type {string} */ (which("crontab")), ["-"], { input: Buffer.from(text, "latin1") });
  if (r.status !== 0) throw new Error(`crontab rejected the new content: ${r.error ?? (r.stderr.trim() || `exit ${r.status}`)}`);
}

/* ------------------------------------------------------------- repositories */

function githubSlug(url) {
  const m = /^(?:https:\/\/(?:[^@/]+@)?github\.com\/|(?:ssh:\/\/)?git@github\.com[:/])([^/]+)\/([^/]+?)(?:\.git)?\/?$/i.exec(url.trim());
  // The same shape scripts/config.sh accepts: one bad entry would stop every round.
  const slug = m && `${m[1]}/${m[2]}`;
  return slug && /^[A-Za-z0-9][A-Za-z0-9_-]*\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(slug) ? slug : null;
}

async function discover(dir, { run, which }) {
  const git = /** @type {string} */ (which("git"));
  const found = [];
  const seen = new Set();
  const names = await readdir(dir).catch((err) => {
    if (err.code === "ENOENT") return [];
    throw err;
  });
  for (const folder of names.sort()) {
    const root = path.join(dir, folder);
    if (!existsSync(path.join(root, ".git"))) continue;
    const r = run(git, ["remote", "get-url", "origin"], { cwd: root });
    const repo = r.status === 0 ? githubSlug(r.stdout) : null;
    if (!repo || seen.has(repo.toLowerCase())) continue;
    seen.add(repo.toLowerCase());
    found.push({ folder, root, repo });
  }
  return found;
}

/** Install and validation commands for an npm repository; empty lists otherwise. */
async function detectValidation(root) {
  const none = { setup: [], validation: [] };
  if (!["package-lock.json", "npm-shrinkwrap.json"].some((file) => existsSync(path.join(root, file)))) return none;
  let scripts;
  try {
    scripts = JSON.parse(await readFile(path.join(root, "package.json"), "utf8")).scripts ?? {};
  } catch {
    return none;
  }
  const validation = SCRIPTS.filter((name) => typeof scripts[name] === "string" && !scripts[name].includes("no test specified")).map((name) =>
    name === "test" ? "npm test" : `npm run ${name}`,
  );
  return validation.length ? { setup: ["npm ci"], validation } : none;
}

const newEntry = (repo, { setup, validation }) => ({
  repo,
  enabled: true,
  priority: 50,
  mode: "active",
  min_interval_minutes: 60,
  setup,
  validation,
  allow: { commit: true, push: true, pr: true },
  require_approval: false,
  depends_on: [],
  protected_paths: [".env*"],
  review_paths: [],
  external_validations: [],
  validation_network: false,
});

function projectName(folder, projects) {
  const base =
    folder
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "repo";
  let name = base;
  for (let n = 2; Object.hasOwn(projects, name); n++) name = `${base}-${n}`;
  return name;
}

const isObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);

function signedInLogin({ run, which }) {
  const r = run(/** @type {string} */ (which("gh")), ["api", "user", "--jq", ".login"]);
  const login = r.status === 0 ? r.stdout.trim() : "";
  if (!login) throw new Error(`Cannot read the signed-in gh login (${r.error ?? (r.stderr.trim() || `exit ${r.status}`)}); nothing was changed.`);
  return login.toLowerCase();
}

/**
 * config.json with an entry added for every repository that has none. Someone
 * else's repository is added turned off.
 */
async function mergeConfig(dir, repositories, deps) {
  const file = path.join(dir, "config.json");
  const exists = existsSync(file);
  const source = exists ? file : path.join(SOURCE, "config.default.json");
  let config;
  try {
    config = JSON.parse(await readFile(source, "utf8"));
  } catch (err) {
    throw new Error(`Cannot read ${source} as JSON (${err.message}); nothing was changed.`);
  }
  if (!isObject(config) || (config.projects !== undefined && !isObject(config.projects)))
    throw new Error(`${source}: expected an object with a "projects" object; nothing was changed.`);
  const projects = (config.projects ??= {});
  const rows = [];
  let added = 0;
  let login;
  for (const { folder, root, repo } of repositories) {
    let entry = Object.entries(projects).find(([, value]) => String(value?.repo).toLowerCase() === repo.toLowerCase());
    const isNew = !entry;
    let foreign = false;
    if (!entry) {
      login ??= signedInLogin(deps);
      foreign = repo.split("/")[0].toLowerCase() !== login;
      entry = [projectName(folder, projects), { ...newEntry(repo, await detectValidation(root)), enabled: !foreign }];
      projects[entry[0]] = entry[1];
      added++;
    }
    rows.push({ name: entry[0], repo, isNew, foreign, validation: entry[1].validation ?? [] });
  }
  return { file, config, rows, changed: !exists || added > 0, empty: !Object.keys(projects).length };
}

/* -------------------------------------------------------------------- files */

// A new file renamed into place: a running round keeps reading the old one (bash
// reads lazily), and a link at the destination is replaced, never written through.
async function replaceFile(file, content, mode) {
  const tmp = `${file}.canonkit-${process.pid}.tmp`;
  try {
    await writeFile(tmp, content, { flag: "wx", mode });
    await chmod(tmp, mode);
    await rename(tmp, file);
  } finally {
    await rm(tmp, { force: true });
  }
}

/** The shipped code, and a refusal before any write if a destination folder is not a plain folder. */
async function codePlan(dir) {
  if (existsSync(path.join(dir, ".git"))) throw new Error(`${dir} is a Git repository; --dir takes the folder that holds your repositories.`);
  const files = [];
  const folders = ["logs"];
  for (const item of await readdir(SOURCE, { recursive: true, withFileTypes: true })) {
    const from = path.join(item.parentPath, item.name);
    const to = path.relative(SOURCE, from);
    if (item.isDirectory()) folders.push(to);
    else if (to !== "config.default.json" && to !== "README.md" && item.name !== ".gitignore") files.push({ from, to });
  }
  // The factory's tests stay in canonkit's repository.
  const isTest = (to) => to.split(path.sep)[0] === "tests";
  for (const folder of folders.filter((to) => !isTest(to))) {
    const target = path.join(dir, folder);
    const info = await lstat(target).catch(() => null);
    if (info && (!info.isDirectory() || existsSync(path.join(target, ".git"))))
      throw new Error(`${target} is in the way (a link, a file or a repository); nothing was changed.`);
  }
  return { files: files.filter((file) => !isTest(file.to)), folders: folders.filter((to) => !isTest(to)) };
}

/** Existing files of the folder that the install would change. */
async function replacements(dir, writes) {
  const changed = [];
  for (const { to, content } of writes) {
    const current = await readFile(path.join(dir, to)).catch((err) => {
      if (err.code === "ENOENT") return null;
      throw err;
    });
    if (current && !current.equals(content)) changed.push(to);
  }
  return changed;
}

async function writeCode(dir, { files, folders }) {
  for (const folder of folders) await mkdir(path.join(dir, folder), { recursive: true });
  for (const { from, to } of files) {
    const content = await readFile(from);
    // npm can drop the executable bit: take it from the shebang instead.
    await replaceFile(path.join(dir, to), content, content.subarray(0, 2).toString() === "#!" ? 0o755 : 0o644);
  }
}

/* ----------------------------------------------------------------- commands */

function missingPrerequisites({ platform, run, which }) {
  if (platform !== "linux") return [`Linux (this is ${platform}; on Windows, run it inside WSL)`];
  const missing = TOOLS.filter((name) => !which(name));
  const gh = which("gh");
  if (gh && run(gh, ["auth", "status"]).status !== 0) missing.push("gh sign-in (run: gh auth login)");
  return missing;
}

async function confirmed({ yes, interactive, prompt }) {
  if (yes) return true;
  if (!interactive) {
    console.error("No terminal to confirm in: pass --yes. Nothing was changed.");
    return false;
  }
  const ask = prompt ?? (await import("prompts")).default;
  const answer = await ask({ type: "confirm", name: "install", message: "Install and schedule the factory?", initial: false });
  if (answer?.install === true) return true;
  console.error("Cancelled: nothing was changed.");
  return false;
}

async function install(ctx, dir, home, deps, options) {
  const missing = missingPrerequisites(deps);
  if (missing.length) {
    console.error(`Missing: ${missing.join(", ")}. Nothing was changed.`);
    return 1;
  }
  const folder = cronFolder(dir);
  const current = readCrontab(deps);
  const code = await codePlan(dir);
  const { file, config, rows, changed, empty } = await mergeConfig(dir, await discover(dir, deps), deps);
  if (empty) {
    console.error(`No clone with a GitHub origin in ${dir}. Clone a repository there and run this again. Nothing was changed.`);
    return 1;
  }
  const line = cronLine(folder);
  const json = Buffer.from(`${JSON.stringify(config, null, 2)}\n`);
  const writes = await Promise.all(code.files.map(async ({ from, to }) => ({ to, content: await readFile(from) })));
  const overwritten = await replacements(dir, changed ? [...writes, { to: "config.json", content: json }] : writes);

  ctx.log(`Factory folder: ${dir}`);
  ctx.log("Repositories:");
  for (const row of rows) {
    ctx.log(`  ${row.name} (${row.repo})${row.isNew ? "  new" : ""}`);
    if (row.foreign)
      ctx.log(
        `    added turned off: it is not yours, and its backlog, hooks and settings would run as you. Set projects.${row.name}.enabled to true in ${file} to include it.`,
      );
    ctx.log(
      row.validation.length
        ? `    validation: ${row.validation.join(", ")}`
        : `    no validation commands: skipped until you fill in projects.${row.name}.setup and .validation in ${file}`,
    );
  }
  ctx.log(`Cron line:\n  ${line}`);
  for (const old of rewriteCrontab(current, asBytes(folder), asBytes(home), asBytes(line)).claimed)
    if (asText(old) !== line) ctx.log(`Cron line that will be replaced:\n  ${asText(old)}`);
  if (overwritten.length) ctx.log(`Files in the folder that will be replaced: ${overwritten.join(", ")}`);
  ctx.log("Each listed repository's backlog, hooks and settings run as you.");
  ctx.log("Pull requests are opened with your gh login, and each round spends Claude usage.");
  if (ctx.dryRun) {
    ctx.log("Nothing was changed.");
    return 0;
  }
  if (!(await confirmed(options))) return 1;

  await writeCode(dir, code);
  if (changed) await replaceFile(file, json, existsSync(file) ? (await stat(file)).mode & 0o777 : 0o600);
  // Read again: the crontab may have changed while the question was open.
  const before = readCrontab(deps);
  const after = rewriteCrontab(before, asBytes(folder), asBytes(home), asBytes(line)).text;
  if (after !== before) writeCrontab(deps, after);
  ctx.log("Installed. Cron runs only while this machine (or WSL) is running; stop it with canonkit factory uninstall.");
  return 0;
}

function uninstall(ctx, dir, home, deps) {
  const folder = cronFolder(dir);
  const { text, claimed } = rewriteCrontab(readCrontab(deps), asBytes(folder), asBytes(home), null);
  if (!claimed.length) {
    ctx.log(`No factory cron line for ${dir}.`);
    return 0;
  }
  for (const line of claimed) ctx.log(`Cron line that will be removed:\n  ${asText(line)}`);
  if (!ctx.dryRun) writeCrontab(deps, text);
  ctx.log(`${ctx.dryRun ? "would remove" : "Removed"} the factory cron line for ${dir}. Its files were kept.`);
  return 0;
}

/**
 * @param {{ dryRun: boolean, log: (message: string) => void }} ctx
 * @param {string[]} rest
 * @param {{ dir?: string | null, yes?: boolean, interactive?: boolean, prompt?: Function, home?: string,
 *   platform?: NodeJS.Platform, run?: typeof spawn, which?: (name: string) => string | null }} [options]
 */
async function factoryCommand(ctx, rest, options = {}) {
  const [sub, ...extra] = rest;
  if (!["install", "uninstall"].includes(sub) || extra.length || options.dir === null || options.dir === "") {
    console.error(USAGE);
    return 1;
  }
  const home = options.home ?? os.homedir();
  const dir = path.resolve(options.dir ?? path.join(home, "fabrica"));
  const deps = dependencies(dir, options);
  return sub === "install" ? install(ctx, dir, home, deps, options) : uninstall(ctx, dir, home, deps);
}

export { factoryCommand, githubSlug, spawn };
