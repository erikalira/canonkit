import { existsSync, realpathSync, lstatSync, readdirSync, statSync, readFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { SAFE_ARG, projectOnlyHit, windowsOnlyHits, danglingHits, resolveBin, binVersion, display, runBin } from "./exec.js";
import { TOOLS_DIR, PACKAGE_ROOT, PROJECT_TOOLS, plain } from "./paths.js";
import { readOwned, readProjectBlock, readProjectAgents, replaceProjectBlock, readRegularText, toLf, esc } from "./managed-files.js";
import { sandboxGit, toolExec } from "./sandbox-files.js";
import { shortPath } from "./install-report.js";
import { claudeSkillRules, readToolSettings, addSkillRules, removeSkillRules } from "./tool-rules.js";

/**
 * Optional third-party tools a project can turn on: `canonkit tool add <name>`.
 * canonkit only integrates them — it never installs one. A missing binary gets
 * the pinned install command printed and nothing else; a present one gets its
 * own setup run (after the person confirms) and an entry in the project's tools
 * block, so agents learn the tool's rules from the same AGENTS.md as the team.
 *
 * The registry is tools/<name>.md, frontmatter plus the block's rule lines, the
 * same shape as agents/. The pin lives only in the frontmatter.
 */
const PIN = /^\d+\.\d+\.\d+$/;
// A setup step may never write a CLAUDE.md (Claude Code would stop reading the
// project's AGENTS.md) or call a model. Those are graphify's `<platform> install`
// and `extract`; `hook install` is the one install subcommand allowed.
const forbiddenStep = (args) => args.includes("extract") || (args.includes("install") && args.join(" ") !== "hook install");

const HARNESS_SLOT = "{harness}";

/**
 * The setup steps with `{harness}` replaced by the chosen keys, joined with a
 * comma. The keys come from the registry's own list (never from user text) and
 * the result goes through the same checks as a literal step.
 */
function composeSetup(template, keys) {
  return template.map((args) => {
    const step = args.map((a) => (a === HARNESS_SLOT ? keys.join(",") : a));
    if (step.some((a) => !SAFE_ARG.test(a))) throw new Error(`setup step '${step.join(" ")}' has an argument that is not a plain literal`);
    if (forbiddenStep(step)) throw new Error(`setup step '${step.join(" ")}' is not allowed`);
    return step;
  });
}

async function readTools() {
  if (!existsSync(TOOLS_DIR)) return new Map();
  const files = (await readdir(TOOLS_DIR)).filter((f) => f.endsWith(".md")).sort();
  const tools = new Map();
  for (const file of files) {
    const tool = parseTool(file, await readOwned(path.join(TOOLS_DIR, file)));
    tools.set(tool.name, tool);
  }
  return tools;
}

/**
 * Parse one registry file (newline-normalized). Lists are `key:` followed by
 * `  - item` lines; setup items are argument lists split on whitespace, every
 * argument a literal (exec.js SAFE_ARG) — nothing in them comes from a project.
 */
function parseTool(file, text) {
  const where = `tools/${file}`;
  const name = path.basename(file, ".md");
  const end = text.indexOf("\n---", 4);
  if (!text.startsWith("---\n") || end === -1) throw new Error(`${where}: no frontmatter`);

  const front = {};
  let list = null;
  for (const line of text.slice(4, end).split("\n")) {
    const item = /^\s+-\s+(.*)$/.exec(line);
    if (item && list) {
      list.push(item[1].trim());
      continue;
    }
    const m = /^([a-z]+):\s*(.*)$/.exec(line);
    if (!m) continue;
    if (m[2].trim() === "") front[m[1]] = list = [];
    else {
      front[m[1]] = m[2].trim();
      list = null;
    }
  }

  const lists = ["install", "setup", "touches", "notes", "undo", "env", "gitignore", "harness", "claudeskills"];
  for (const key of lists) {
    if (front[key] !== undefined && !Array.isArray(front[key])) throw new Error(`${where}: ${key} must be a list`);
  }
  if (front.name !== name) throw new Error(`${where}: frontmatter name is '${front.name}' — must match the filename`);
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(front.bin ?? "")) throw new Error(`${where}: bin must be a bare command name`);
  // An exact version, not a range: the printed install command is what a person
  // copies, and a range there installs whatever was published this morning.
  if (!PIN.test(front.pin ?? "")) throw new Error(`${where}: pin '${front.pin ?? "missing"}' — must be an exact x.y.z`);
  if (!front.install?.length || !front.install.some((l) => l.includes("{pin}"))) {
    throw new Error(`${where}: install must print the pinned command ({pin})`);
  }
  if (!front.setup?.length) throw new Error(`${where}: setup is empty`);

  const template = front.setup.map((step) => step.split(/\s+/));
  // `{harness}` is the one placeholder: a whole argument, once, with a harness
  // list to fill it from. Everything else stays a literal.
  let placeholders = 0;
  for (const args of template) {
    for (const a of args) {
      if (a === HARNESS_SLOT) {
        placeholders++;
        continue;
      }
      if (!SAFE_ARG.test(a)) throw new Error(`${where}: setup argument ${JSON.stringify(a)} is not a plain literal`);
    }
    if (forbiddenStep(args)) throw new Error(`${where}: setup step '${args.join(" ")}' is not allowed`);
  }
  if (placeholders > 1) throw new Error(`${where}: ${HARNESS_SLOT} may appear once in setup`);
  if (placeholders && front.harness === undefined) throw new Error(`${where}: ${HARNESS_SLOT} needs a harness list`);
  if (!placeholders && (front.harness !== undefined || front.defaultharness !== undefined)) {
    throw new Error(`${where}: a harness list needs ${HARNESS_SLOT} as a whole setup argument`);
  }

  let harness = null;
  if (placeholders) {
    const touchesBy = {};
    for (const item of front.harness) {
      const at = item.indexOf(": ");
      const key = at < 0 ? item : item.slice(0, at);
      const text = at < 0 ? "" : item.slice(at + 2).trim();
      if (!/^[a-z][a-z-]*$/.test(key) || !SAFE_ARG.test(key)) throw new Error(`${where}: harness key ${JSON.stringify(key)} is not a plain name`);
      if (!text) throw new Error(`${where}: harness ${key} lists no paths`);
      if (Object.hasOwn(touchesBy, key)) throw new Error(`${where}: harness ${key} is listed twice`);
      touchesBy[key] = text;
    }
    const allowed = Object.keys(touchesBy);
    if (!allowed.length) throw new Error(`${where}: harness list is empty`);
    const wanted = (typeof front.defaultharness === "string" ? front.defaultharness : "").split(",");
    if (wanted.some((k) => !Object.hasOwn(touchesBy, k))) {
      throw new Error(`${where}: defaultharness must be a non-empty comma-separated subset of: ${allowed.join(", ")}`);
    }
    harness = { allowed, touches: touchesBy, default: allowed.filter((k) => wanted.includes(k)) };
    // The step each choice would compose must pass the same checks as a literal one.
    for (const keys of [harness.default, ...allowed.map((k) => [k])]) composeSetup(template, keys);
  }
  const setup = harness ? composeSetup(template, harness.default) : template;

  const rules = text
    .slice(end + 4)
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  // Fixed environment for every run of the tool, literal like its arguments:
  // the way to switch off a behaviour that reaches outside the project.
  for (const kv of front.env ?? []) {
    if (!/^[A-Z_][A-Z0-9_]*=[A-Za-z0-9_.,:-]*$/.test(kv)) throw new Error(`${where}: env entry ${JSON.stringify(kv)} is not KEY=literal`);
    // Variables that decide which program or module is loaded would undo what
    // exec.js does about PATH (PYTHONPATH=. loads the project's code).
    if (/^(PATH|PATHEXT|COMSPEC|PYTHON\w*|NODE_\w*|NPM_CONFIG_\w*|LD_\w*|DYLD_\w*)=/i.test(kv)) {
      throw new Error(`${where}: env entry ${kv.split("=")[0]} changes what gets loaded — not allowed`);
    }
  }
  // Plain relative patterns under one top-level directory each: they are
  // written verbatim into the project's .gitignore and passed to git ls-files.
  for (const p of front.gitignore ?? []) {
    if (!/^!?[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.*-]+)*\/?$/.test(p) || p.split("/").some((s) => s === "..")) {
      throw new Error(`${where}: gitignore pattern ${JSON.stringify(p)} is not a plain relative path`);
    }
  }
  // Skills the setup generates for Claude Code; each becomes an exact Skill(name) allow rule.
  if ((front.claudeskills ?? []).some((skill) => !/^[a-z0-9][a-z0-9-]*$/.test(skill))) throw new Error(`${where}: claudeskills must be plain skill names`);
  if (!rules.length || rules.length > 3) throw new Error(`${where}: the block takes 1 to 3 rule lines, found ${rules.length}`);
  if (rules.some((l) => l.includes(front.pin))) throw new Error(`${where}: the pin lives only in the frontmatter`);

  return {
    name,
    bin: front.bin,
    pin: front.pin,
    requires: front.requires ?? "",
    install: front.install.map((l) => l.replaceAll("{pin}", front.pin)),
    preflight: front.preflight ?? null,
    setup,
    setupTemplate: harness ? template : null,
    harness,
    touches: front.touches ?? [],
    notes: front.notes ?? [],
    undo: front.undo ?? [],
    env: Object.fromEntries((front.env ?? []).map((kv) => kv.split(/=(.*)/s).slice(0, 2))),
    gitignore: front.gitignore ?? [],
    claudeSkills: front.claudeskills ?? [],
    rules,
  };
}

/**
 * The project the command acts on: the real path of cwd, which every spawned
 * setup step runs in. Refused in this repo, like `add` — the tools block would
 * land in the source of truth's own AGENTS.md.
 */
function toolProject() {
  const project = realpathSync.native(process.cwd());
  const same = process.platform === "win32" ? (a, b) => a.toLowerCase() === b.toLowerCase() : (a, b) => a === b;
  if (same(project, realpathSync.native(PACKAGE_ROOT))) {
    throw new Error("Refusing: this is canonkit itself, the source of truth.\n" + "Run this from the project that should use the tool.");
  }
  return project;
}

async function getTool(name) {
  const tools = await readTools();
  if (!tools.has(name)) throw new Error(`Not a canonkit tool: ${name}\nTools: ${[...tools.keys()].join(" ")}`);
  return { tools, tool: tools.get(name) };
}

/** Tools active in a project: the entries of its own block, not what is on disk. */
function activeTools(raw, tools) {
  const inner = readProjectBlock(raw, PROJECT_TOOLS);
  if (inner === null) return new Set();
  const names = [...inner.matchAll(/^- \*\*([a-z0-9_-]+)\*\*/gm)].map((m) => m[1]);
  return new Set(names.filter((n) => tools.has(n)));
}

function toolsBlockBody(tools, active) {
  const entries = [...tools.values()]
    .filter((t) => active.has(t.name))
    .map((t) => [`- **${t.name}** — ${t.rules[0]}`, ...t.rules.slice(1).map((r) => `  ${r}`)].join("\n"))
    .join("\n");
  return `# Project tools

This project uses the optional tools below. Each is a third-party program the
project installed; canonkit wrote only this block.

${entries}

Managed by canonkit: \`npx canonkit tool add|remove <name>\` changes this list.`;
}

async function writeToolsBlock(ctx, project, tools, active) {
  const target = path.join(project, "AGENTS.md");
  const raw = readProjectAgents(project);
  const { text, had } = replaceProjectBlock(raw, PROJECT_TOOLS, active.size ? toolsBlockBody(tools, active) : null);
  if (text === raw) return ctx.log(active.size || !had ? "already current: AGENTS.md" : "No tools block in AGENTS.md");
  await ctx.writeAtomic(target, text);
  ctx.log(!active.size ? "Removed tools block from AGENTS.md" : `${had ? "Updated" : "Added"} tools block in AGENTS.md`);
}

/**
 * A tool's `gitignore:` patterns, as a managed block in the project's
 * .gitignore: what the tool rebuilds stays out of git, what the registry
 * re-includes with `!` is versioned. Rules the project already has for those
 * directories, outside the block, are its decision and win: patterns are
 * last-match-wins, so a block appended after them would quietly overrule them.
 */
const gitignoreMarkers = (name) => [`# agent-team-config:gitignore:${name}:start`, `# agent-team-config:gitignore:${name}:end`];
const gitignoreRoot = (p) => p.replace(/^!?\/?/, "").split("/")[0];

function gitignorePlan(project, tool) {
  if (!tool.gitignore.length) return null;
  const target = path.join(project, ".gitignore");
  let raw = "";
  try {
    raw = readRegularText(target);
  } catch (err) {
    if (err.code !== "ENOENT") {
      const why = err.code === "ENOTREG" ? ".gitignore is not a regular file" : `.gitignore is not a regular file or cannot be read (${err.code ?? "unknown"})`;
      throw Object.assign(new Error(`${why}; canonkit did not touch it.`), { code: "ENOTREG" });
    }
  }
  const markers = gitignoreMarkers(tool.name);
  const roots = [...new Set(tool.gitignore.map(gitignoreRoot))];
  const outside = toLf(raw).replace(new RegExp(`${esc(markers[0])}[\\s\\S]*?${esc(markers[1])}`), "");
  const own = outside
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && roots.includes(gitignoreRoot(l)));
  if (own.length) return { target, roots, own };
  const body = [`# ${tool.name}: rebuilt locally; only the ! lines are versioned. Managed by canonkit tool add ${tool.name}.`, ...tool.gitignore].join("\n");
  const { text, had } = replaceProjectBlock(raw, markers, body);
  return { target, roots, raw, text, had };
}

async function writeGitignore(ctx, project, tool) {
  const plan = gitignorePlan(project, tool);
  if (!plan) return;
  if (plan.own) {
    ctx.log(`.gitignore already has its own rules for ${plan.roots.join(", ")} (${plan.own.join(", ")}); left as is.`);
    return;
  }
  if (plan.text === plan.raw) ctx.log("already current: .gitignore");
  else {
    await ctx.writeAtomic(plan.target, plan.text);
    ctx.log(`${plan.had ? "Updated" : "Added"} ${tool.name} block in .gitignore`);
  }
  // Ignoring does not untrack: files committed before stay versioned. Printed,
  // never run — git rm touches the index the person is about to commit from.
  const git = sandboxGit(project);
  if (!git) return;
  const r = git(["ls-files", "-c", "-i", "--exclude-standard", "--", ...plan.roots]);
  const tracked =
    r.status === 0
      ? r.stdout
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean)
      : [];
  if (!tracked.length) return;
  const shown = tracked.slice(0, 5).join(", ") + (tracked.length > 5 ? `, … (${tracked.length} in all)` : "");
  ctx.log(`  note:    already committed, so still tracked despite .gitignore: ${shown}`);
  ctx.log(`           to stop tracking them (files stay on disk): git rm -r --cached -q -- ${plan.roots.join(" ")} && git add -- ${plan.roots.join(" ")}`);
}

const CLAUDE_MD = ["CLAUDE.md", path.join(".claude", "CLAUDE.md"), "CLAUDE.local.md"];

/**
 * Both modes check the repository and detect existing automation. With opt-in,
 * graphify's hooks go into the repository's hooks directory. A hook already
 * there is the project's, and a core.hooksPath (husky, a shared global path) is a
 * directory canonkit does not get to write into; either way it stops and says
 * how to chain graphify by hand. A hook that already carries graphify's marker
 * block was chained already, and `graphify hook install` only rewrites its block.
 */
const GRAPHIFY_HOOKS = { "post-commit": "# graphify-hook-start", "post-checkout": "# graphify-checkout-hook-start" };

function gitHooksPreflight(project, { withGitHooks = false, lstat = lstatSync, git = sandboxGit } = {}) {
  const fail = (lines) => ({ ok: false, message: lines.join("\n") });
  // keepHooksPath: this preflight must read the repository's real core.hooksPath.
  const out = git(project, { keepHooksPath: true });
  if (!out) return fail(["graphify needs git, and git is not on PATH."]);

  const top = out(["rev-parse", "--show-toplevel"]);
  if (top.status !== 0) return fail([`Not a git repository: ${project}`, "Run git init first."]);
  const same = process.platform === "win32" ? (a, b) => a.toLowerCase() === b.toLowerCase() : (a, b) => a === b;
  const root = realpathSync.native(path.resolve(top.stdout.trim()));
  if (!same(root, project)) return fail([`Run this from the repository root: ${root}`]);

  // graphify's hooks and merge driver start Python with `-c` / `-m graphify`
  // from the worktree root, which Python searches first: a graphify package
  // committed to the repo would run on every commit, checkout and merge — a
  // branch from anyone, before review. The hooks also run the interpreter named
  // in graphify-out/.graphify_python, so that file must not come from the repo.
  const shadow = ["graphify", "graphify.py"].filter((f) => existsSync(path.join(project, f)));
  if (shadow.length) {
    return fail([
      `${shadow.join(" and ")} at the repository root would be imported by graphify's hooks instead of the installed graphify.`,
      "canonkit does not install them here.",
    ]);
  }
  const tracked = out(["ls-files", "--", "graphify-out/.graphify_python"]);
  if (tracked.status !== 0) return fail([`git ls-files failed: ${tracked.stderr.trim() || tracked.error}`]);
  if (tracked.stdout.trim()) {
    return fail(["graphify-out/.graphify_python is committed, and graphify's hooks run the interpreter it names. Remove it from git first."]);
  }

  // With --with-git-hooks graphify also writes .gitattributes (its merge driver),
  // and a symlink there would send that write wherever it points.
  if (withGitHooks) {
    let st = null;
    try {
      st = lstat(path.join(project, ".gitattributes"));
    } catch (err) {
      if (err.code !== "ENOENT") return fail([`.gitattributes could not be inspected (${err.code ?? "unknown error"}); nothing was run.`]);
    }
    if (st && (st.isSymbolicLink() || !st.isFile())) {
      return fail([".gitattributes in this project is a symlink or not a regular file, and graphify's merge driver would write through it. Nothing was run."]);
    }
  }

  const chain = [
    "To chain graphify yourself: read the existing hook, then run `graphify hook install`",
    "(it appends a marked block to an existing hook file) or call graphify from your hook",
    "manager only if you trust every branch, then re-run `npx canonkit tool add graphify --with-git-hooks`.",
  ];
  const hooksPath = out(["config", "core.hooksPath"]);
  if (withGitHooks && hooksPath.status === 0 && hooksPath.stdout.trim()) {
    return fail([`core.hooksPath is set (${plain(hooksPath.stdout.trim())}): git hooks are managed elsewhere, so canonkit installs none.`, ...chain]);
  }
  if (hooksPath.status !== 1 && hooksPath.status !== 0) return fail([`git config core.hooksPath failed: ${hooksPath.stderr.trim() || hooksPath.error}`]);

  const dir = out(["rev-parse", "--git-path", "hooks"]);
  if (dir.status !== 0) return fail([`git rev-parse --git-path hooks failed: ${dir.stderr.trim() || dir.error}`]);
  const hooksDir = path.resolve(project, dir.stdout.trim());
  const before = hookSnapshot(hooksDir);
  const merge = out(["config", "--get", "merge.graphify.driver"]);
  if (merge.status !== 0 && merge.status !== 1) return fail([`git config merge.graphify failed: ${merge.stderr.trim() || merge.error}`]);
  const automatic = [...before].filter(([, text]) => /# graphify-(?:checkout-)?hook/.test(text)).map(([name]) => name);
  // Husky 9 stores wrapper scripts in .husky/_, and user hook bodies in .husky/.
  if (hooksPath.stdout.trim() && path.basename(hooksDir) === "_") {
    for (const [name, text] of hookSnapshot(path.dirname(hooksDir))) {
      if (/# graphify-(?:checkout-)?hook/.test(text)) automatic.push(`../${name}`);
    }
  }
  if (merge.stdout.trim()) automatic.push("merge.graphify driver");

  for (const [hook, marker] of withGitHooks ? Object.entries(GRAPHIFY_HOOKS) : []) {
    const file = path.join(hooksDir, hook);
    if (existsSync(file) && !hookHasMarker(file, marker)) {
      return fail([`${path.relative(project, file)} already exists and is not graphify's; canonkit never overwrites a git hook.`, ...chain]);
    }
  }
  return { ok: true, hooksDir, before, automatic };
}

/** Whether a hook file is a regular file carrying the marker; absent or any other kind (a FIFO) is false. */
function hookHasMarker(file, marker) {
  try {
    return readRegularText(file).includes(marker);
  } catch {
    return false;
  }
}

/** A hook's text without graphify's marked block, whitespace folded. */
function outsideBlock(text, marker) {
  const block = new RegExp(`${esc(marker)}[\\s\\S]*?${esc(marker.replace(/-start$/, "-end"))}`);
  return toLf(text).replace(block, "").replace(/\s+/g, " ").trim();
}

/** Every hook file (samples aside) with its contents, to compare after setup. */
function hookSnapshot(dir) {
  const files = existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => !f.endsWith(".sample"))
        .sort()
    : [];
  return new Map(files.filter((f) => statSync(path.join(dir, f)).isFile()).map((f) => [f, readFileSync(path.join(dir, f), "utf8")]));
}

/**
 * After setup: every hook that appeared is one graphify owns, carrying its
 * marker, and no other hook that was already there changed.
 */
function graphifyHooksProblems(check) {
  const problems = [];
  for (const [f, text] of hookSnapshot(check.hooksDir)) {
    if (!check.before.has(f) && !GRAPHIFY_HOOKS[f]) problems.push(`unexpected new git hook: ${f}`);
    if (check.before.has(f) && !GRAPHIFY_HOOKS[f] && check.before.get(f) !== text) problems.push(`git hook changed: ${f}`);
    // A hook chained by hand before: graphify may rewrite its own block, and
    // nothing else in the file.
    if (check.before.has(f) && GRAPHIFY_HOOKS[f] && outsideBlock(check.before.get(f), GRAPHIFY_HOOKS[f]) !== outsideBlock(text, GRAPHIFY_HOOKS[f])) {
      problems.push(`git hook changed outside graphify's block: ${f}`);
    }
  }
  for (const [hook, marker] of Object.entries(GRAPHIFY_HOOKS)) {
    const file = path.join(check.hooksDir, hook);
    if (!hookHasMarker(file, marker)) problems.push(`${hook} does not carry graphify's hook block`);
  }
  return problems;
}

// The registry's fixed variables over the caller's environment, for every run
// of the tool, --version included: graphify rewrites the user-level skills it
// once installed on any command, and GRAPHIFY_NO_AUTO_REFRESH is its off switch.
const toolEnv = (tool) => ({ ...process.env, ...tool.env });

function loud(lines) {
  const bar = "!".repeat(72);
  console.error(["", bar, ...lines.map((l) => `!! ${l}`), bar, ""].join("\n"));
}

function warnNewClaudeMd(project, existedBefore) {
  const appeared = CLAUDE_MD.filter((f, i) => !existedBefore[i] && existsSync(path.join(project, f)));
  if (!appeared.length) return;
  loud([
    `${appeared.join(" and ")} appeared during setup. canonkit never creates one.`,
    "With a CLAUDE.md in the project, Claude Code stops reading AGENTS.md — the team's",
    "and this tool's rules included. Move what it holds into AGENTS.md and delete it.",
  ]);
}

async function confirm(yes, question = "Proceed? [y/N] ", confirmAction) {
  if (yes) return true;
  if (confirmAction) return Boolean(await confirmAction(question));
  if (!process.stdin.isTTY) {
    console.error("Not running: there is no terminal to confirm on. Read the preflight above, then re-run with --yes.");
    return false;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise((resolve) => rl.question(question, resolve));
  rl.close();
  return /^y(es)?$/i.test(answer.trim());
}

// How a harness is shown in the menu and in the preflight. Display only: what a
// choice writes comes from the registry's `harness:` list.
const HARNESS_MENU = {
  claude: { title: "Claude Code", description: ".claude/skills, .claude/commands" },
  codex: { title: "Codex", description: ".agents/skills" },
  opencode: { title: "OpenCode", description: ".opencode/skills, .opencode/commands" },
  "github-copilot": { title: "GitHub Copilot", description: ".github/skills, .github/prompts (usually committed, shared with the team)" },
};
const harnessName = (key) => HARNESS_MENU[key]?.title ?? key;

/**
 * `--harness` against the tool's registry list, before anything runs. The user's
 * text is only a lookup key: split on commas, no trimming or case folding, every
 * element an exact member; what is returned are registry keys in registry order.
 */
function harnessFlag(tools, tool, given) {
  if (!tool.harness) {
    const names = [...tools.values()]
      .filter((t) => t.harness)
      .map((t) => t.name)
      .join(", ");
    return { error: `--harness applies to ${names} only; ${tool.name} has no harness choice.` };
  }
  const list = tool.harness.allowed.join(", ");
  if (given.length > 1) return { error: "--harness may be given only once; list several values with commas." };
  const needsValue = { error: `--harness needs a value: ${list} (comma-separated).` };
  const raw = given[0];
  if (raw == null || raw === "") return needsValue;
  const picked = new Set();
  for (const part of raw.split(",")) {
    if (part === "") return needsValue;
    if (!Object.hasOwn(tool.harness.touches, part)) {
      const shown = plain(part).slice(0, 40) + (part.length > 40 ? "..." : "");
      if (part === "copilot" && tool.harness.allowed.includes("github-copilot")) {
        return { error: `Unknown harness "${shown}". Did you mean github-copilot? Use one or more of: ${list}.` };
      }
      return { error: `Unknown harness "${shown}". Use one or more of: ${list} (comma-separated).` };
    }
    picked.add(part);
  }
  return { keys: tool.harness.allowed.filter((k) => picked.has(k)) };
}

/**
 * Which harnesses to set the tool up for. A valid flag decides, even with --yes.
 * Without one, --yes, a dry run, a script or TERM=dumb get the registry default;
 * a terminal gets the same multiselect as `install`. The typed answer is never
 * evaluated: only registry keys come back. Null means cancelled, nothing runs.
 */
async function chooseHarness(tool, keys, { yes = false, dryRun = false, interactive = false, dumb = false, prompt } = {}) {
  if (keys) return { keys, source: "flag" };
  const fallback = (source) => ({ keys: [...tool.harness.default], source });
  if (yes || dryRun || !interactive) return fallback("default");
  if (dumb) return fallback("no-menu");
  const ask = prompt ?? (async (config) => (await import("prompts")).default(config));
  const answer = await ask({
    type: "multiselect",
    name: "harness",
    message: `Set up ${tool.name === "openspec" ? "OpenSpec" : tool.name} for`,
    choices: tool.harness.allowed.map((key) => ({
      title: harnessName(key),
      value: key,
      selected: tool.harness.default.includes(key),
      description: HARNESS_MENU[key]?.description ?? tool.harness.touches[key],
    })),
    min: 1,
    hint: "space toggles, enter confirms",
    instructions: false,
  });
  const picked = Array.isArray(answer?.harness) ? answer.harness : [];
  if (!picked.length || picked.some((k) => !Object.hasOwn(tool.harness.touches, k))) return null;
  return { keys: tool.harness.allowed.filter((k) => picked.includes(k)), source: "chosen" };
}

/** What a harness choice adds to `touches:` that is true whichever one it is. */
const harnessStaticTouches = () => ["adds to the harnesses configured earlier; removes none"];

/**
 * The top-level directories the chosen harnesses (and the tool's shared
 * touches) write into must be real directories, or absent: a symlink there
 * would send the tool's writes wherever it points. Every literal segment of a
 * touch path is checked, up to its first glob segment and the first absent one:
 * a directory segment (or one followed by "/") must be a real directory, a
 * literal final file must not be a symlink. A literal top-level file (a single
 * segment, e.g. `CLAUDE.md`) is walked as a final file too. AGENTS.md and
 * .gitignore are canonkit's own writes, not touches, and are handled where
 * they are written (through symlinks on purpose). Returns the first offender's
 * relative path ("/" separators), or null.
 */
function unsafeWriteRoot(tool, project, keys, { lstat = lstatSync } = {}) {
  const texts = [...tool.touches, ...(tool.harness ? keys.map((k) => tool.harness.touches[k]) : [])];
  const paths = new Set(
    texts
      .flatMap((t) => t.replace(/\s+\(.*$/, "").split(/,\s*/))
      .filter((p) => /^\.?[A-Za-z0-9_-]+\//.test(p) || (/^\.?[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(p) && p !== "." && p !== "..")),
  );
  for (const p of paths) {
    const segs = p.split("/");
    const trailing = segs[segs.length - 1] === "";
    if (trailing) segs.pop();
    const literal = [];
    for (const s of segs) {
      if (/[*?[{]/.test(s)) break;
      literal.push(s);
    }
    if (literal.includes("..")) return p;
    const cut = literal.length < segs.length || trailing; // the last literal segment is a directory
    for (let i = 0; i < literal.length; i++) {
      const rel = literal.slice(0, i + 1).join("/");
      let st;
      try {
        st = lstat(path.join(project, ...literal.slice(0, i + 1)));
      } catch (err) {
        if (err.code === "ENOENT") break;
        return { path: rel, error: err.code ?? "unknown" };
      }
      const mustBeDir = i < literal.length - 1 || cut;
      if (st.isSymbolicLink() || (mustBeDir && !st.isDirectory())) return rel;
    }
  }
  return null;
}

function unsafeWriteRootMessage(tool, bad) {
  if (typeof bad === "object") {
    return `Refusing: could not inspect ${plain(bad.path)} in this project (${plain(bad.error)}). Nothing was run.`;
  }
  return `Refusing: ${plain(bad)} in this project is a symlink or not a directory, and ${tool.name} would write through it. Nothing was run.`;
}

function printMissing(tool, project, exec) {
  const inside = projectOnlyHit(tool.bin, { cwd: project });
  const windows = windowsOnlyHits(tool.bin, { cwd: project, ...exec });
  const dangling = danglingHits(tool.bin, { cwd: project, ...exec });
  console.error(
    [
      ...(inside ? [`${tool.bin} was found only inside the project (${plain(inside)}); canonkit runs binaries from outside it only.`] : []),
      ...(windows.length
        ? [`${tool.bin} was found only on the Windows side (${plain(windows[0])}); canonkit does not run Windows binaries through WSL interop.`]
        : []),
      ...(inside || windows.length ? [] : [`${tool.bin} is not on PATH.`]),
      // Fixed wording, no snippet and no folder derived from the target: which folder to allow is the person's call.
      ...dangling
        .slice(0, 1)
        .map(
          ({ link, target }) =>
            `${tool.bin} is at ${plain(link)} but its target is not readable (${plain(target)}): the link is broken, or the folder is hidden from this process. Under the Claude Code sandbox, allow that folder in sandbox.filesystem.allowRead of your user settings (~/.claude/settings.json); see docs/tools.md (Claude Code sandbox).`,
        ),
      // Not on native Windows: ~/.nvm, ~/.local and the bubblewrap/Seatbelt sandbox do not apply there.
      ...(inside || windows.length || dangling.length || process.platform === "win32"
        ? []
        : [
            "If it is installed under ~/.nvm or ~/.local and this runs inside the Claude Code sandbox, that folder may be hidden: see docs/tools.md (Claude Code sandbox).",
          ]),
      "canonkit only integrates tools you installed; it installs nothing.",
      `Install the pinned version (${tool.requires}):`,
      ...tool.install.map((l) => `  ${l}`),
      ...(windows.length ? ["Run it inside WSL with a Linux-side npm: `which -a npm` must list a path outside /mnt/ first."] : []),
      `then re-run: npx canonkit tool add ${tool.name}`,
    ].join("\n"),
  );
}

/**
 * Everything that can stop `tool add` before anything runs: the flag, the
 * binary, the harness choice, the places the tool would write and its own
 * checks. Returns the setup to run, or null after saying why not.
 */
async function toolPreflight(ctx, name, { yes, withGitHooks, given, prompt, interactive, dumb }) {
  const { tools, tool } = await getTool(name);
  // Before anything runs, --version included: the flag is checked against the
  // registry's list, and only a registry key ever reaches an argument.
  let flagKeys = null;
  if (given) {
    const flag = harnessFlag(tools, tool, given);
    if (flag.error) {
      console.error(flag.error);
      return null;
    }
    flagKeys = flag.keys;
  }
  const project = toolProject();

  const exec = toolExec();
  const abs = resolveBin(tool.bin, { cwd: project, ...exec });
  if (!abs) {
    printMissing(tool, project, exec);
    return null;
  }

  let choice = null;
  if (tool.harness) {
    choice = await chooseHarness(tool, flagKeys, { yes, dryRun: ctx.dryRun, interactive, dumb, prompt });
    if (!choice) {
      console.error("Cancelled. Nothing was changed.");
      return null;
    }
  }
  const bad = unsafeWriteRoot(tool, project, choice?.keys ?? []);
  if (bad) {
    console.error(unsafeWriteRootMessage(tool, bad));
    return null;
  }
  // Before setup runs: a .gitignore that cannot be read is found now, not after the tool wrote.
  try {
    gitignorePlan(project, tool);
    readProjectAgents(project);
  } catch (err) {
    if (err.code !== "ENOTREG") throw err;
    console.error(`${err.message} Nothing was run.`);
    return null;
  }
  const skillRules = claudeSkillRules(tool, choice?.keys);
  if (skillRules.length && !(await settingsAcceptRules(project))) return null;
  const base = choice ? composeSetup(tool.setupTemplate, choice.keys) : tool.setup;
  const setup = withGitHooks ? [["hook", "install"], ...base] : base;

  let version = null;
  let hooks = null;
  if (!ctx.dryRun) {
    version = binVersion(abs, { project, env: toolEnv(tool), ...exec });
    if (tool.preflight === "git-hooks") {
      hooks = gitHooksPreflight(project, { withGitHooks });
      if (!hooks.ok) {
        console.error(hooks.message);
        return null;
      }
    }
  }
  return { name, tools, tool, project, exec, abs, choice, setup, version, hooks, withGitHooks, skillRules };
}

/** Before anything runs: settings that cannot be rewritten safely are found now, not after the tool wrote. */
async function settingsAcceptRules(project) {
  try {
    await readToolSettings(project);
    return true;
  } catch (err) {
    console.error(`Refusing: cannot add skill allow rules to .claude/settings.json (${err.message}). Nothing was run.`);
    return false;
  }
}

// What a Skill rule opens is not only the invoke prompt: Claude Code grants the skill's own allowed-tools.
const SKILL_RULE_EFFECT =
  "each lets Claude Code start that skill without asking, and the skill's own allowed-tools then apply (OpenSpec 1.14.0: Bash(openspec:*))";

/** What canonkit would write for a tool, from its registry entry and the harnesses chosen. */
function toolWriteTargets(tool, keys) {
  const targets = [...tool.touches, ...keys.map((k) => tool.harness.touches[k])]
    .map((item) => /^(\.\/[A-Za-z0-9_./*-]+|\.?[A-Za-z0-9_-]+\/)/.exec(item)?.[1])
    .filter((item, index, all) => item && all.indexOf(item) === index);
  if (claudeSkillRules(tool, keys).length) targets.push(".claude/settings.json");
  if (tool.gitignore.length) targets.push(".gitignore");
  targets.push("AGENTS.md");
  return targets;
}

const toolTitle = (name) => (name === "openspec" ? "OpenSpec" : name[0].toUpperCase() + name.slice(1));

/** The binary, its version against the pin, and a Windows copy shadowing it. */
function describeBinary({ tool, project, exec, abs, version }, { log, dryRun, warnings }) {
  log(`  binary:  ${plain(abs)}`);
  const shadows = windowsOnlyHits(tool.bin, { cwd: project, before: abs, ...exec });
  if (shadows.length) {
    const warning = `a Windows copy comes first in PATH (${plain(shadows[0])}); canonkit ignores it, but agents and shells running bare \`${tool.bin}\` may use it. To stop that, set appendWindowsPath=false under [interop] in /etc/wsl.conf.`;
    warnings.push(warning);
    log(`  note:    ${warning}`);
  }
  if (dryRun) log("  version: not checked (a dry run executes nothing, --version included)");
  else if (!version) {
    warnings.push(`Version could not be checked; canonkit pins ${tool.pin}.`);
    log(`  version: unknown (--version failed); canonkit pins ${tool.pin}`);
  } else if (version !== tool.pin) {
    warnings.push(`Installed version ${version}; canonkit pins ${tool.pin}. Setup will not update the tool binary.`);
    log(`  version: ${version} — canonkit pins ${tool.pin}. Nothing is updated; to match:`);
    for (const l of tool.install) log(`             ${l}`);
  } else log(`  version: ${version} (the pinned one)`);
}

/** What `--with-git-hooks` turns on, or what is already on in this repository. */
function describeGitAutomation({ hooks, withGitHooks }, { log, dryRun, warnings, compactInstall }) {
  if (dryRun) log("  checks:  repository and Git automation (not run in a dry run)");
  if (withGitHooks) {
    warnings.push("--with-git-hooks enables repository code on commit, checkout and merge; trust every branch.");
    log("  WARNING: --with-git-hooks enables hooks and a merge driver that can execute repository code");
    log("           on commit, checkout and merge before review. Trust every branch you check out.");
    log("  touches: .git/hooks/post-commit, .git/hooks/post-checkout, .git/config and .gitattributes");
    return;
  }
  log("  Git automation: no hooks or merge driver installed or removed (--yes does not enable them).");
  if (!hooks?.automatic.length) return;
  const warning = `Existing Graphify Git automation remains enabled (${hooks.automatic.join(", ")}); it can execute repository code on commit, checkout and merge. Trust every branch. To disable it, review and run graphify hook uninstall.`;
  warnings.push(warning);
  if (!compactInstall)
    loud([
      `Existing graphify Git automation remains enabled: ${hooks.automatic.join(", ")}.`,
      "It can execute repository code on commit, checkout and merge before review. Trust every branch.",
      "No migration performed. To disable it, review and run `graphify hook uninstall`, then inspect git config and .gitattributes.",
    ]);
}

/** Says what `tool add` is about to do; returns the warnings to repeat in a compact install. */
function describeTool(plan, { log, dryRun, compactInstall }) {
  const { tool, project, abs, choice, setup } = plan;
  const warnings = [];
  log(`${tool.name}: setup in ${plain(project)}`);
  describeBinary(plan, { log, dryRun, warnings });
  if (choice) {
    const how = {
      flag: "from --harness",
      default: "default; choose with --harness",
      chosen: "chosen above",
      "no-menu": "default; this terminal cannot show a menu; choose with --harness",
    }[choice.source];
    log(`  harness: ${choice.keys.map(harnessName).join(", ")} (${how})`);
  }
  if (tool.preflight === "git-hooks") describeGitAutomation(plan, { log, dryRun, warnings, compactInstall });
  setup.forEach((args, i) => log(`  ${i ? "        " : "runs:   "} ${display(abs, args)}`));
  const touches = choice ? [...tool.touches, ...choice.keys.map((k) => tool.harness.touches[k]), ...harnessStaticTouches(tool)] : tool.touches;
  touches.forEach((t, i) => log(`  ${i ? "        " : "touches:"} ${t}`));
  if (tool.gitignore.length) log(`  then:    .gitignore — canonkit's ${tool.name} block (${tool.gitignore.join(" ")}), unless it already has rules for them`);
  if (plan.skillRules.length) log(`  then:    .claude/settings.json — allow rules ${plan.skillRules.join(", ")}; ${SKILL_RULE_EFFECT}`);
  log("  then:    AGENTS.md — canonkit's tools block, written last and only if setup succeeds");
  for (const [k, v] of Object.entries(tool.env)) log(`  env:     ${k}=${v}`);
  for (const n of tool.notes) log(`  note:    ${n}`);
  return warnings;
}

// Inside `install`'s compact report the long preflight is silent: this is what
// is shown instead, before the confirmation.
function describeCompact(ctx, { name, tool, project, abs, choice, setup, version, skillRules }, warnings) {
  const title = toolTitle(name);
  const commandLines = setup.map((args) => display(abs, args));
  const allows = skillRules.length ? `${skillRules.join(", ")}; ${SKILL_RULE_EFFECT}` : "";
  if (ctx.dryRun) {
    ctx.log(`TOOL_SETUP_WOULD: ${title} in ${shortPath(project)}: ${commandLines.join("; ")}${allows ? `; would add allow rules ${allows}` : ""}`);
    return;
  }
  console.log(`\n${title} setup`);
  console.log(`  Project: ${shortPath(project)}`);
  console.log(`  Command: ${commandLines.join("; ")}`);
  console.log(`  Writes:  ${toolWriteTargets(tool, choice?.keys ?? []).join(", ")}`);
  if (allows) console.log(`  Allows:  ${allows}`);
  if (version !== tool.pin) console.log(`  Version: ${version ?? "unknown"} (pinned ${tool.pin})`);
  for (const warning of warnings) console.log(`  Warning: ${warning}`);
}

function previewToolWrites({ name, tools, tool, project, skillRules }, log) {
  if (skillRules.length) log(`would add to .claude/settings.json permissions.allow, where missing: ${skillRules.join(", ")}`);
  const active = activeTools(readProjectAgents(project), tools);
  const ignore = gitignorePlan(project, tool);
  if (ignore?.own) log(".gitignore already has its own rules for them; would leave it as is");
  else if (ignore)
    log(ignore.text === ignore.raw ? ".gitignore block already current" : `would ${ignore.had ? "update" : "add"} the ${tool.name} block in .gitignore`);
  log(active.has(name) ? "tools block in AGENTS.md already lists it" : "would add it to the tools block in AGENTS.md");
}

/** Runs the setup steps, stopping at the first failure. */
function runToolSetup(ctx, { name, tool, project, exec, abs, setup }, { log, compactInstall, claudeBefore }) {
  let output = "";
  for (const [i, args] of setup.entries()) {
    log(`> ${display(abs, args)}`);
    const r = runBin(abs, args, { cwd: project, env: toolEnv(tool), ...exec, capture: compactInstall });
    if (r.error || r.status !== 0) {
      if (compactInstall && r.stdout) console.log(r.stdout.trimEnd());
      if (compactInstall && r.stderr) console.error(r.stderr.trimEnd());
      console.error(`${tool.name} ${args.join(" ")} failed (${r.error ?? `exit ${r.status}`}). Stopped; canonkit did not change AGENTS.md.`);
      if (i > 0) {
        console.error(
          `Already done: ${setup
            .slice(0, i)
            .map((a) => `${tool.bin} ${a.join(" ")}`)
            .join(", ")}.`,
        );
        if (tool.undo.length) console.error(`To undo it: ${tool.undo.join("; ")}`);
      }
      warnNewClaudeMd(project, claudeBefore);
      return { failed: true };
    }
    if (compactInstall) {
      const childOutput = [r.stdout, r.stderr].filter(Boolean).join("\n");
      output += `${output ? "\n" : ""}${childOutput}`;
      const warningsFromTool = childOutput.split(/\r?\n/).filter((line) => /\b(?:warning|warn|error|failed|refusing)\b/i.test(line));
      for (const warning of warningsFromTool) {
        const noSymbols = /warning:\s*(\d+) code file\(s\) yielded no symbols/i.exec(warning);
        ctx.log(`WARN tool ${name}: ${noSymbols ? `${noSymbols[1]} code files yielded no symbols (see --verbose for details)` : plain(warning.trim())}`);
      }
    }
  }
  return { failed: false, output };
}

/** After a setup that succeeded: what it left behind, then canonkit's own writes. */
async function recordTool(ctx, { name, tools, tool, project, hooks, withGitHooks, skillRules }, claudeBefore) {
  if (hooks && withGitHooks) {
    const problems = graphifyHooksProblems(hooks);
    if (problems.length) loud(["graphify's hooks are not what canonkit expected — check before committing:", ...problems]);
  }
  warnNewClaudeMd(project, claudeBefore);
  await writeGitignore(ctx, project, tool);

  // Read again: the setup above may have rewritten AGENTS.md.
  try {
    const active = activeTools(readProjectAgents(project), tools);
    active.add(name);
    await writeToolsBlock(ctx, project, tools, active);
  } catch (err) {
    if (err.code !== "ENOTREG") throw err;
    console.error(`${err.message} The setup above already ran.`);
    return false;
  }
  try {
    await addSkillRules(ctx, project, name, skillRules);
  } catch (err) {
    console.error(`Skill allow rules were not written (${err.message}). The setup above already ran; fix this and run tool add ${name} again.`);
    return false;
  }
  return true;
}

/** One result line, and the tool's own guidance, from the output a compact install captured. */
function summarizeToolSetup(ctx, { name, choice }, output) {
  const graph = /\[graphify watch\] Rebuilt: ([^\r\n]+)/.exec(output);
  const openspecCounts = /(\d+ skills and \d+ commands in [^\r\n]+)/.exec(output);
  const result =
    name === "graphify" && graph
      ? `updated code graph: ${graph[1]}`
      : name === "openspec" && /OpenSpec Setup Complete/.test(output)
        ? `configured ${choice?.keys.map(harnessName).join(", ") ?? "the selected harnesses"}${openspecCounts ? `; ${openspecCounts[1]}` : ""}`
        : "setup completed";
  ctx.log(`TOOL_SETUP_RESULT: ${toolTitle(name)} ${result}`);
  if (name !== "openspec") return;
  if (/Skipped GitHub Copilot cloud files \(opt-in\)/.test(output)) {
    ctx.log("OpenSpec guidance: GitHub Copilot cloud files are opt-in; enable with `openspec init --copilot-cloud`.");
  }
  if (/Restart your IDE to refresh commands\./.test(output)) {
    ctx.log("OpenSpec guidance: restart your IDE to refresh commands.");
  }
}

/**
 * In this order, because each step is a reason not to take the next: preflight
 * (binary, version, the tool's own checks) → confirmation → the tool's setup →
 * canonkit's block. The block goes last because a setup step may rewrite
 * AGENTS.md (openspec init can), and it is not written at all when setup fails —
 * an entry for a tool whose setup did not finish teaches agents a workflow the
 * project does not have.
 */
async function toolAdd(
  ctx,
  name,
  {
    yes = false,
    withGitHooks = false,
    harness: given,
    prompt,
    confirmAction,
    interactive = !!(process.stdin.isTTY && process.stdout.isTTY),
    dumb = process.env.TERM === "dumb",
    compactInstall = false,
  } = {},
) {
  const plan = await toolPreflight(ctx, name, { yes, withGitHooks, given, prompt, interactive, dumb });
  if (!plan) return 1;

  const log = compactInstall ? () => {} : ctx.log;
  const warnings = describeTool(plan, { log, dryRun: ctx.dryRun, compactInstall });
  if (compactInstall) describeCompact(ctx, plan, warnings);
  if (ctx.dryRun) {
    previewToolWrites(plan, log);
    return 0;
  }

  if (!(await confirm(yes, `Run ${toolTitle(name)} setup in ${shortPath(plan.project)}? [y/N] `, confirmAction))) return 1;

  const claudeBefore = CLAUDE_MD.map((f) => existsSync(path.join(plan.project, f)));
  const run = runToolSetup(ctx, plan, { log, compactInstall, claudeBefore });
  if (run.failed) return 1;
  if (!(await recordTool(ctx, plan, claudeBefore))) return 1;
  if (compactInstall) summarizeToolSetup(ctx, plan, run.output);
  return 0;
}

/**
 * Take the tool out of the block (the last one takes the block with it). Undoing
 * the setup is printed, never run, and nothing the tool wrote is touched:
 * openspec/ holds the project's specs and graphify-out/ may be versioned.
 */
async function toolRemove(ctx, name) {
  const { tools, tool } = await getTool(name);
  const project = toolProject();
  let active;
  try {
    active = activeTools(readProjectAgents(project), tools);
    if (!active.has(name)) {
      // The block may be gone by hand, or a removal below failed last time: recorded rules still go.
      if (!(await removeSkillRules(ctx, project, name))) ctx.log(`Not active in this project: ${name}`);
      return 0;
    }
    active.delete(name);
    await writeToolsBlock(ctx, project, tools, active);
  } catch (err) {
    if (err.code !== "ENOTREG") throw err;
    console.error(`${err.message} Nothing was changed.`);
    return 1;
  }
  try {
    await removeSkillRules(ctx, project, name);
  } catch (err) {
    console.error(`Skill allow rules were not removed (${err.message}). Fix this and run tool remove ${name} again.`);
    return 1;
  }

  // The harnesses chosen are not recorded, so every one's files are listed.
  ctx.log(
    tool.harness
      ? `Files ${tool.name} may have written (depending on the harnesses chosen) are left as they are:`
      : `Files ${tool.name} wrote are left as they are:`,
  );
  for (const t of [...tool.touches, ...(tool.harness ? tool.harness.allowed.map((k) => tool.harness.touches[k]) : [])]) ctx.log(`  ${t}`);
  // The block stays: graphify-out/ is still on disk, and dropping the rules
  // would turn it into a pile of untracked files.
  if (tool.gitignore.length) ctx.log(`  .gitignore (canonkit's ${tool.name} block — delete it by hand to version that output)`);
  if (tool.undo.length) {
    ctx.log("To undo its setup, yourself:");
    for (const u of tool.undo) ctx.log(`  ${u}`);
  }
  return 0;
}

export {
  readTools,
  parseTool,
  activeTools,
  gitHooksPreflight,
  toolEnv,
  chooseHarness,
  unsafeWriteRoot,
  unsafeWriteRootMessage,
  printMissing,
  toolAdd,
  toolRemove,
};
