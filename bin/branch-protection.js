// @ts-check
// `doctor --github`: whether the default branch of `origin` on github.com
// requires a pull request and blocks force pushes and deletion. Read-only (every
// request is a GET) and opt-in. A rule that cannot be read is "not verified",
// never "missing". Contract: openspec/changes/doctor-default-branch-protection/.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { childEnv, readWindowsRoots, resolveBin } from "./exec.js";
import { repositoryRoot } from "./security.js";

const TIMEOUT = 10_000;
const PAGE = 100;
const RULES = /** @type {const} */ ([
  { type: "pull_request", name: "pull request required" },
  { type: "non_fast_forward", name: "force pushes blocked" },
  { type: "deletion", name: "deletion blocked" },
]);

/**
 * @typedef {{status: number | null, stdout: string, stderr: string, error: string | null}} RunResult
 * @typedef {(args: string[]) => RunResult} Runner
 * @typedef {{status: "OK" | "WARN", detail: string, more: string[], always?: boolean}} Row
 * @typedef {"yes" | "no" | "unknown"} Bypass whether the current login can get past a rule
 */

/**
 * owner and repository of a github.com remote over HTTPS or SSH, or null. The
 * URL comes from the repository, so this is what keeps it from choosing where
 * the token is sent.
 *
 * @param {string} url
 */
export function parseRemote(url) {
  const m =
    /^(?:https:\/\/(?:[^/@\s]*@)?github\.com(?::443)?\/|ssh:\/\/(?:[^/@\s]*@)?github\.com(?::22)?\/|(?:[^/@:\s]*@)?github\.com:)([^/]+)\/([^/]+?)(?:\.git)?\/?$/i.exec(
      url.trim(),
    );
  if (!m) return null;
  const [, owner, repo] = m;
  const safe = (/** @type {string} */ s) => /^[A-Za-z0-9_.-]+$/.test(s) && s !== "." && s !== "..";
  return safe(owner) && safe(repo) ? { owner, repo } : null;
}

const isObject = (/** @type {unknown} */ v) => !!v && typeof v === "object" && !Array.isArray(v);
const printable = (/** @type {string} */ s) => s.replace(/[\u0000-\u001f\u007f-\u009f]/g, "");

/**
 * One GET. The body on success; on failure only a short reason, never what gh or
 * GitHub printed.
 *
 * @param {Runner} run
 * @param {string} route
 * @returns {{body?: any, reason?: string}}
 */
function get(run, route) {
  try {
    const r = run(["api", "--method", "GET", "--hostname", "github.com", route]);
    if (r.error) return { reason: "gh timed out or could not be started" };
    if (r.status === 4) return { reason: "gh is not logged in to github.com" };
    if (r.status !== 0) {
      const code = /\(HTTP (\d{3})\)/.exec(r.stderr)?.[1];
      return {
        reason: code ? `GitHub answered HTTP ${code} (no access, or not available on this plan)` : "gh could not reach GitHub (offline or not logged in)",
      };
    }
    return { body: JSON.parse(r.stdout) };
  } catch {
    return { reason: "the answer could not be read" };
  }
}

/**
 * What classic branch protection provides: per rule, its bypass or null when it
 * does not provide it, or undefined when that cannot be told.
 *
 * @param {any} body
 * @returns {Record<string, Bypass | null | undefined>}
 */
function classicRules(body) {
  if (!isObject(body)) return {};
  const admins = body.enforce_admins?.enabled;
  /** @type {Bypass} */
  const base = admins === true ? "no" : admins === false ? "yes" : "unknown";
  const blocked = (/** @type {any} */ setting) => (setting?.enabled === false ? base : setting?.enabled === true ? null : undefined);
  const reviews = body.required_pull_request_reviews;
  /** @type {Bypass | null | undefined} */
  let pull = reviews === undefined ? null : isObject(reviews) ? base : undefined;
  const allowed = isObject(reviews) ? reviews.bypass_pull_request_allowances : undefined;
  if (pull && allowed !== undefined) {
    const lists = isObject(allowed) ? Object.values(allowed) : [null];
    if (!lists.every(Array.isArray)) pull = pull === "yes" ? "yes" : "unknown";
    else if (lists.some((list) => list.length)) pull = "yes";
  }
  return { pull_request: pull, non_fast_forward: blocked(body.allow_force_pushes), deletion: blocked(body.allow_deletions) };
}

/** @returns {Row} */
function unverified(/** @type {string} */ where, /** @type {string} */ reason) {
  return { status: "WARN", detail: `${where}not verified: ${RULES.map((r) => r.name).join(", ")}`, more: [`not read: ${reason}`] };
}

/**
 * What both mechanisms say about each rule, sorted into what the row reports.
 * `rules` is the rulesets' list for the branch, or null when it was not read.
 *
 * @param {{type: string, ruleset_id?: unknown}[] | null} rules
 * @param {Record<string, Bypass | null | undefined>} classic
 * @param {(id: unknown) => Bypass} rulesetBypass
 */
function sortRules(rules, classic, rulesetBypass) {
  /** @type {Record<"missing" | "bypassable" | "bypassUnknown" | "unverified" | "present", string[]>} */
  const found = { missing: [], bypassable: [], bypassUnknown: [], unverified: [], present: [] };
  let classicBypassable = false;
  for (const { type, name } of RULES) {
    /** @type {Bypass[]} */
    const providers = [];
    const fromClassic = classic[type];
    if (fromClassic) providers.push(fromClassic);
    for (const r of rules ?? []) {
      if (r.type !== type) continue;
      if (providers.includes("no")) break;
      providers.push(rulesetBypass(r.ruleset_id));
    }
    if (!providers.length) {
      const bothRead = rules !== null && rules.length < PAGE && fromClassic === null;
      found[bothRead ? "missing" : "unverified"].push(name);
      continue;
    }
    found.present.push(name);
    if (providers.includes("no")) continue;
    // A source that was not read in full may hold the provider nobody can bypass.
    const partial = rules === null || rules.length >= PAGE || fromClassic === undefined;
    if (partial || providers.includes("unknown")) found.bypassUnknown.push(name);
    else {
      found.bypassable.push(name);
      classicBypassable ||= fromClassic === "yes";
    }
  }
  return { ...found, classicBypassable };
}

/**
 * @param {string} where
 * @param {ReturnType<typeof sortRules>} found
 * @param {boolean} admin
 * @param {Set<string | undefined>} reasons
 * @returns {Row}
 */
function reportRow(where, found, admin, reasons) {
  const parts = [];
  if (found.missing.length) parts.push(`missing: ${found.missing.join(", ")}`);
  if (found.bypassable.length) {
    const who = found.classicBypassable ? " (administrators or listed accounts can bypass)" : " (this login can bypass)";
    parts.push(`bypassable${who}: ${found.bypassable.join(", ")}`);
  }
  if (found.bypassUnknown.length) parts.push(`bypass not verified: ${found.bypassUnknown.join(", ")}`);
  if (found.unverified.length) parts.push(`not verified: ${found.unverified.join(", ")}`);

  const more = [];
  if (found.missing.length) {
    more.push(
      "set on the default branch: require a pull request with 0 approvals, block force pushes, restrict deletion, no bypass.",
      "this applies to you too: direct pushes to the default branch, your own hotfixes included, will be refused.",
    );
  }
  if (found.present.length) {
    const login = admin ? " (this login is one)" : "";
    more.push(`an administrator${login} can still remove these rules, and with 0 approvals anyone with write access`, "can merge their own pull request.");
  }
  if (found.unverified.length || found.bypassUnknown.length) for (const reason of reasons) more.push(`not read: ${reason}`);

  // `always`: the short report names an OK row only; this one carries caveats.
  const detail = where + (parts.join("; ") || "pull request required, force pushes and deletion blocked");
  return { status: parts.length ? "WARN" : "OK", detail, more, always: true };
}

/**
 * @param {{ remote: string, run: Runner }} options
 * @returns {Row}
 */
export function evaluateProtection({ remote, run }) {
  const at = parseRemote(remote);
  if (!at) return unverified("", "origin is not a github.com repository over HTTPS or SSH");
  const slug = `${at.owner}/${at.repo}`;
  const repo = get(run, `repos/${slug}`);
  const branch = repo.body?.default_branch;
  if (typeof branch !== "string" || !branch || branch === "." || branch === "..") {
    return unverified(`${slug}: `, repo.reason ?? "no default branch in the answer");
  }
  const where = `${slug} ${printable(branch)}: `;
  const encoded = encodeURIComponent(branch);
  const reasons = new Set();
  const read = (/** @type {string} */ route) => {
    const r = get(run, `repos/${slug}/${route}`);
    if (r.reason) reasons.add(r.reason);
    return r.body;
  };

  const listed = read(`rules/branches/${encoded}?per_page=${PAGE}`);
  const rules = Array.isArray(listed) && listed.every((r) => isObject(r) && typeof r.type === "string") ? listed : null;
  const summary = read(`branches/${encoded}`);
  /** @type {Record<string, Bypass | null | undefined>} */
  let classic = {};
  if (summary?.protected === false) classic = { pull_request: null, non_fast_forward: null, deletion: null };
  else if (summary?.protected === true) classic = classicRules(read(`branches/${encoded}/protection`));

  const rulesets = new Map();
  /** @returns {Bypass} */
  const rulesetBypass = (/** @type {unknown} */ id) => {
    if (!Number.isSafeInteger(id)) return "unknown";
    if (!rulesets.has(id)) {
      const can = read(`rulesets/${id}`)?.current_user_can_bypass;
      rulesets.set(id, can === "never" ? "no" : typeof can === "string" ? "yes" : "unknown");
    }
    return rulesets.get(id);
  };

  return reportRow(where, sortRules(rules, classic, rulesetBypass), repo.body?.permissions?.admin === true, reasons);
}

const inNodeModules = (/** @type {string} */ p) => p.split(/[\\/]/).some((part) => part.toLowerCase() === "node_modules");

/**
 * `name` from the absolute PATH entries outside the project and any
 * node_modules (npx puts node_modules/.bin first, where a dependency could ship
 * a `gh`), or null. On Windows only the .exe: no shim goes through cmd.exe.
 *
 * @param {string} name
 * @param {{ root: string, env?: NodeJS.ProcessEnv, platform?: NodeJS.Platform, windowsRoots?: string[] }} options
 */
export function trustedBin(name, { root, env = process.env, platform = process.platform, windowsRoots = readWindowsRoots() }) {
  const win = platform === "win32";
  const dirs = String((win ? (env.Path ?? env.PATH) : env.PATH) ?? "")
    .split(win ? ";" : ":")
    .filter((d) => !inNodeModules(d));
  const clean = Object.fromEntries(Object.entries(env).filter(([k]) => !/^(?:path|pathext)$/i.test(k)));
  clean.PATH = dirs.join(win ? ";" : ":");
  if (win) clean.PATHEXT = ".EXE";
  const found = resolveBin(name, { env: clean, platform, cwd: root, windowsRoots });
  if (!found) return null;
  // A link outside the project may still point into it.
  const target = realpathSync(found);
  const inside = path.relative(realpathSync(root), target);
  const within = inside !== ".." && !inside.startsWith(`..${path.sep}`) && !path.isAbsolute(inside);
  return within || inNodeModules(target) ? null : found;
}

/**
 * The doctor row for the project at `cwd`: its `origin`, read with git, then the
 * checks through gh. The URL may hold a token and is never printed.
 *
 * @param {{ cwd?: string, env?: NodeJS.ProcessEnv }} [options]
 * @returns {Promise<Row>}
 */
export async function branchProtectionRow({ cwd = process.cwd(), env = process.env } = {}) {
  try {
    const root = await repositoryRoot(cwd);
    if (!root) return unverified("", "not a git repository, so there is no origin");
    const windowsRoots = readWindowsRoots();
    const git = trustedBin("git", { root, env, windowsRoots });
    if (!git) return unverified("", "git not found on PATH outside the project");
    const spawn = (/** @type {string} */ bin, /** @type {string[]} */ args, /** @type {string} */ dir, /** @type {NodeJS.ProcessEnv} */ extra) => {
      const clean = { ...childEnv(env, process.platform, root, windowsRoots), ...extra };
      // Either one changes what gh writes: colored JSON, or requests on stderr.
      delete clean.GH_FORCE_TTY;
      delete clean.GH_DEBUG;
      return spawnSync(bin, args, { cwd: dir, env: clean, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: TIMEOUT, windowsHide: true });
    };
    const origin = spawn(git, ["remote", "get-url", "origin"], root, {});
    if (origin.status !== 0) return unverified("", "this repository has no origin remote");
    const remote = origin.stdout.trim();
    if (!parseRemote(remote)) return evaluateProtection({ remote, run: () => ({ status: 1, stdout: "", stderr: "", error: null }) });
    const gh = trustedBin("gh", { root, env, windowsRoots });
    if (!gh) return unverified("", "gh (GitHub CLI) not found on PATH outside the project");
    return evaluateProtection({
      remote,
      run: (args) => {
        const r = spawn(gh, args, os.homedir(), { GH_PROMPT_DISABLED: "1" });
        return { status: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "", error: r.error?.message ?? null };
      },
    });
  } catch {
    return unverified("", "the repository could not be inspected");
  }
}
