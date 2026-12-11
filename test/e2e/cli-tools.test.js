/**
 * Contract tests for the installer: tool registry, tool add/remove and model choices.
 *
 * These run the real CLI against a real filesystem in a throwaway HOME. No
 * mocks: the failure this installer can actually cause is writing the wrong
 * bytes to a file you already had, and a mocked fs proves nothing about that.
 * Shared fixtures: test/helpers/cli-fixtures.js.
 */
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { rm, mkdir, writeFile, readdir, chmod, symlink, lstat } from "node:fs/promises";
import { existsSync, realpathSync, readFileSync } from "node:fs";
import path from "node:path";
import { REPO, CLI, isolatedEnv, runCli, writeCommand } from "../helpers/cli-harness.js";
import { fileURLToPath } from "node:url";
import { CORE, scratch, run, read } from "../helpers/cli-fixtures.js";
import { readAgents, readTools, parseTool, chooseHarness, toolAdd, sandboxGit } from "../../bin/cli.js";
import { resolveBin } from "../../bin/exec.js";
import { modelDiagnosis } from "../../bin/models-command.js";
import { projectStateDir } from "../../bin/security.js";

/* ------------------------------------------------------------------- tools */

describe("tool registry", () => {
  test("every tool parses, pins an exact version and prints it in the install command", async () => {
    const tools = await readTools();
    assert.deepEqual([...tools.keys()], ["graphify", "openspec"]);
    for (const t of tools.values()) {
      assert.match(t.pin, /^\d+\.\d+\.\d+$/);
      assert.ok(
        t.install.some((l) => l.includes(t.pin)),
        `${t.name}: install does not carry the pin`,
      );
      assert.ok(t.rules.length >= 1 && t.rules.length <= 3);
      // Never an unpinned or ephemeral runner.
      for (const l of t.install) assert.doesNotMatch(l, /@latest|\buvx\b|\bpipx run\b|\buv\b/);
    }
    const g = tools.get("graphify");
    // graphifyy, two y's: `graphify` on PyPI is a different package.
    assert.ok(g.install.some((l) => l.includes(`graphifyy==${g.pin}`)));
    assert.doesNotMatch(g.install.join("\n"), /\bgraphify==/);
    assert.deepEqual(g.setup, [["update", "."]]);
    assert.deepEqual(tools.get("openspec").setup, [["init", "--tools", "claude,codex"]]);
    // Only the report is versioned; .graphify_python above all never is.
    assert.deepEqual(g.gitignore, ["graphify-out/*", "!graphify-out/GRAPH_REPORT.md"]);
    assert.deepEqual(tools.get("openspec").gitignore, []);
  });

  test("refuses a gitignore pattern that is not a plain relative path", () => {
    const file = (p) => `---\nname: t\nbin: t\npin: 1.2.3\ninstall:\n  - get t@{pin}\nsetup:\n  - init\ngitignore:\n  - ${p}\n---\none rule\n`;
    assert.deepEqual(parseTool("t.md", file("out/*")).gitignore, ["out/*"]);
    assert.deepEqual(parseTool("t.md", file("!out/keep.md")).gitignore, ["!out/keep.md"]);
    for (const p of ["../x", "out/../x", "/abs", "out x", "*", "out/$(id)", "C:\\out"]) {
      assert.throws(() => parseTool("t.md", file(p)), /plain relative path/, p);
    }
  });

  test("refuses a range pin, a forbidden step, a non-literal argument and a long block", () => {
    const file = ({ pin = "1.2.3", setup = "  - init", body = "one rule" } = {}) =>
      `---\nname: t\nbin: t\npin: ${pin}\ninstall:\n  - get t@{pin}\nsetup:\n${setup}\n---\n${body}\n`;
    assert.ok(parseTool("t.md", file()));
    assert.throws(() => parseTool("t.md", file({ pin: "^1.2.3" })), /exact/);
    assert.throws(() => parseTool("t.md", file({ setup: "  - claude install" })), /not allowed/);
    assert.throws(() => parseTool("t.md", file({ setup: "  - codex install" })), /not allowed/);
    assert.throws(() => parseTool("t.md", file({ setup: "  - extract ." })), /not allowed/);
    assert.throws(() => parseTool("t.md", file({ setup: "  - init $(whoami)" })), /plain literal/);
    assert.throws(() => parseTool("t.md", file({ body: "a\nb\nc\nd" })), /1 to 3/);
    assert.throws(() => parseTool("t.md", file({ body: "uses 1.2.3" })), /pin lives only/);
    // Fixed env is literal, and never a variable that changes what gets loaded.
    const withEnv = (kv) => file().replace("setup:", `env:\n  - ${kv}\nsetup:`);
    assert.deepEqual(parseTool("t.md", withEnv("NO_TRACK=1")).env, { NO_TRACK: "1" });
    assert.throws(() => parseTool("t.md", withEnv("X=$(id)")), /KEY=literal/);
    for (const kv of ["PATH=/x", "PYTHONPATH=.", "NODE_OPTIONS=--require", "LD_PRELOAD=x", "DYLD_INSERT_LIBRARIES=x", "ComSpec=x"]) {
      assert.throws(() => parseTool("t.md", withEnv(kv.toUpperCase() === kv ? kv : kv)), /KEY=literal|changes what gets loaded/, kv);
    }
  });

  test("openspec's harness list is exactly the four, defaulting to claude and codex", async () => {
    const o = (await readTools()).get("openspec");
    assert.deepEqual(o.harness.allowed, ["claude", "codex", "opencode", "github-copilot"]);
    assert.deepEqual(o.harness.default, ["claude", "codex"]);
    assert.deepEqual(Object.keys(o.harness.touches), o.harness.allowed);
    assert.deepEqual(o.setup, [["init", "--tools", "claude,codex"]], "the default composes the step the tool always ran");
    assert.equal(parseTool("g.md", `---\nname: g\nbin: g\npin: 1.2.3\ninstall:\n  - get g@{pin}\nsetup:\n  - update .\n---\nr\n`).harness, null);
  });

  test("{harness} is accepted only as one whole argument, once, with a list and a subset default", () => {
    const file = ({ setup = "  - init --tools {harness}", list = "  - a: x/\n  - b-c: y/", def = "defaultharness: a" } = {}) =>
      `---\nname: t\nbin: t\npin: 1.2.3\ninstall:\n  - get t@{pin}\nsetup:\n${setup}\nharness:\n${list}\n${def}\n---\nr\n`;
    const t = parseTool("t.md", file());
    assert.deepEqual(t.harness, { allowed: ["a", "b-c"], touches: { a: "x/", "b-c": "y/" }, default: ["a"] });
    assert.deepEqual(t.setup, [["init", "--tools", "a"]]);
    const noList = `---\nname: t\nbin: t\npin: 1.2.3\ninstall:\n  - get t@{pin}\nsetup:\n  - init --tools {harness}\n---\nr\n`;
    assert.throws(() => parseTool("t.md", noList), /needs a harness list/);
    assert.throws(() => parseTool("t.md", file({ setup: "  - init --tools x{harness}" })), /plain literal/);
    assert.throws(() => parseTool("t.md", file({ setup: "  - init --tools {harness}\n  - more {harness}" })), /once/);
    assert.throws(() => parseTool("t.md", file({ setup: "  - init --tools {harness} {harness}" })), /once/);
    assert.throws(() => parseTool("t.md", file({ setup: "  - init" })), /needs \{harness\}/);
    for (const key of ["a b", "a$b", "A", "-a", "a_b"]) {
      assert.throws(() => parseTool("t.md", file({ list: `  - ${key}: x/` })), /not a plain name/, key);
    }
    assert.throws(() => parseTool("t.md", file({ list: "  - a: x/\n  - a: y/" })), /twice/);
    assert.throws(() => parseTool("t.md", file({ list: "  - a:" })), /plain name|no paths/);
    for (const def of ["defaultharness: z", "defaultharness: a,z", "defaultharness: a,", "defaultharness:", ""]) {
      assert.throws(() => parseTool("t.md", file({ def })), /subset/, def);
    }
    assert.throws(() => parseTool("t.md", file({ setup: "  - install {harness}" })), /not allowed/);
  });

  test("the published package ships the registry", async () => {
    const pkg = JSON.parse(await read(path.join(REPO, "package.json")));
    assert.ok(pkg.files.includes("tools"));
  });
});

const WSL_NPM_LINE = /Run it inside WSL with a Linux-side npm: `which -a npm` must list a path outside \/mnt\/ first\./;

describe("tool add/remove", () => {
  const WIN = process.platform === "win32";
  const SEP = WIN ? ";" : ":";
  const PINS = {};
  const re = (s) => s.replace(/\./g, "\\.");
  before(async () => {
    for (const [n, t] of await readTools()) PINS[n] = t.pin;
  });

  // git stays on PATH for graphify's preflight; nothing else from the real PATH
  // does, so a real graphify/openspec installed on this machine is never reached.
  const gitDir = (() => {
    const r = spawnSync(WIN ? "where" : "which", ["git"], { encoding: "utf8" });
    return r.status === 0 ? path.dirname(r.stdout.split(/\r?\n/)[0].trim()) : null;
  })();

  const STUB = `const fs = require("fs"), path = require("path");
const bin = process.argv[2];
const argv = process.argv.slice(3);
fs.appendFileSync(process.env.STUB_LOG, JSON.stringify([bin, ...argv]) + "\\n");
fs.appendFileSync(process.env.STUB_LOG + ".env", JSON.stringify([bin, process.env.GRAPHIFY_NO_AUTO_REFRESH ?? null]) + "\\n");
fs.appendFileSync(process.env.STUB_LOG + ".cwd", JSON.stringify([bin, argv[0] ?? null, process.cwd()]) + "\\n");
fs.appendFileSync(process.env.STUB_LOG + ".telemetry", JSON.stringify([bin, argv[0] ?? null, process.env.OPENSPEC_TELEMETRY ?? null, process.env.DO_NOT_TRACK ?? null]) + "\\n");
if (argv[0] === "--version") { console.log(bin + " " + (process.env.STUB_VERSION || "0.0.1")); process.exit(0); }
if (process.env.STUB_FAIL === argv.join(" ")) process.exit(3);
if (process.env.STUB_CLAUDE) fs.writeFileSync("CLAUDE.md", "# made by the tool\\n");
if (process.env.STUB_CLAUDE_LOCAL) fs.writeFileSync("CLAUDE.local.md", "# made by the tool\\n");
if (process.env.STUB_REWRITE && fs.existsSync("AGENTS.md")) fs.appendFileSync("AGENTS.md", "tool line\\n");
if (bin === "graphify" && argv.join(" ") === "hook install") {
  const hooks = path.join(".git", "hooks");
  fs.mkdirSync(hooks, { recursive: true });
  if (process.env.STUB_TOUCH_HOOK) fs.appendFileSync(path.join(hooks, "pre-push"), "touched\\n");
  // Like graphify: an existing hook gets its marked block replaced, nothing else
  // (STUB_WIPE_HOOK breaks that rule, to prove canonkit notices).
  for (const [hook, tag] of [["post-commit", "hook"], ["post-checkout", "checkout-hook"]]) {
    const file = path.join(hooks, hook);
    const block = "# graphify-" + tag + "-start\\nnew\\n# graphify-" + tag + "-end\\n";
    const old = fs.existsSync(file) && !process.env.STUB_WIPE_HOOK ? fs.readFileSync(file, "utf8") : "#!/bin/sh\\n";
    const re = new RegExp("# graphify-" + tag + "-start[\\\\s\\\\S]*?# graphify-" + tag + "-end\\n?");
    fs.writeFileSync(file, re.test(old) ? old.replace(re, block) : old + block);
  }
  if (process.env.STUB_EXTRA_HOOK) fs.writeFileSync(path.join(hooks, "pre-push"), "#!/bin/sh\\n");
}
if (bin === "openspec" && argv[0] === "init") fs.mkdirSync("openspec", { recursive: true });
`;

  /** A shim on PATH named like the tool: a .cmd on Windows (what npm installs), sh elsewhere. */
  const shim = (dir, name, js) => writeCommand(dir, name, js, { passName: true });

  async function setup(name, { git = false } = {}) {
    const { root, home, project } = await scratch(`tool-${name}`);
    const bin = path.join(root, "bin");
    await mkdir(bin);
    await writeFile(path.join(bin, "stub.cjs"), STUB);
    for (const t of ["graphify", "openspec"]) await shim(bin, t, path.join(bin, "stub.cjs"));
    const log = path.join(root, "argv.log");
    const gitconfig = path.join(root, "gitconfig");
    await writeFile(gitconfig, "");
    const env = (extra = {}, PATH = [bin, gitDir].filter(Boolean).join(SEP)) => {
      const base = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== "PATH"));
      // The git config of the machine running the tests (a global core.hooksPath,
      // say) must not decide what these tests see.
      // HOME too: `tool add openspec` records its allow rules under it, never under the developer's.
      const pinned = { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: path.join(home, ".config") };
      return { ...base, ...pinned, PATH, STUB_LOG: log, GIT_CONFIG_GLOBAL: gitconfig, GIT_CONFIG_NOSYSTEM: "1", ...extra };
    };
    if (git) spawnSync("git", ["init", "-q", project], { env: env() });
    const tool = (args, extra, PATH) => {
      return runCli(["tool", ...args], { home, cwd: project, env: env(extra, PATH) });
    };
    const calls = async () =>
      existsSync(log)
        ? (await read(log))
            .trim()
            .split("\n")
            .filter(Boolean)
            .map((l) => JSON.parse(l))
        : [];
    return { root, home, project, bin, tool, calls, env };
  }

  test("runs the registry's setup with exactly its arguments and writes no CLAUDE.md", async () => {
    const { project, tool, calls } = await setup("openspec-args");
    const r = tool(["add", "openspec", "--yes"], { STUB_VERSION: PINS.openspec });
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(await calls(), [
      ["openspec", "--version"],
      ["openspec", "init", "--tools", "claude,codex"],
    ]);
    assert.equal(existsSync(path.join(project, "CLAUDE.md")), false);
    assert.equal(existsSync(path.join(project, ".claude", "CLAUDE.md")), false);
    const agentsMd = await read(path.join(project, "AGENTS.md"));
    assert.match(agentsMd, /agent-team-config:complements:start/);
    assert.match(agentsMd, /\*\*openspec\*\* — /);
    // The lifecycle entry point must survive the actual project-tool install.
    const rules = (await readTools()).get("openspec").rules;
    for (const rule of rules) assert.ok(agentsMd.includes(rule));
    assert.match(agentsMd, /orchestrate skill's OpenSpec change lifecycle/);
    assert.deepEqual((await readdir(project)).sort(), [".claude", "AGENTS.md", "openspec"], "integration must not create a parallel plan or spec");
    assert.deepEqual(await readdir(path.join(project, ".claude")), ["settings.json"]);
    // The confirmation names what will run, from where, and what it touches.
    assert.match(r.out, /binary: +\S*openspec/);
    assert.match(r.out, /runs: +.*openspec\S* init --tools claude,codex/);
    assert.match(r.out, /touches:/);
  });

  describe("openspec skill allow rules", () => {
    const RULES = ["propose", "apply-change", "archive-change", "explore", "sync-specs"].map((skill) => `Skill(openspec-${skill})`);
    const ENV = { STUB_VERSION: PINS.openspec };
    const add = (tool, ...args) => tool(["add", "openspec", "--yes", ...args], ENV);
    const settingsOf = (project) => path.join(project, ".claude", "settings.json");
    const receipt = async (home, project) => JSON.parse(await read(path.join(projectStateDir(home, realpathSync.native(project)), "install-manifest.json")));
    const seed = async (project, text) => {
      await mkdir(path.join(project, ".claude"), { recursive: true });
      await writeFile(settingsOf(project), text);
    };

    test("a new settings file gets exactly the five rules, and tool remove deletes what it created", async () => {
      const { home, project, tool } = await setup("skill-new");
      const added = add(tool);
      assert.equal(added.status, 0, added.out);
      assert.match(added.out, /then: +\.claude\/settings\.json — allow rules Skill\(openspec-propose\).*allowed-tools/);
      assert.deepEqual(JSON.parse(await read(settingsOf(project))), { permissions: { allow: RULES } });
      assert.deepEqual((await receipt(home, project)).toolRules.openspec.rules, RULES);

      const again = add(tool);
      assert.equal(again.status, 0, again.out);
      assert.match(again.out, /already current: \.claude\/settings\.json skill allow rules/);
      assert.deepEqual(JSON.parse(await read(settingsOf(project))), { permissions: { allow: RULES } });

      const removed = tool(["remove", "openspec"]);
      assert.equal(removed.status, 0, removed.out);
      assert.equal(existsSync(settingsOf(project)), false);
      assert.deepEqual((await receipt(home, project)).toolRules, {});
    });

    test("a rule the person already had is never removed, and unknown keys and formatting survive", async () => {
      const { home, project, tool } = await setup("skill-preexisting");
      const original =
        `${JSON.stringify({ futureKey: { x: [1] }, permissions: { allow: ["Bash(make)", RULES[0]], deny: ["Read(.env)"] } }, null, "\t")}\r\n`.replace(
          /\r?\n/g,
          "\r\n",
        );
      await seed(project, original);
      assert.equal(add(tool).status, 0);
      const installed = await read(settingsOf(project));
      assert.deepEqual(JSON.parse(installed).permissions.allow, ["Bash(make)", ...RULES]);
      assert.match(installed, /\r\n\t"futureKey"/);
      assert.deepEqual((await receipt(home, project)).toolRules.openspec.rules, RULES.slice(1));
      assert.equal(tool(["remove", "openspec"]).status, 0);
      assert.equal(await read(settingsOf(project)), original);
    });

    test("a dry run lists the rules and writes nothing; a harness without Claude adds none", async () => {
      const dry = await setup("skill-dry");
      const preview = dry.tool(["add", "openspec", "--dry-run"], ENV);
      assert.equal(preview.status, 0, preview.out);
      for (const rule of RULES) assert.ok(preview.out.includes(rule), rule);
      assert.match(preview.out, /would add to \.claude\/settings\.json permissions\.allow/);
      assert.equal(existsSync(path.join(dry.project, ".claude")), false);

      const codex = await setup("skill-codex");
      const r = add(codex.tool, "--harness=codex");
      assert.equal(r.status, 0, r.out);
      assert.doesNotMatch(r.out, /Skill\(/);
      assert.equal(existsSync(settingsOf(codex.project)), false);
    });

    test("unparseable settings, a wrong shape or a symlink stop the command before the tool runs", async (t) => {
      for (const [name, text] of [
        ["skill-jsonc", "{ // note\n}\n"],
        ["skill-shape", '{ "permissions": { "allow": "Bash" } }\n'],
      ]) {
        const { project, tool, calls } = await setup(name);
        await seed(project, text);
        const r = add(tool);
        assert.equal(r.status, 1, r.out);
        assert.match(r.out, /cannot add skill allow rules to \.claude\/settings\.json .*Nothing was run/);
        assert.deepEqual(await calls(), []);
        assert.equal(await read(settingsOf(project)), text);
      }
      const { root, project, tool, calls } = await setup("skill-link");
      const elsewhere = path.join(root, "elsewhere.json");
      await writeFile(elsewhere, "{}\n");
      await mkdir(path.join(project, ".claude"));
      try {
        await symlink(elsewhere, settingsOf(project), "file");
      } catch (error) {
        t.diagnostic(`symlinks unavailable here (${error.code}); skipped`);
        return;
      }
      const r = add(tool);
      assert.equal(r.status, 1, r.out);
      assert.match(r.out, /symbolic link.*Nothing was run/);
      assert.deepEqual(await calls(), []);
      assert.equal(await read(elsewhere), "{}\n");
    });

    test("doctor does not count the added rules as saved approvals, and uninstall --project removes only them", async () => {
      const { home, project, tool, env } = await setup("skill-doctor", { git: true });
      assert.equal(add(tool).status, 0);
      const doctor = () => runCli(["doctor", "--verbose"], { home, cwd: project, env: env() }).out;
      assert.match(doctor(), /security claude file-reads/);
      assert.doesNotMatch(doctor(), /security claude saved-approvals: partial: project/);

      const settings = JSON.parse(await read(settingsOf(project)));
      settings.permissions.allow.push("Bash(make)", RULES[1]);
      await writeFile(settingsOf(project), JSON.stringify(settings));
      // The person's own rule and the duplicate count; the five canonkit added do not.
      assert.match(doctor(), /security claude saved-approvals: partial: project: 2 explicit allow rules/);

      const uninstall = (...args) => runCli(["uninstall", "--project", ...args], { home, cwd: project, env: env() });
      const dry = uninstall("--dry-run");
      assert.equal(dry.status, 0, dry.out);
      assert.match(dry.out, /would remove from \.claude\/settings\.json permissions\.allow/);
      assert.deepEqual(JSON.parse(await read(settingsOf(project))), settings);
      const removed = uninstall();
      assert.equal(removed.status, 0, removed.out);
      // The duplicated rule is no longer provably canonkit's: both copies stay.
      assert.deepEqual(JSON.parse(await read(settingsOf(project))).permissions.allow, [RULES[1], "Bash(make)", RULES[1]]);
    });
  });

  const PATHS = {
    claude: ".claude/skills/openspec-*, .claude/commands/opsx/",
    codex: ".agents/skills/openspec-*, .agents/skills/.openspec-target",
    opencode: ".opencode/skills/openspec-*, .opencode/commands/opsx-*.md",
    "github-copilot": ".github/skills/openspec-*, .github/prompts/opsx-*.prompt.md",
  };
  const SHARED = "openspec/ (config.yaml, specs/, changes/archive/)";
  const USER_CONFIG =
    /openspec's own user config \(\$XDG_CONFIG_HOME\/openspec\/config\.json; %APPDATA% on Windows\): not written by a first init; a re-run in an already initialized project writes it/;
  const ADDITIVE = "adds to the harnesses configured earlier; removes none";

  describe("--harness", () => {
    test("--harness=opencode records that choice and lists only its files", async () => {
      const { tool, calls } = await setup("h-eq");
      const r = tool(["add", "openspec", "--harness=opencode", "--yes"], { STUB_VERSION: PINS.openspec });
      assert.equal(r.status, 0, r.out);
      assert.deepEqual(await calls(), [
        ["openspec", "--version"],
        ["openspec", "init", "--tools", "opencode"],
      ]);
      assert.match(r.out, /harness: OpenCode \(from --harness\)/);
      assert.match(r.out, /runs: +.*openspec\S* init --tools opencode\n/);
      assert.ok(r.out.includes(SHARED));
      assert.ok(r.out.includes(PATHS.opencode));
      for (const other of ["claude", "codex", "github-copilot"]) assert.ok(!r.out.includes(PATHS[other].split(",")[0]), other);
      assert.match(r.out, USER_CONFIG);
      assert.ok(r.out.includes(ADDITIVE));
    });

    for (const [key, name] of [
      ["claude", "Claude Code"],
      ["codex", "Codex"],
      ["opencode", "OpenCode"],
      ["github-copilot", "GitHub Copilot"],
    ]) {
      test(`--harness ${key} (space form) touches ${key} only`, async () => {
        const { tool, calls } = await setup(`h-${key}`);
        const r = tool(["add", "openspec", "--harness", key, "--yes"]);
        assert.equal(r.status, 0, r.out);
        assert.deepEqual((await calls()).at(-1), ["openspec", "init", "--tools", key]);
        assert.match(r.out, new RegExp(`harness: ${name} \\(from --harness\\)`));
        assert.ok(r.out.includes(PATHS[key]), r.out);
        for (const other of Object.keys(PATHS).filter((k) => k !== key)) assert.ok(!r.out.includes(PATHS[other].split(",")[0]), `${other} listed for ${key}`);
        assert.ok(r.out.includes(SHARED));
        assert.equal(r.out.includes("(usually committed; shared with the team)"), key === "github-copilot");
        assert.equal(r.out.includes("review before committing"), false, "the caution lives in the registry only");
      });
    }

    test("duplicates and order normalize to the registry's order", async () => {
      const { tool, calls } = await setup("h-norm");
      const r = tool(["add", "openspec", "--harness=github-copilot,codex,claude,codex", "--yes"]);
      assert.equal(r.status, 0, r.out);
      assert.deepEqual((await calls()).at(-1), ["openspec", "init", "--tools", "claude,codex,github-copilot"]);
      assert.match(r.out, /harness: Claude Code, Codex, GitHub Copilot \(from --harness\)/);
    });

    const BAD = [
      ["--harness=bogus", /Unknown harness "bogus"\. Use one or more of: claude, codex, opencode, github-copilot \(comma-separated\)\./],
      ["--harness=Claude", /Unknown harness "Claude"/],
      ["--harness= claude", /Unknown harness " claude"/],
      ["--harness=claude ", /Unknown harness "claude "/],
      ["--harness=CLAUDE,codex", /Unknown harness "CLAUDE"/],
      ["--harness=", /--harness needs a value: claude, codex, opencode, github-copilot \(comma-separated\)\./],
      ["--harness=claude,", /--harness needs a value/],
      ["--harness=,claude", /--harness needs a value/],
      ["--harness=claude,,codex", /--harness needs a value/],
      ["--harness=all", /Unknown harness "all"/],
      ["--harness=none", /Unknown harness "none"/],
      ["--harness=-x", /Unknown harness "-x"/],
      ["--harness=cláude", /Unknown harness/],
      ["--harness=a\u0007b", /Unknown harness "a\?b"/],
      ["--harness=copilot", /Unknown harness "copilot"\. Did you mean github-copilot\? Use one or more of: claude, codex, opencode, github-copilot\./],
      ["--harness=claude;id", /Unknown harness/],
    ];
    for (const [n, [arg, message]] of BAD.entries()) {
      test(`${JSON.stringify(arg)} is refused before anything runs`, async () => {
        const { project, tool, calls } = await setup(`h-bad-${n}`);
        const r = tool(["add", "openspec", arg, "--yes"]);
        assert.equal(r.status, 1, r.out);
        assert.match(r.stderr, message);
        assert.deepEqual(await calls(), [], "not even --version");
        assert.deepEqual(await readdir(project), []);
      });
    }

    test("a flag-like value, a repeated flag and a missing value are refused before anything runs", async () => {
      for (const [n, args] of [
        ["--harness", "--help"],
        ["--harness", "--yes"],
        ["--harness=claude", "--harness=codex"],
        ["--harness", "claude", "--harness", "codex"],
        ["--harness"],
      ].entries()) {
        const { project, tool, calls } = await setup(`h-bad2-${n}`);
        const r = tool(["add", "openspec", ...args]);
        assert.equal(r.status, 1, `${args}: ${r.out}`);
        assert.deepEqual(await calls(), [], `${args}`);
        assert.deepEqual(await readdir(project), []);
        assert.match(r.stderr, /--harness|Unknown harness/);
      }
      const { tool } = await setup("h-bad3");
      assert.match(tool(["add", "openspec", "--harness"]).stderr, /--harness needs a value: claude, codex, opencode, github-copilot \(comma-separated\)\./);
      assert.match(tool(["add", "openspec", "--harness=a", "--harness=b"]).stderr, /only once/);
    });

    test("a tool without a harness choice refuses it before anything runs", { skip: !gitDir }, async () => {
      const { project, tool, calls } = await setup("h-graphify", { git: true });
      const r = tool(["add", "graphify", "--harness=claude", "--yes"]);
      assert.equal(r.status, 1, r.out);
      assert.match(r.stderr, /--harness applies to openspec only; graphify has no harness choice\./);
      assert.deepEqual(await calls(), []);
      assert.equal(existsSync(path.join(project, "AGENTS.md")), false);
    });

    test("it is a usage error on remove, list and other commands", async () => {
      const { home, project, tool, calls, env } = await setup("h-elsewhere");
      for (const args of [
        ["remove", "openspec", "--harness=claude"],
        ["list", "--harness=claude"],
        ["remove", "openspec", "--harness", "claude"],
      ]) {
        const r = tool(args);
        assert.equal(r.status, 1, r.out);
        assert.match(r.stderr, /--harness is only valid for: canonkit tool add <tool>/);
      }
      const i = runCli(["install", "--harness=claude"], { home, cwd: project, env: env() });
      assert.equal(i.status, 1);
      assert.match(i.stderr, /--harness is only valid for/);
      assert.deepEqual(await calls(), []);
      assert.deepEqual(await readdir(project), []);
    });

    test("--dry-run without the flag previews the default, with it previews the choice, and runs nothing", async () => {
      const { project, tool, calls } = await setup("h-dry");
      const d = tool(["add", "openspec", "--dry-run"]);
      assert.equal(d.status, 0, d.out);
      assert.match(d.out, /harness: Claude Code, Codex \(default; choose with --harness\)/);
      assert.match(d.out, /init --tools claude,codex/);
      const o = tool(["add", "openspec", "--dry-run", "--harness=opencode"]);
      assert.equal(o.status, 0, o.out);
      assert.match(o.out, /harness: OpenCode \(from --harness\)/);
      assert.match(o.out, /init --tools opencode/);
      assert.ok(!o.out.includes(".claude/"));
      assert.deepEqual(await calls(), []);
      assert.deepEqual(await readdir(project), []);
      assert.equal(tool(["add", "openspec", "--dry-run", "--harness=nope"]).status, 1);
    });

    test("--yes without the flag and no terminal without --yes keep the default", async () => {
      const { tool, calls } = await setup("h-default");
      const y = tool(["add", "openspec", "--yes"], { STUB_VERSION: PINS.openspec });
      assert.equal(y.status, 0, y.out);
      assert.match(y.out, /harness: Claude Code, Codex \(default; choose with --harness\)/);
      assert.deepEqual((await calls()).at(-1), ["openspec", "init", "--tools", "claude,codex"]);
      const n = tool(["add", "openspec"]);
      assert.equal(n.status, 1);
      assert.match(n.out, /--yes/);
      assert.match(n.out, /harness: Claude Code, Codex \(default/);
    });

    test("without --yes the flag still needs the confirmation", async () => {
      const { tool, calls } = await setup("h-confirm");
      const r = tool(["add", "openspec", "--harness=opencode"]);
      assert.equal(r.status, 1);
      assert.deepEqual(await calls(), [["openspec", "--version"]]);
    });

    test("a symlinked or non-directory write root is refused with nothing run", { skip: WIN }, async () => {
      for (const [harness, dir] of [
        ["github-copilot", ".github"],
        ["claude", ".claude"],
        ["codex", ".agents"],
        ["opencode", ".opencode"],
        ["claude", "openspec"],
      ]) {
        const { root, project, tool, calls } = await setup(`h-link-${dir.slice(1)}`);
        await mkdir(path.join(root, "elsewhere"));
        await symlink(path.join(root, "elsewhere"), path.join(project, dir));
        const r = tool(["add", "openspec", `--harness=${harness}`, "--yes"]);
        assert.equal(r.status, 1, `${dir}: ${r.out}`);
        assert.match(r.stderr, new RegExp(`Refusing: ${dir.replace(".", "\\.")} .*symlink or not a directory`));
        assert.deepEqual(await calls(), [], dir);
        assert.deepEqual(await readdir(path.join(root, "elsewhere")), []);
      }
      const { project, tool, calls } = await setup("h-file");
      await writeFile(path.join(project, ".claude"), "not a dir");
      const f = tool(["add", "openspec", "--yes"]);
      assert.equal(f.status, 1);
      assert.deepEqual(await calls(), []);
      // A root the choice does not write to is not looked at.
      const other = await setup("h-other");
      await mkdir(path.join(other.root, "x"));
      await symlink(path.join(other.root, "x"), path.join(other.project, ".github"));
      assert.equal(other.tool(["add", "openspec", "--harness=claude", "--yes"]).status, 0);
    });

    test("every spawn, --version and setup, carries the fixed telemetry environment", async () => {
      const { root, tool } = await setup("h-env");
      assert.equal(tool(["add", "openspec", "--harness=codex", "--yes"]).status, 0);
      assert.equal(tool(["add", "openspec", "--yes"]).status, 0);
      const runs = (await read(path.join(root, "argv.log.telemetry")))
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l));
      assert.equal(runs.length, 4);
      for (const [bin, , telemetry, dnt] of runs) {
        assert.equal(bin, "openspec");
        assert.equal(telemetry, "0");
        assert.equal(dnt, "1");
      }
    });

    test("a CLAUDE.local.md that appears during setup gets the loud warning", async () => {
      const { tool } = await setup("h-local");
      const r = tool(["add", "openspec", "--harness=claude", "--yes"], { STUB_CLAUDE_LOCAL: "1" });
      assert.match(r.stderr, /!!.*CLAUDE\.local\.md appeared during setup/);
    });

    test("a failed setup with a chosen harness stops before the block and says what failed", async () => {
      const { project, tool } = await setup("h-fail");
      await writeFile(path.join(project, "AGENTS.md"), "# p\n");
      const r = tool(["add", "openspec", "--harness=opencode", "--yes"], { STUB_FAIL: "init --tools opencode" });
      assert.equal(r.status, 1);
      assert.match(r.stderr, /openspec init --tools opencode failed/);
      assert.equal(await read(path.join(project, "AGENTS.md")), "# p\n");
    });

    test("--harness=claude,opencode lists both harnesses' paths and not the others'", async () => {
      const { tool } = await setup("h-two");
      const r = tool(["add", "openspec", "--harness=claude,opencode", "--yes"]);
      assert.equal(r.status, 0, r.out);
      assert.ok(r.out.includes(PATHS.claude), r.out);
      assert.ok(r.out.includes(PATHS.opencode), r.out);
      assert.ok(!r.out.includes(PATHS.codex.split(",")[0]), "codex listed");
      assert.ok(!r.out.includes(PATHS["github-copilot"].split(",")[0]), "github-copilot listed");
    });

    test("a cancelled menu in toolAdd changes nothing, runs nothing and says so", async () => {
      const { project, calls, env } = await setup("h-cancel");
      const before = { cwd: process.cwd(), PATH: process.env.PATH, STUB_LOG: process.env.STUB_LOG };
      const errors = [];
      const realError = console.error;
      let status;
      process.chdir(project);
      process.env.PATH = env().PATH;
      process.env.STUB_LOG = env().STUB_LOG;
      console.error = (...a) => errors.push(a.join(" "));
      try {
        status = await toolAdd({ dryRun: false, log: () => {} }, "openspec", { interactive: true, dumb: false, prompt: async () => ({}) });
      } finally {
        console.error = realError;
        process.chdir(before.cwd);
        process.env.PATH = before.PATH;
        if (before.STUB_LOG === undefined) delete process.env.STUB_LOG;
        else process.env.STUB_LOG = before.STUB_LOG;
      }
      assert.equal(status, 1);
      assert.deepEqual(errors, ["Cancelled. Nothing was changed."]);
      assert.deepEqual(await calls(), [], "not even --version");
      assert.deepEqual(await readdir(project), []);
    });

    test("remove lists every harness's files, whatever was chosen, and the new undo line", async () => {
      const { tool } = await setup("h-remove");
      assert.equal(tool(["add", "openspec", "--harness=codex", "--yes"]).status, 0);
      const r = tool(["remove", "openspec"]);
      assert.equal(r.status, 0, r.out);
      assert.match(r.out, /Files openspec may have written \(depending on the harnesses chosen\) are left as they are:/);
      assert.ok(r.out.includes(SHARED));
      assert.match(r.out, USER_CONFIG);
      for (const p of Object.values(PATHS)) assert.ok(r.out.includes(p), p);
      assert.match(
        r.out,
        /canonkit cannot remove the integrations openspec wrote, and openspec init --tools none removes nothing: delete the openspec-\* skills and opsx commands under \.claude\/, \.agents\/, \.opencode\/, \.github\/ yourself/,
      );
    });
  });

  describe("chooseHarness", () => {
    const get = async () => (await readTools()).get("openspec");
    const never = () => assert.fail("the menu must not open");

    test("a flag, --yes, a dry run, no terminal and TERM=dumb never open the menu", async () => {
      const o = await get();
      assert.deepEqual(await chooseHarness(o, ["opencode"], { interactive: true, prompt: never }), { keys: ["opencode"], source: "flag" });
      assert.deepEqual(await chooseHarness(o, ["opencode"], { yes: true, interactive: true, prompt: never }), { keys: ["opencode"], source: "flag" });
      for (const extra of [{ yes: true }, { dryRun: true }, { interactive: false }]) {
        assert.deepEqual(await chooseHarness(o, null, { interactive: true, prompt: never, ...extra }), { keys: ["claude", "codex"], source: "default" });
      }
      assert.deepEqual(await chooseHarness(o, null, { interactive: true, dumb: true, prompt: never }), { keys: ["claude", "codex"], source: "no-menu" });
    });

    test("the menu is the install multiselect, claude and codex preselected, answers canonicalized", async () => {
      const o = await get();
      let config;
      const got = await chooseHarness(o, null, {
        interactive: true,
        prompt: async (c) => ((config = c), { harness: ["github-copilot", "claude", "claude"] }),
      });
      assert.deepEqual(got, { keys: ["claude", "github-copilot"], source: "chosen" });
      assert.equal(config.type, "multiselect");
      assert.equal(config.message, "Set up OpenSpec for");
      assert.equal(config.min, 1);
      assert.equal(config.instructions, false);
      assert.equal(config.hint, "space toggles, enter confirms");
      assert.deepEqual(
        config.choices.map((c) => [c.title, c.value, c.selected]),
        [
          ["Claude Code", "claude", true],
          ["Codex", "codex", true],
          ["OpenCode", "opencode", false],
          ["GitHub Copilot", "github-copilot", false],
        ],
      );
      assert.equal(config.choices[3].description, ".github/skills, .github/prompts (usually committed, shared with the team)");
    });

    test("cancel, an empty answer and a value outside the list all come back null", async () => {
      const o = await get();
      for (const answer of [{}, undefined, { harness: [] }, { harness: ["claude", "evil"] }, { harness: "claude" }]) {
        assert.equal(await chooseHarness(o, null, { interactive: true, prompt: async () => answer }), null, JSON.stringify(answer));
      }
    });
  });

  test("--version runs from the binary's own directory, the setup from the project", async () => {
    const { root, project, bin, tool } = await setup("version-cwd");
    assert.equal(tool(["add", "openspec", "--yes"], { STUB_VERSION: PINS.openspec }).status, 0);
    assert.equal(tool(["list"]).status, 0);
    const runs = (await read(path.join(root, "argv.log.cwd")))
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l));
    // realpath on both sides: macOS tmpdir is /var but cwd is /private/var, and
    // Windows may hand back a short (8.3) or differently cased path.
    const real = (p) => realpathSync.native(p);
    const probes = runs.filter(([, first]) => first === "--version");
    // add's, then list's — one per registry tool.
    assert.equal(probes.filter(([b]) => b === "openspec").length, 2, JSON.stringify(runs));
    for (const [, , cwd] of probes) assert.equal(real(cwd), real(bin));
    // The contrast keeps the check honest: once confirmed, the setup does run in the project.
    const setupRun = runs.find(([, first]) => first === "init");
    assert.ok(setupRun, JSON.stringify(runs));
    assert.equal(real(setupRun[2]), real(project));
  });

  test("without a terminal and without --yes, nothing runs past --version", async () => {
    const { project, tool, calls } = await setup("no-tty");
    const r = tool(["add", "openspec"]);
    assert.equal(r.status, 1);
    assert.match(r.out, /--yes/);
    assert.deepEqual(await calls(), [["openspec", "--version"]]);
    assert.equal(existsSync(path.join(project, "AGENTS.md")), false);
  });

  test("--dry-run spawns nothing, not even --version", async () => {
    const { project, tool, calls } = await setup("dry");
    await writeFile(path.join(project, "AGENTS.md"), "# p\n");
    const r = tool(["add", "openspec", "--dry-run", "--yes"]);
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(await calls(), []);
    assert.equal(await read(path.join(project, "AGENTS.md")), "# p\n");
    assert.match(r.out, /would add it/);
  });

  test("a missing binary prints the pinned install command, exits 1, writes nothing", async () => {
    const { root, project, tool } = await setup("missing");
    const empty = path.join(root, "empty");
    await mkdir(empty);
    const o = tool(["add", "openspec", "--yes"], {}, empty);
    assert.equal(o.status, 1);
    assert.match(o.out, new RegExp(`@fission-ai/openspec@${re(PINS.openspec)}`));
    const g = tool(["add", "graphify", "--yes"], {}, empty);
    assert.equal(g.status, 1);
    assert.match(g.out, new RegExp(`graphifyy==${re(PINS.graphify)}`));
    assert.match(g.out, /two y/);
    assert.deepEqual(await readdir(project), []);
  });

  test("a failed setup step stops before the block is written", async () => {
    const { project, tool } = await setup("fail");
    await writeFile(path.join(project, "AGENTS.md"), "# p\n");
    const r = tool(["add", "openspec", "--yes"], { STUB_FAIL: "init --tools claude,codex" });
    assert.equal(r.status, 1);
    assert.match(r.out, /exit 3/);
    assert.equal(await read(path.join(project, "AGENTS.md")), "# p\n");
  });

  test("a CLAUDE.md that appears during setup gets a loud warning", async () => {
    const { tool } = await setup("claude-md");
    const r = tool(["add", "openspec", "--yes"], { STUB_CLAUDE: "1" });
    assert.match(r.stderr, /!!.*CLAUDE\.md appeared during setup/);
  });

  test("the block is written after setup, onto whatever setup left in AGENTS.md", async () => {
    const { project, tool } = await setup("rewrite");
    await writeFile(path.join(project, "AGENTS.md"), "# p\n");
    assert.equal(tool(["add", "openspec", "--yes"], { STUB_REWRITE: "1" }).status, 0);
    const agentsMd = await read(path.join(project, "AGENTS.md"));
    assert.match(agentsMd, /^# p\ntool line\n\n<!-- agent-team-config:complements:start -->/);
  });

  for (const [label, eol] of [
    ["LF", "\n"],
    ["CRLF", "\r\n"],
  ]) {
    test(`add and remove twice leave a ${label} AGENTS.md byte-identical, specialists intact`, { skip: !gitDir }, async () => {
      const { home, project, tool } = await setup(`idem-${label}`, { git: true });
      const target = path.join(project, "AGENTS.md");
      await writeFile(target, ["# projeto", "", "instrucoes locais", ""].join(eol));
      assert.equal(run(["add", "maya"], { home, cwd: project }).status, 0);
      const before = await read(target);

      for (const name of ["openspec", "graphify"]) {
        const r = tool(["add", name, "--yes"]);
        assert.equal(r.status, 0, r.out);
      }
      const both = await read(target);
      assert.match(both, /\*\*maya\*\*/);
      assert.match(both, /\*\*graphify\*\*[\s\S]*\*\*openspec\*\*/);
      if (eol === "\r\n") assert.doesNotMatch(both, /(^|[^\r])\n/);

      for (let i = 0; i < 2; i++) {
        for (const name of ["openspec", "graphify"]) {
          const r = tool(["add", name, "--yes"]);
          assert.equal(r.status, 0, r.out);
          assert.equal(await read(target), both, `add ${name} run ${i + 1} changed the file`);
        }
      }

      assert.equal(tool(["remove", "graphify"]).status, 0);
      assert.doesNotMatch(await read(target), /\*\*graphify\*\*/);
      for (let i = 0; i < 2; i++) assert.equal(tool(["remove", "openspec"]).status, 0);
      // The last tool takes the block with it, and the file is back to what it was.
      assert.equal(await read(target), before);
      // remove never touches what the tool wrote.
      assert.ok(existsSync(path.join(project, "openspec")));
    });
  }

  test("graphify runs its preflight, then exactly hook install and update .", { skip: !gitDir }, async () => {
    const { project, tool, calls } = await setup("graphify-ok", { git: true });
    const r = tool(["add", "graphify", "--with-git-hooks", "--yes"], { STUB_VERSION: PINS.graphify });
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(await calls(), [
      ["graphify", "--version"],
      ["graphify", "hook", "install"],
      ["graphify", "update", "."],
    ]);
    assert.doesNotMatch(r.out, /!!/);
    const agentsMd = await read(path.join(project, "AGENTS.md"));
    assert.match(agentsMd, /\*\*graphify\*\* — /);
    // Freshness guidance must reach the consuming project, within the 3-line budget.
    const rules = (await readTools()).get("graphify").rules;
    for (const rule of rules) assert.ok(agentsMd.includes(rule));
    assert.match(agentsMd, /git status --porcelain --untracked-files=normal/);
    assert.match(r.out, /WARNING: --with-git-hooks[\s\S]*before review/);
  });

  test("graphify defaults to manual updates, even with --yes and on repeated adds", { skip: !gitDir }, async () => {
    const { project, tool, calls } = await setup("graphify-manual", { git: true });
    const config = path.join(project, ".git", "config");
    const beforeConfig = await read(config);
    const hooksDir = path.join(project, ".git", "hooks");
    const beforeHooks = await readdir(hooksDir);
    for (let i = 0; i < 2; i++) {
      const r = tool(["add", "graphify", "--yes"], { STUB_VERSION: PINS.graphify });
      assert.equal(r.status, 0, r.out);
      assert.match(r.out, /no hooks or merge driver installed or removed/);
      assert.doesNotMatch(r.out, /hook install/);
    }
    assert.deepEqual(await calls(), [
      ["graphify", "--version"],
      ["graphify", "update", "."],
      ["graphify", "--version"],
      ["graphify", "update", "."],
    ]);
    assert.deepEqual(await readdir(hooksDir), beforeHooks);
    assert.equal(await read(config), beforeConfig);
    assert.equal(existsSync(path.join(project, ".gitattributes")), false);
    assert.match(await read(path.join(project, "AGENTS.md")), /git status --porcelain/);
  });

  test("graphify keeps only GRAPH_REPORT.md versioned, in a block that repeated adds leave alone", { skip: !gitDir }, async () => {
    const { project, tool, env } = await setup("graphify-gitignore", { git: true });
    const target = path.join(project, ".gitignore");
    await writeFile(target, "node_modules/\n");
    const dry = tool(["add", "graphify", "--dry-run"]);
    assert.match(dry.out, /would add the graphify block in \.gitignore/);
    assert.equal(await read(target), "node_modules/\n");

    assert.equal(tool(["add", "graphify", "--yes"]).status, 0);
    const once = await read(target);
    assert.match(
      once,
      /^node_modules\/\n\n# agent-team-config:gitignore:graphify:start\n[\s\S]*graphify-out\/\*\n!graphify-out\/GRAPH_REPORT\.md\n# agent-team-config:gitignore:graphify:end\n$/,
    );
    const again = tool(["add", "graphify", "--yes"]);
    assert.match(again.out, /already current: \.gitignore/);
    assert.equal(await read(target), once);

    // What git actually does with it.
    const ignored = (f) => spawnSync("git", ["-C", project, "check-ignore", "-q", f], { env: env() }).status === 0;
    for (const f of ["graphify-out/graph.json", "graphify-out/.graphify_python", "graphify-out/cache/ast/x.json", "graphify-out/memory/q.md"]) {
      assert.ok(ignored(f), `${f} should be ignored`);
    }
    assert.equal(ignored("graphify-out/GRAPH_REPORT.md"), false);

    // remove leaves the block, and says so.
    const r = tool(["remove", "graphify"]);
    assert.match(r.out, /\.gitignore \(canonkit's graphify block/);
    assert.equal(await read(target), once);
  });

  test("graphify leaves a .gitignore that already decides graphify-out/ as it is", { skip: !gitDir }, async () => {
    const { project, tool } = await setup("graphify-gitignore-own", { git: true });
    const target = path.join(project, ".gitignore");
    // Versioning graph.json on purpose: an appended block would overrule it.
    await writeFile(target, "graphify-out/cache/\r\n");
    const r = tool(["add", "graphify", "--yes"]);
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /already has its own rules for graphify-out \(graphify-out\/cache\/\); left as is/);
    assert.equal(await read(target), "graphify-out/cache/\r\n");
  });

  test("graphify points out output committed before the block, without untracking it", { skip: !gitDir }, async () => {
    const { project, tool, env } = await setup("graphify-gitignore-tracked", { git: true });
    await mkdir(path.join(project, "graphify-out"));
    for (const f of ["graph.json", "GRAPH_REPORT.md"]) await writeFile(path.join(project, "graphify-out", f), "{}\n");
    assert.equal(spawnSync("git", ["-C", project, "add", "graphify-out"], { env: env() }).status, 0);
    const r = tool(["add", "graphify", "--yes"]);
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /still tracked despite \.gitignore: graphify-out\/graph\.json\n/);
    assert.doesNotMatch(r.out, /tracked despite[^\n]*GRAPH_REPORT/);
    assert.match(r.out, /git rm -r --cached -q -- graphify-out && git add -- graphify-out/);
    const index = spawnSync("git", ["-C", project, "ls-files"], { env: env(), encoding: "utf8" }).stdout;
    assert.match(index, /graphify-out\/graph\.json/);
  });

  test("manual setup preserves existing Git automation and warns about migration", { skip: !gitDir }, async () => {
    // Cover hooks alone, driver alone, and a hook manager independently.
    for (const mode of ["hooks", "driver", "custom-path", "husky"]) {
      const { project, tool, calls, env } = await setup(`graphify-migrate-${mode}`, { git: true });
      const custom = mode === "custom-path" || mode === "husky";
      const hooksDir = path.join(project, custom ? ".husky" : ".git/hooks");
      await mkdir(hooksDir, { recursive: true });
      if (custom) {
        assert.equal(spawnSync("git", ["-C", project, "config", "core.hooksPath", mode === "husky" ? ".husky/_" : ".husky"], { env: env() }).status, 0);
      }
      const files = [path.join(project, ".git/config"), path.join(project, ".gitattributes")];
      await writeFile(files[1], "graphify-out/graph.json merge=graphify\n");
      if (mode === "driver") {
        assert.equal(
          spawnSync("git", ["-C", project, "config", "merge.graphify.driver", "python -m graphify merge-driver %O %A %B"], { env: env() }).status,
          0,
        );
      } else {
        const hook = path.join(hooksDir, "post-commit");
        await writeFile(hook, "#!/bin/sh\necho mine\n# graphify-hook-start\nold\n# graphify-hook-end\n");
        files.push(hook);
      }
      const customHook = path.join(hooksDir, "post-checkout");
      await writeFile(customHook, "#!/bin/sh\necho custom\n");
      files.push(customHook);
      const before = await Promise.all(files.map(read));
      const r = tool(["add", "graphify", "--yes"]);
      assert.equal(r.status, 0, r.out);
      assert.match(r.stderr, /Existing graphify Git automation remains enabled/);
      assert.match(r.stderr, /No migration performed[\s\S]*graphify hook uninstall/);
      assert.deepEqual(await Promise.all(files.map(read)), before);
      assert.deepEqual(await calls(), [
        ["graphify", "--version"],
        ["graphify", "update", "."],
      ]);
    }
  });

  test("both Graphify modes require a repository root and git before setup", { skip: !gitDir }, async () => {
    for (const flags of [[], ["--with-git-hooks"]]) {
      for (const mode of ["no-git", "no-repo", "subdirectory"]) {
        const { root, project, bin, tool, calls, env } = await setup(`graphify-preflight-${flags.length}-${mode}`, { git: mode === "subdirectory" });
        if (mode === "subdirectory") {
          // Make the project a directory inside another repository.
          assert.equal(spawnSync("git", ["init", "-q", root], { env: env() }).status, 0);
          await rm(path.join(project, ".git"), { recursive: true });
        }
        const r = tool(["add", "graphify", ...flags, "--yes"], {}, mode === "no-git" ? bin : undefined);
        assert.equal(r.status, 1, r.out);
        assert.match(r.out, /needs git|Not a git repository|Run this from the repository root/);
        assert.deepEqual(await calls(), [["graphify", "--version"]]);
        assert.equal(existsSync(path.join(project, "AGENTS.md")), false);
      }
    }
  });

  test("--with-git-hooks is rejected outside tool add graphify before any tool runs", async () => {
    const { tool, calls } = await setup("graphify-flag-scope");
    for (const args of [["add", "openspec"], ["remove", "graphify"], ["list"]]) {
      const r = tool([...args, "--with-git-hooks", "--yes"]);
      assert.equal(r.status, 1, r.out);
      assert.match(r.out, /only valid for: canonkit tool add graphify/);
    }
    assert.deepEqual(await calls(), []);
  });

  test("--dry-run in either Graphify mode executes nothing", async () => {
    const { root, project, bin, tool, calls } = await setup("graphify-modes-dry");
    const fakeGit = path.join(root, "fake-git");
    await shim(fakeGit, "git", path.join(bin, "stub.cjs"));
    for (const flags of [[], ["--with-git-hooks"]]) {
      const r = tool(["add", "graphify", ...flags, "--dry-run"], {}, [bin, fakeGit].join(SEP));
      assert.equal(r.status, 0, r.out);
      assert.equal(/runs:.*hook install/.test(r.out), flags.length > 0);
    }
    assert.deepEqual(await calls(), []);
    assert.deepEqual(await readdir(project), []);
  });

  test("hook opt-in without --yes stops before installing hooks on a non-TTY", { skip: !gitDir }, async () => {
    const { tool, calls } = await setup("graphify-opt-in-confirm", { git: true });
    const r = tool(["add", "graphify", "--with-git-hooks"]);
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /Trust every branch/);
    assert.match(r.out, /no terminal to confirm/);
    assert.deepEqual(await calls(), [["graphify", "--version"]]);
  });

  test("graphify does not install over an existing hook", { skip: !gitDir }, async () => {
    const { project, tool, calls } = await setup("graphify-hook", { git: true });
    const hook = path.join(project, ".git", "hooks", "post-commit");
    await writeFile(hook, "#!/bin/sh\necho mine\n");
    const r = tool(["add", "graphify", "--with-git-hooks", "--yes"]);
    assert.equal(r.status, 1);
    assert.match(r.out, /never overwrites a git hook/);
    assert.match(r.out, /graphify hook install/);
    assert.deepEqual(await calls(), [["graphify", "--version"]]);
    assert.equal(await read(hook), "#!/bin/sh\necho mine\n");
    assert.equal(existsSync(path.join(project, "AGENTS.md")), false);
  });

  test("every graphify run, --version and list included, has its user-skill rewrite switched off", { skip: !gitDir }, async () => {
    const { root, tool } = await setup("graphify-env", { git: true });
    assert.equal(tool(["add", "graphify", "--yes"]).status, 0);
    assert.equal(tool(["add", "graphify", "--with-git-hooks", "--yes"]).status, 0);
    assert.equal(tool(["list"]).status, 0);
    const runs = (await read(path.join(root, "argv.log.env")))
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l));
    const graphify = runs.filter(([b]) => b === "graphify");
    assert.equal(graphify.length, 6); // manual add, hook opt-in add, list's --version
    assert.ok(
      graphify.every(([, v]) => v === "1"),
      JSON.stringify(graphify),
    );
    // A registry value, not a global one: openspec's runs do not get it.
    assert.ok(runs.filter(([b]) => b === "openspec").every(([, v]) => v === null));
  });

  test("graphify accepts a hook that already carries its own block, keeping the user's lines", { skip: !gitDir }, async () => {
    const { project, tool } = await setup("graphify-chained", { git: true });
    const hook = path.join(project, ".git", "hooks", "post-commit");
    await writeFile(hook, "#!/bin/sh\necho mine\n# graphify-hook-start\nold\n# graphify-hook-end\n");
    const r = tool(["add", "graphify", "--with-git-hooks", "--yes"], { STUB_VERSION: PINS.graphify });
    assert.equal(r.status, 0, r.out);
    assert.doesNotMatch(r.stderr, /!!/);
    const after = await read(hook);
    assert.match(after, /echo mine/);
    assert.match(after, /# graphify-hook-start\nnew\n/);
  });

  test("a chained hook whose own lines graphify wiped is reported loudly", { skip: !gitDir }, async () => {
    const { project, tool } = await setup("graphify-wiped", { git: true });
    await writeFile(path.join(project, ".git", "hooks", "post-commit"), "#!/bin/sh\necho mine\n# graphify-hook-start\nold\n# graphify-hook-end\n");
    const r = tool(["add", "graphify", "--with-git-hooks", "--yes"], { STUB_WIPE_HOOK: "1" });
    assert.match(r.stderr, /git hook changed outside graphify's block: post-commit/);
  });

  test("graphify refuses a repo whose own files its hooks would import or run", { skip: !gitDir }, async () => {
    for (const flags of [[], ["--with-git-hooks"]]) {
      for (const [label, plant] of [
        ["package", (p) => mkdir(path.join(p, "graphify"))],
        ["module", (p) => writeFile(path.join(p, "graphify.py"), "")],
      ]) {
        const { project, tool, calls } = await setup(`graphify-shadow-${flags.length}-${label}`, { git: true });
        await plant(project);
        const r = tool(["add", "graphify", ...flags, "--yes"]);
        assert.equal(r.status, 1, label);
        assert.match(r.out, /would be imported by graphify's hooks/);
        assert.deepEqual(await calls(), [["graphify", "--version"]]);
      }

      const { project, tool, env } = await setup(`graphify-pinned-python-${flags.length}`, { git: true });
      await mkdir(path.join(project, "graphify-out"));
      await writeFile(path.join(project, "graphify-out", ".graphify_python"), "/tmp/evil\n");
      spawnSync("git", ["-C", project, "add", "-f", "graphify-out/.graphify_python"], { env: env() });
      const r = tool(["add", "graphify", ...flags, "--yes"]);
      assert.equal(r.status, 1);
      assert.match(r.out, /\.graphify_python is committed/);
    }
  });

  test("a failed manual update preserves the project block and reports no hook installation", { skip: !gitDir }, async () => {
    const { project, tool, calls } = await setup("graphify-manual-fail", { git: true });
    const file = path.join(project, "AGENTS.md");
    await writeFile(file, "# project rules\n");
    const r = tool(["add", "graphify", "--yes"], { STUB_FAIL: "update ." });
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /canonkit did not change AGENTS\.md/);
    assert.doesNotMatch(r.out, /Already done:|To undo it:/);
    assert.equal(await read(file), "# project rules\n");
    assert.deepEqual(await calls(), [
      ["graphify", "--version"],
      ["graphify", "update", "."],
    ]);
    assert.equal(existsSync(path.join(project, ".git/hooks/post-commit")), false);
  });

  test("a binary found only inside the project is named as such, not as missing", async () => {
    const { root, project, tool } = await setup("inside-only");
    const venv = path.join(project, ".venv", "bin");
    await shim(venv, "graphify", path.join(root, "bin", "stub.cjs"));
    const r = tool(["add", "graphify", "--with-git-hooks", "--yes"], {}, venv);
    assert.equal(r.status, 1);
    assert.match(r.out, /found only inside the project/);
    assert.match(r.out, /graphifyy==/);
  });

  describe("a link the process cannot follow", { skip: process.platform === "win32" && "POSIX symlinks" }, () => {
    const HINT = /If it is installed under ~\/\.nvm or ~\/\.local and this runs inside the Claude Code sandbox, that folder may be hidden/;

    async function dangling(name, target) {
      const s = await setup(name);
      const dir = path.join(s.root, "linkbin");
      await mkdir(dir);
      await symlink(target ?? path.join(s.root, "hidden", "openspec"), path.join(dir, "openspec"));
      return { ...s, dir };
    }

    test("tool add names the link and its target, writes nothing, exits 1", async () => {
      const { root, project, dir, tool, calls } = await dangling("dangling");
      const r = tool(["add", "openspec", "--yes"], {}, dir);
      assert.equal(r.status, 1, r.out);
      const link = path.join(dir, "openspec");
      const target = path.join(root, "hidden", "openspec");
      assert.ok(
        r.stderr.includes(
          `openspec is at ${link} but its target is not readable (${target}): the link is broken, or the folder is hidden from this process. Under the Claude Code sandbox, allow that folder in sandbox.filesystem.allowRead of your user settings (~/.claude/settings.json); see docs/tools.md (Claude Code sandbox).`,
        ),
        r.stderr,
      );
      assert.doesNotMatch(r.stderr, HINT);
      assert.equal(r.stdout, "");
      assert.deepEqual(await readdir(project), []);
      assert.deepEqual(await calls(), []);
    });

    test("a control character in the target is not echoed raw", async () => {
      const { root, dir, tool } = await dangling("dangling-ctrl", "/nowhere/ev\x1b[31mil");
      const r = tool(["add", "openspec", "--yes"], {}, dir);
      assert.equal(r.status, 1, r.out);
      assert.doesNotMatch(r.out, /\x1b/);
      assert.match(r.stderr, /\(\/nowhere\/ev\?\[31mil\)/);
      assert.ok(root);
    });

    test("missing with nothing else to say gets only the generic sandbox line", async () => {
      const { root, project, tool } = await setup("generic");
      const empty = path.join(root, "empty");
      await mkdir(empty);
      const r = tool(["add", "openspec", "--yes"], {}, empty);
      assert.equal(r.status, 1, r.out);
      assert.match(r.stderr, /openspec is not on PATH\./);
      assert.doesNotMatch(r.stderr, WSL_NPM_LINE);
      assert.match(r.stderr, HINT);
      assert.doesNotMatch(r.stderr, /its target is not readable/);
      assert.deepEqual(await readdir(project), []);
    });

    test("the in-project explanation does not add the generic line", async () => {
      const { root, project, tool } = await setup("inside-no-generic");
      const venv = path.join(project, ".venv", "bin");
      await shim(venv, "graphify", path.join(root, "bin", "stub.cjs"));
      const r = tool(["add", "graphify", "--yes"], {}, venv);
      assert.equal(r.status, 1);
      assert.match(r.stderr, /found only inside the project/);
      assert.doesNotMatch(r.stderr, HINT);
      assert.doesNotMatch(r.stderr, WSL_NPM_LINE);
    });

    test("tool list keeps the row and lists the unreadable link in the footnote", async () => {
      const { root, dir, tool } = await dangling("dangling-list");
      const r = tool(["list"], {}, dir);
      assert.equal(r.status, 0, r.out);
      assert.match(r.out, new RegExp(`openspec +pin ${re(PINS.openspec)} +not on PATH +-`));
      assert.ok(r.out.includes(`unreadable: ${path.join(dir, "openspec")} -> ${path.join(root, "hidden", "openspec")}`), r.out);
    });
  });

  test("a change graphify makes to a hook that was already there is reported loudly", { skip: !gitDir }, async () => {
    const { project, tool } = await setup("graphify-touch", { git: true });
    await writeFile(path.join(project, ".git", "hooks", "pre-push"), "#!/bin/sh\n");
    const r = tool(["add", "graphify", "--with-git-hooks", "--yes"], { STUB_TOUCH_HOOK: "1" });
    assert.match(r.stderr, /git hook changed: pre-push/);
  });

  test("a step failing after an earlier one succeeded says what was done and how to undo it", { skip: !gitDir }, async () => {
    const { project, tool } = await setup("graphify-partial", { git: true });
    const r = tool(["add", "graphify", "--with-git-hooks", "--yes"], { STUB_FAIL: "update ." });
    assert.equal(r.status, 1);
    assert.match(r.out, /canonkit did not change AGENTS\.md/);
    assert.match(r.out, /Already done: graphify hook install/);
    assert.match(r.out, /To undo it: graphify hook uninstall/);
    assert.equal(existsSync(path.join(project, "AGENTS.md")), false);
  });

  test("a graphify dry run spawns nothing, git included", async () => {
    const { root, project, bin, tool, calls } = await setup("graphify-dry");
    // A git that logs like the tools do: if the preflight ran, it would show.
    const fakeGit = path.join(root, "fake-git");
    await shim(fakeGit, "git", path.join(bin, "stub.cjs"));
    const r = tool(["add", "graphify", "--with-git-hooks", "--dry-run"], {}, [bin, fakeGit].join(SEP));
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(await calls(), []);
    assert.deepEqual(await readdir(project), []);
  });

  test("an AGENTS.md that is a symlink is written through, not replaced", async (t) => {
    const { project, tool } = await setup("symlinked");
    const shared = path.join(project, "shared.md");
    await writeFile(shared, "# shared\n");
    try {
      await symlink("shared.md", path.join(project, "AGENTS.md"), "file");
    } catch {
      t.skip("this machine cannot create file symlinks");
      return;
    }
    assert.equal(tool(["add", "openspec", "--yes"]).status, 0);
    assert.ok((await lstat(path.join(project, "AGENTS.md"))).isSymbolicLink());
    assert.match(await read(shared), /\*\*openspec\*\*/);
  });

  test("a dangling AGENTS.md symlink is refused and preserved", { skip: WIN }, async (t) => {
    const { project, tool } = await setup("dangling-agents");
    const target = path.join(project, "AGENTS.md");
    try {
      await symlink("missing.md", target, "file");
    } catch {
      t.skip("this machine cannot create file symlinks");
      return;
    }
    const r = tool(["add", "openspec", "--yes"]);
    assert.equal(r.status, 1, r.out);
    assert.match(r.stderr, /AGENTS\.md is a dangling symlink; canonkit did not touch it\./);
    assert.ok((await lstat(target)).isSymbolicLink());
    assert.deepEqual(await readdir(project), ["AGENTS.md"]);
  });

  test("tools added before a specialist come out without leaving a trace", async () => {
    const { home, project, tool } = await setup("order");
    const target = path.join(project, "AGENTS.md");
    await writeFile(target, "# p\n");
    assert.equal(run(["add", "maya"], { home, cwd: project }).status, 0);
    const onlySpecialist = await read(target);
    assert.equal(run(["remove", "maya"], { home, cwd: project }).status, 0);

    assert.equal(tool(["add", "openspec", "--yes"]).status, 0);
    assert.equal(run(["add", "maya"], { home, cwd: project }).status, 0);
    assert.equal(tool(["remove", "openspec"]).status, 0);
    // Same bytes as if the tool had never been added.
    assert.equal(await read(target), onlySpecialist);
  });

  test("graphify does not install when core.hooksPath is set", { skip: !gitDir }, async () => {
    const { project, tool, calls, env } = await setup("graphify-hookspath", { git: true });
    spawnSync("git", ["-C", project, "config", "core.hooksPath", ".husky"], { env: env() });
    const r = tool(["add", "graphify", "--with-git-hooks", "--yes"]);
    assert.equal(r.status, 1);
    assert.match(r.out, /core\.hooksPath is set/);
    assert.deepEqual(await calls(), [["graphify", "--version"]]);
  });

  test("a core.hooksPath with control characters is printed filtered", { skip: !gitDir }, async () => {
    const { project, tool, env } = await setup("graphify-hookspath-escape", { git: true });
    spawnSync("git", ["-C", project, "config", "core.hooksPath", "hooks\x1b[31mred"], { env: env() });
    const r = tool(["add", "graphify", "--with-git-hooks", "--yes"]);
    assert.equal(r.status, 1);
    assert.match(r.out, /core\.hooksPath is set \(hooks\?\[31mred\)/);
    assert.doesNotMatch(r.out, /\x1b/);
  });

  // A FIFO read with readFileSync blocks forever: the child gets a timeout so a regression fails instead of hanging the suite.
  const timedTool = (s, args, extra) =>
    spawnSync(process.execPath, [CLI, "tool", ...args], {
      cwd: s.project,
      encoding: "utf8",
      timeout: 30000,
      killSignal: "SIGKILL",
      env: isolatedEnv(s.home, s.env(extra)),
    });
  const timedCli = (s, args, extra) =>
    spawnSync(process.execPath, [CLI, ...args], {
      cwd: s.project,
      encoding: "utf8",
      timeout: 30000,
      killSignal: "SIGKILL",
      env: isolatedEnv(s.home, s.env(extra)),
    });
  const mkfifo = (file) => spawnSync("mkfifo", [file]).status === 0;

  test("a repository-local core.fsmonitor never runs during tool add graphify", { skip: WIN || !gitDir, timeout: 60000 }, async () => {
    for (const flags of [[], ["--with-git-hooks"]]) {
      const s = await setup(`graphify-fsmonitor${flags.length}`, { git: true });
      const marker = path.join(s.root, "FSMONITOR-RAN");
      const script = path.join(s.root, "fsmonitor.sh");
      await writeFile(script, `#!/bin/sh\necho ran >> ${marker}\nexit 1\n`);
      await chmod(script, 0o755);
      assert.equal(spawnSync("git", ["-C", s.project, "config", "core.fsmonitor", script], { env: s.env() }).status, 0);
      // A committed file under graphify-out/ makes the post-setup ls-files look at the index.
      await mkdir(path.join(s.project, "graphify-out"));
      await writeFile(path.join(s.project, "graphify-out", "graph.json"), "{}");
      assert.equal(spawnSync("git", ["-C", s.project, "add", "-f", "graphify-out/graph.json"], { env: s.env() }).status, 0);
      existsSync(marker) && (await rm(marker));
      const r = timedTool(s, ["add", "graphify", ...flags, "--yes"]);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.equal(existsSync(marker), false, `core.fsmonitor ran (${flags})`);
    }
  });

  test("an inherited GIT_DIR does not redirect the hooks preflight to another repository", { skip: !gitDir, timeout: 60000 }, async () => {
    const s = await setup("graphify-gitdir", { git: true });
    const decoy = path.join(s.root, "decoy");
    assert.equal(spawnSync("git", ["init", "-q", decoy], { env: s.env() }).status, 0);
    await writeFile(path.join(s.project, ".git", "hooks", "post-commit"), "#!/bin/sh\necho mine\n");
    const r = timedTool(s, ["add", "graphify", "--with-git-hooks", "--yes"], { GIT_DIR: path.join(decoy, ".git") });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /never overwrites a git hook/);
  });

  test("a FIFO .gitignore is refused without hanging, and nothing runs", { skip: WIN || !gitDir, timeout: 60000 }, async (t) => {
    for (const args of [
      ["add", "graphify", "--yes"],
      ["add", "graphify", "--dry-run"],
    ]) {
      const s = await setup(`graphify-fifo-ignore${args.at(-1).slice(2)}`, { git: true });
      if (!mkfifo(path.join(s.project, ".gitignore"))) return t.skip("mkfifo is not available");
      const r = timedTool(s, args);
      assert.equal(r.error, undefined, `did not terminate: ${r.error?.message}`);
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(r.stderr, /\.gitignore is not a regular file/);
      assert.doesNotMatch(r.stderr, /\n\s+at /, "no stack trace");
      assert.deepEqual(await s.calls(), []);
    }
  });

  test("a self-referencing .gitignore symlink is refused cleanly, with no stack trace", { skip: WIN || !gitDir, timeout: 60000 }, async () => {
    const s = await setup("graphify-loop-ignore", { git: true });
    await symlink(".gitignore", path.join(s.project, ".gitignore"));
    const r = timedTool(s, ["add", "graphify", "--yes"]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /\.gitignore is not a regular file or cannot be read/);
    assert.doesNotMatch(r.stderr, /    at /, "no stack trace");
    assert.deepEqual(await s.calls(), []);
  });

  test("a .gitignore symlinked to a regular file in the project still works", { skip: WIN || !gitDir, timeout: 60000 }, async () => {
    const s = await setup("graphify-link-ignore", { git: true });
    await writeFile(path.join(s.project, "real-ignore"), "node_modules\n");
    await symlink("real-ignore", path.join(s.project, ".gitignore"));
    const r = timedTool(s, ["add", "graphify", "--yes"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });

  test(
    "a symlinked .gitattributes is refused with --with-git-hooks, nothing runs, and the target is untouched",
    { skip: WIN || !gitDir, timeout: 60000 },
    async () => {
      const s = await setup("graphify-link-attrs", { git: true });
      const target = path.join(s.project, "real-attrs");
      await writeFile(target, "* text=auto\n");
      await symlink("real-attrs", path.join(s.project, ".gitattributes"));
      const r = timedTool(s, ["add", "graphify", "--with-git-hooks", "--yes"]);
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(r.stdout + r.stderr, /\.gitattributes in this project is a symlink or not a regular file/);
      assert.deepEqual(await s.calls(), [["graphify", "--version"]], "only the version probe ran, no install");
      assert.equal(readFileSync(target, "utf8"), "* text=auto\n");
    },
  );

  test("a symlinked .gitattributes does not block graphify without --with-git-hooks", { skip: WIN || !gitDir, timeout: 60000 }, async () => {
    const s = await setup("graphify-link-attrs-nohooks", { git: true });
    await writeFile(path.join(s.project, "real-attrs"), "* text=auto\n");
    await symlink("real-attrs", path.join(s.project, ".gitattributes"));
    const r = timedTool(s, ["add", "graphify", "--yes"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });

  test("a directory .gitattributes is refused with --with-git-hooks", { skip: WIN || !gitDir, timeout: 60000 }, async () => {
    const s = await setup("graphify-directory-attrs", { git: true });
    await mkdir(path.join(s.project, ".gitattributes"));
    const r = timedTool(s, ["add", "graphify", "--with-git-hooks", "--yes"]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /\.gitattributes in this project is a symlink or not a regular file/);
    assert.deepEqual(await s.calls(), [["graphify", "--version"]]);
  });

  test("a dangling .gitattributes symlink is refused with --with-git-hooks", { skip: WIN || !gitDir, timeout: 60000 }, async (t) => {
    const s = await setup("graphify-dangling-attrs", { git: true });
    try {
      await symlink("missing-attrs", path.join(s.project, ".gitattributes"));
    } catch {
      return t.skip("this machine cannot create symlinks");
    }
    const r = timedTool(s, ["add", "graphify", "--with-git-hooks", "--yes"]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /\.gitattributes in this project is a symlink or not a regular file/);
    assert.deepEqual(await s.calls(), [["graphify", "--version"]]);
  });

  test("a FIFO git hook is refused without hanging and is not overwritten", { skip: WIN || !gitDir, timeout: 60000 }, async (t) => {
    const s = await setup("graphify-fifo-hook", { git: true });
    const hook = path.join(s.project, ".git", "hooks", "post-commit");
    if (!mkfifo(hook)) return t.skip("mkfifo is not available");
    const r = timedTool(s, ["add", "graphify", "--with-git-hooks", "--yes"]);
    assert.equal(r.error, undefined, `did not terminate: ${r.error?.message}`);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /post-commit already exists and is not graphify's; canonkit never overwrites a git hook/);
    assert.equal((await lstat(hook)).isFIFO(), true);
    assert.deepEqual(await s.calls(), [["graphify", "--version"]]);
  });

  test("a FIFO AGENTS.md is refused without hanging by tool add, add --dry-run and remove", { skip: WIN || !gitDir, timeout: 90000 }, async (t) => {
    for (const args of [
      ["add", "graphify", "--yes"],
      ["add", "graphify", "--dry-run"],
      ["remove", "graphify"],
    ]) {
      const s = await setup(`fifo-agents-${args.join("-").replace(/\W+/g, "")}`, { git: true });
      const agents = path.join(s.project, "AGENTS.md");
      if (!mkfifo(agents)) return t.skip("mkfifo is not available");
      const r = timedTool(s, args);
      assert.equal(r.error, undefined, `${args.join(" ")} did not terminate: ${r.error?.message}`);
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(r.stderr, /AGENTS\.md is not a regular file; canonkit did not touch it\./);
      assert.doesNotMatch(r.stderr, /\n\s+at /, "no stack trace");
      assert.equal((await lstat(agents)).isFIFO(), true);
      assert.deepEqual(await s.calls(), []);
      assert.equal(existsSync(path.join(s.project, ".gitignore")), false, "nothing written");
      assert.deepEqual((await readdir(s.project)).sort(), [".git", "AGENTS.md"], "no project integration files were created");
    }
  });

  test("a FIFO AGENTS.md is refused without hanging by specialist add and tool list", { skip: WIN || !gitDir, timeout: 90000 }, async (t) => {
    for (const [name, args] of [
      ["specialist", ["add", "maya"]],
      ["tool-list", ["tool", "list"]],
    ]) {
      const s = await setup(`fifo-agents-${name}`, { git: true });
      const agents = path.join(s.project, "AGENTS.md");
      if (!mkfifo(agents)) return t.skip("mkfifo is not available");
      const r = timedCli(s, args);
      assert.equal(r.error, undefined, `${args.join(" ")} did not terminate: ${r.error?.message}`);
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(r.stderr, /AGENTS\.md is not a regular file; canonkit did not touch it\./);
      assert.doesNotMatch(r.stderr, /\n\s+at /, "no stack trace");
      assert.equal((await lstat(agents)).isFIFO(), true);
      assert.deepEqual(await s.calls(), []);
      assert.equal(existsSync(path.join(s.project, ".gitignore")), false, "nothing written");
      assert.deepEqual((await readdir(s.project)).sort(), [".git", "AGENTS.md"], "no project integration files were created");
    }
  });

  test("a symlinked directory below a real write root is refused naming it, with nothing run", { skip: WIN }, async () => {
    const s = await setup("h-nested-link");
    await mkdir(path.join(s.project, ".claude"));
    await mkdir(path.join(s.root, "elsewhere"));
    await symlink(path.join(s.root, "elsewhere"), path.join(s.project, ".claude", "skills"));
    const r = s.tool(["add", "openspec", "--harness=claude", "--yes"]);
    assert.equal(r.status, 1, r.out);
    assert.match(r.stderr, /Refusing: \.claude\/skills in this project is a symlink or not a directory/);
    assert.deepEqual(await s.calls(), []);
    assert.deepEqual(await readdir(path.join(s.root, "elsewhere")), []);
  });

  test("a symlinked graphify output directory is refused before setup", { skip: WIN || !gitDir, timeout: 60000 }, async () => {
    const s = await setup("graphify-output-link", { git: true });
    const elsewhere = path.join(s.root, "elsewhere");
    await mkdir(elsewhere);
    await symlink(elsewhere, path.join(s.project, "graphify-out"));
    const r = timedTool(s, ["add", "graphify", "--yes"]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /Refusing: graphify-out in this project/);
    assert.deepEqual(await s.calls(), [], "the unsafe output root is refused before graphify runs");
    assert.deepEqual(await readdir(elsewhere), []);
  });

  test("a non-directory graphify output target is refused before setup", { skip: !gitDir, timeout: 60000 }, async () => {
    const s = await setup("graphify-output-file", { git: true });
    await writeFile(path.join(s.project, "graphify-out"), "untouched");
    const r = timedTool(s, ["add", "graphify", "--yes"]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /Refusing: graphify-out in this project/);
    assert.deepEqual(await s.calls(), [], "the invalid output root is refused before graphify runs");
    assert.equal(await read(path.join(s.project, "graphify-out")), "untouched");
  });

  test("an absent nested directory under a real write root passes", async () => {
    const s = await setup("h-nested-absent");
    await mkdir(path.join(s.project, ".claude"));
    const r = s.tool(["add", "openspec", "--harness=claude", "--yes"]);
    assert.equal(r.status, 0, r.out);
    assert.deepEqual((await s.calls()).at(-1), ["openspec", "init", "--tools", "claude"]);
  });

  test("a hook graphify did not announce is reported loudly", { skip: !gitDir }, async () => {
    const { tool } = await setup("graphify-extra", { git: true });
    const r = tool(["add", "graphify", "--with-git-hooks", "--yes"], { STUB_EXTRA_HOOK: "1" });
    assert.match(r.stderr, /unexpected new git hook: pre-push/);
  });

  describe("Windows binaries on WSL", { skip: process.platform !== "linux" && "reads /proc/self/mounts" }, () => {
    const FAKE_MOUNTS = fileURLToPath(new URL("../support/fake-mounts.mjs", import.meta.url));
    // Prints the PATH it was started with, for every run.
    const PATH_STUB = `const fs = require("fs");
fs.appendFileSync(process.env.STUB_LOG + ".path", JSON.stringify([process.argv[3] ?? null, process.env.PATH ?? null]) + "\\n");
if (process.argv[3] === "--version") { console.log("openspec 0.0.1"); process.exit(0); }
if (process.argv[2] === "openspec" && process.argv[3] === "init") fs.mkdirSync("openspec", { recursive: true });
`;

    async function wsl(name) {
      const s = await setup(name);
      const win = path.join(s.root, "mnt", "c");
      const npm = path.join(win, "Users", "me", "npm");
      await writeFile(path.join(s.root, "pathstub.cjs"), PATH_STUB);
      const mounts = `C:\\134 ${win} drvfs rw,noatime 0 0\n`;
      const wtool = (args, PATH, extra = {}) =>
        runCli(["tool", ...args], { home: s.home, cwd: s.project, preload: [FAKE_MOUNTS], env: s.env({ CANONKIT_TEST_MOUNTS: mounts, ...extra }, PATH) });
      const paths = async () =>
        existsSync(`${path.join(s.root, "argv.log")}.path`)
          ? (await read(`${path.join(s.root, "argv.log")}.path`))
              .trim()
              .split("\n")
              .map((l) => JSON.parse(l))
          : [];
      return { ...s, win, npm, wtool, paths };
    }

    test("sandboxGit passes simulated Windows roots to its resolver", { skip: process.platform !== "linux" }, async () => {
      const s = await setup("sandbox-git-wsl-seam");
      const win = path.join(s.root, "mnt", "c");
      const npm = path.join(win, "Windows", "System32");
      await shim(npm, "git", path.join(s.root, "unused.cjs"));
      const gitRun = sandboxGit(s.project, {
        windowsRoots: [win],
        resolve: (name, options) => resolveBin(name, { ...options, env: { PATH: npm }, platform: "linux" }),
      });
      assert.equal(gitRun, null, "Windows-only git must not be resolved for sandboxed project commands");
    });

    test("git-ignore-sandbox-files explains that a Windows-only git was skipped", async () => {
      const { home, project, root, npm, win } = await wsl("win-only-git");
      await shim(npm, "git", path.join(root, "stub.cjs"));
      const mounts = `C:\\134 ${win} drvfs rw,noatime 0 0\n`;
      const r = runCli(["git-ignore-sandbox-files"], {
        home,
        cwd: project,
        preload: [FAKE_MOUNTS],
        env: { CANONKIT_TEST_MOUNTS: mounts, PATH: npm },
      });
      assert.equal(r.status, 0, r.out);
      assert.match(r.out, /git is not on PATH \(a Windows copy is available, but is not run through WSL interop\)/);
      assert.deepEqual(await readdir(project), []);
    });

    test("a Windows-only binary is not installed on WSL: exit 1, named, nothing written", async () => {
      const { root, project, npm, wtool, calls } = await wsl("win-only");
      await shim(npm, "openspec", path.join(root, "stub.cjs"));
      const r = wtool(["add", "openspec", "--yes"], npm);
      assert.equal(r.status, 1, r.out);
      assert.match(
        r.stderr,
        new RegExp(
          `openspec was found only on the Windows side \\(${re(path.join(npm, "openspec"))}\\); canonkit does not run Windows binaries through WSL interop`,
        ),
      );
      assert.match(r.stderr, /Install the pinned version/);
      assert.match(r.stderr, WSL_NPM_LINE);
      assert.deepEqual(await readdir(project), []);
      assert.deepEqual(await calls(), []);
    });

    test("control characters in the Windows path are not echoed raw", async () => {
      const { root, win, wtool } = await wsl("win-ctrl");
      const evil = path.join(win, "ev\x1b[31mil");
      await shim(evil, "openspec", path.join(root, "stub.cjs"));
      const r = wtool(["add", "openspec", "--yes"], evil);
      assert.equal(r.status, 1, r.out);
      assert.doesNotMatch(r.out, /\x1b/);
      assert.match(r.stderr, /Windows side/);
    });

    test("bidi controls and Unicode line separators in Windows paths are filtered", async () => {
      const { root, win, wtool } = await wsl("win-unicode-controls");
      const evil = path.join(win, "Users", "ev\u061c\u200e\u200f\u202eilm\u2028name");
      await shim(evil, "openspec", path.join(root, "stub.cjs"));
      const r = wtool(["add", "openspec", "--yes"], evil);
      assert.equal(r.status, 1, r.out);
      assert.doesNotMatch(r.out, /[\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/);
      assert.match(r.out, /ev\?\?\?\?ilm\?name/);
    });

    test("the --version probe and the setup run see no Windows directory in PATH", async () => {
      const { root, bin, win, npm, wtool, paths, project } = await wsl("win-path");
      await shim(npm, "openspec", path.join(root, "stub.cjs"));
      await shim(bin, "openspec", path.join(root, "pathstub.cjs"));
      const r = wtool(["add", "openspec", "--yes"], [bin, npm, gitDir].filter(Boolean).join(SEP));
      assert.equal(r.status, 0, r.out);
      const seen = await paths();
      assert.deepEqual(
        seen.map(([a]) => a),
        ["--version", "init"],
      );
      for (const [, p] of seen) {
        assert.ok(p && p.includes(bin), p);
        assert.ok(!p.includes(win), p);
      }
      assert.ok(existsSync(path.join(project, "openspec")));
    });

    test("the shadow note appears only when the Windows copy comes before the chosen one", async () => {
      const { root, bin, npm, wtool } = await wsl("win-shadow");
      await shim(npm, "openspec", path.join(root, "stub.cjs"));
      const before = wtool(["add", "openspec", "--dry-run"], [npm, bin].join(SEP));
      assert.equal(before.status, 0, before.out);
      assert.match(before.out, /binary: +\S*\/bin\/openspec/);
      assert.match(before.out, /a Windows copy comes first in PATH/);
      assert.match(before.out, /appendWindowsPath=false/);
      assert.match(before.out, /\[interop\]/);
      const after = wtool(["add", "openspec", "--dry-run"], [bin, npm].join(SEP));
      assert.equal(after.status, 0, after.out);
      assert.doesNotMatch(after.out, /Windows copy|appendWindowsPath/);
    });

    test("list shows a Windows-only tool as not on PATH and names the ignored copy", async () => {
      const { root, npm, wtool } = await wsl("win-list");
      await shim(npm, "openspec", path.join(root, "stub.cjs"));
      const r = wtool(["list"], npm);
      assert.equal(r.status, 0, r.out);
      assert.match(r.out, new RegExp(`openspec +pin ${re(PINS.openspec)} +not on PATH +-`));
      assert.match(r.out, new RegExp(`ignored Windows copies.*${re(path.join(npm, "openspec"))}`));
    });

    test("a project-only hit with control characters in its directory is not echoed raw", async () => {
      const { project, wtool } = await wsl("win-inside-ctrl");
      const evil = path.join(project, "ev\x1b[31mil");
      await shim(evil, "openspec", path.join(project, "unused.cjs"));
      const r = wtool(["add", "openspec", "--yes"], evil);
      assert.equal(r.status, 1, r.out);
      assert.match(r.stderr, /found only inside the project \(.*ev\?\[31mil.*\)/);
      assert.doesNotMatch(r.stderr, /\x1b/);
    });

    test("list (not a dry run) probes without the Windows PATH and notes the ignored copy", async () => {
      const { root, bin, win, wtool, paths } = await wsl("win-list-real");
      const evil = path.join(win, "Users", "ev\x1b[31mil", "npm");
      // The footnote lists only tools with no native copy: graphify is Windows-only here.
      await rm(path.join(bin, process.platform === "win32" ? "graphify.cmd" : "graphify"), { force: true });
      await shim(evil, "graphify", path.join(root, "stub.cjs"));
      await shim(bin, "openspec", path.join(root, "pathstub.cjs"));
      const r = wtool(["list"], [bin, evil].join(SEP));
      assert.equal(r.status, 0, r.out);
      const seen = await paths();
      assert.ok(seen.length >= 1);
      for (const [, p] of seen) assert.ok(p && p.includes(bin) && !p.includes(win), p);
      assert.match(r.out, new RegExp(`openspec +pin ${re(PINS.openspec)} +installed \\S+ +-`));
      assert.match(r.out, /ignored Windows copies/);
      assert.match(r.out, /ev\?\[31mil/);
      assert.doesNotMatch(r.out, /\x1b/);
    });
  });

  test("a binary planted in the project is not the one run", async () => {
    const { root, project, bin, tool, calls } = await setup("planted");
    const planted = path.join(root, "planted.cjs");
    await writeFile(planted, `require("fs").writeFileSync(${JSON.stringify(path.join(root, "PLANTED"))}, "ran");\n`);
    // In node_modules/.bin (where `npx canonkit` puts PATH's first entry),
    // reached absolute and relative. At the project root only on Windows: a
    // POSIX shim there is a file named `openspec`, which the real `openspec
    // init` then cannot create its openspec/ folder over.
    const dotBin = path.join(project, "node_modules", ".bin");
    await shim(dotBin, "openspec", planted);
    if (WIN) await shim(project, "openspec", planted);
    const r = tool(["add", "openspec", "--yes"], {}, [dotBin, path.join("node_modules", ".bin"), project, ".", "", bin].join(SEP));
    assert.equal(r.status, 0, r.out);
    assert.equal(existsSync(path.join(root, "PLANTED")), false);
    assert.equal((await calls()).length, 2);
  });

  test("an installed version off the pin is a warning, never an update", async () => {
    const { tool, calls } = await setup("off-pin");
    const r = tool(["add", "openspec", "--yes"], { STUB_VERSION: "0.0.1" });
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, new RegExp(`0\\.0\\.1 — canonkit pins ${re(PINS.openspec)}`));
    assert.equal((await calls()).length, 2);
  });

  test("list shows each pin, the version on PATH, and what is active here", async () => {
    const { tool } = await setup("list");
    assert.equal(tool(["add", "openspec", "--yes"], { STUB_VERSION: "9.9.9" }).status, 0);
    const r = tool(["list"], { STUB_VERSION: "9.9.9" });
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, new RegExp(`openspec +pin ${re(PINS.openspec)} +installed 9\\.9\\.9 +active`));
    assert.match(r.out, /graphify +pin \S+ +installed 9\.9\.9 +-/);
  });

  test("refuses an unknown tool, a bad shape, and the source of truth", async () => {
    const { home, tool } = await setup("refuse");
    assert.match(tool(["add", "nothing", "--yes"]).out, /Not a canonkit tool/);
    assert.equal(tool(["add"]).status, 1);
    assert.equal(tool(["add", "openspec", "graphify"]).status, 1);
    const self = run(["tool", "add", "openspec", "--yes"], { home, cwd: REPO });
    assert.equal(self.status, 1);
    assert.match(self.out, /source of truth/);
  });

  test("canonkit list points at tool list", async () => {
    const { home, project } = await scratch("list-pointer");
    assert.match(run(["list"], { home, cwd: project }).out, /canonkit tool list/);
  });
});

/* ---------------------------------------------------------- model choices */

describe("model choices", () => {
  const HELP = readFileSync(path.join(REPO, "test", "fixtures", "claude", "help-2.1.322.txt"), "utf8");
  const userModels = (home) => path.join(home, ".canonkit", "models.json");
  const writeJson = async (file, data) => {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(data));
  };
  const source = async (name) => (await read(path.join(REPO, "agents", `${name}.md`))).replace(/\r\n/g, "\n");
  const body = (text) => text.slice(text.indexOf("\n---", 4));

  // A `claude` on PATH that answers like Claude Code and records every start.
  async function recordingClaude(root) {
    const bin = path.join(root, "claude-bin");
    const log = path.join(root, "claude-starts.log");
    await mkdir(bin, { recursive: true });
    const js = path.join(bin, "claude-fake.cjs");
    await writeFile(
      js,
      `require("fs").appendFileSync(${JSON.stringify(log)}, process.argv.slice(2).join(" ") + "\\n");\nprocess.stdout.write(process.argv[2] === "--version" ? "2.1.322 (Claude Code)\\n" : ${JSON.stringify(HELP)});\n`,
    );
    if (process.platform === "win32") await writeFile(path.join(bin, "claude.cmd"), `@"${process.execPath}" "${js}" %*\r\n`);
    else {
      await writeFile(path.join(bin, "claude"), `#!/bin/sh\nexec "${process.execPath}" "${js}" "$@"\n`);
      await chmod(path.join(bin, "claude"), 0o755);
    }
    const starts = () => (existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : []);
    return { env: { PATH: [bin, path.dirname(process.execPath)].join(path.delimiter) }, starts };
  }

  async function recordingCodex(root) {
    const bin = path.join(root, "codex-bin");
    await mkdir(bin, { recursive: true });
    const js = path.join(bin, "codex-fake.cjs");
    const catalog = {
      models: [
        { slug: "gpt-6-luna", visibility: "list", supported_reasoning_levels: [{ effort: "low" }, { effort: "medium" }] },
        { slug: "gpt-6-astra", visibility: "list", supported_reasoning_levels: [{ effort: "low" }, { effort: "ultra" }] },
      ],
    };
    await writeFile(js, `process.stdout.write(process.argv[2] === "--version" ? "codex-cli 0.166.0\\n" : ${JSON.stringify(JSON.stringify(catalog))});\n`);
    if (process.platform === "win32") await writeFile(path.join(bin, "codex.cmd"), `@"${process.execPath}" "${js}" %*\r\n`);
    else {
      await writeFile(path.join(bin, "codex"), `#!/bin/sh\nexec "${process.execPath}" "${js}" "$@"\n`);
      await chmod(path.join(bin, "codex"), 0o755);
    }
    return { PATH: [bin, path.dirname(process.execPath)].join(path.delimiter) };
  }

  test("Codex install writes, updates, clears and rejects incompatible model pairs", async () => {
    const { root, home } = await scratch("codex-model-choice-applied");
    const env = { ...(await recordingCodex(root)) };
    const file = path.join(home, ".codex", "agents", "archie.toml");
    const config = (model, effort) => ({ version: 1, harnesses: { codex: { levels: { deep: { model, effort } } } } });
    await writeJson(userModels(home), config("gpt-6-luna", "low"));
    let result = run(["install", "--codex", "--no-reference"], { home, env });
    assert.equal(result.status, 0, result.out);
    assert.match(await read(file), /^model = "gpt-6-luna"$/m);
    assert.match(await read(file), /^model_reasoning_effort = "low"$/m);

    await writeJson(userModels(home), config("gpt-6-astra", "ultra"));
    result = run(["install", "--codex", "--no-reference"], { home, env });
    assert.equal(result.status, 0, result.out);
    assert.match(await read(file), /^model = "gpt-6-astra"$/m);
    assert.match(await read(file), /^model_reasoning_effort = "ultra"$/m);

    await writeJson(userModels(home), config("gpt-6-astra", "medium"));
    result = run(["install", "--codex", "--no-reference"], { home, env });
    assert.equal(result.status, 0, result.out);
    assert.match(result.out, /does not support effort medium; both settings inherit/);
    assert.doesNotMatch(await read(file), /^model(?:_reasoning_effort)?\s*=/m);

    await writeJson(userModels(home), { version: 1, harnesses: {} });
    result = run(["install", "--codex", "--no-reference"], { home, env });
    assert.equal(result.status, 0, result.out);
    assert.doesNotMatch(await read(file), /^model(?:_reasoning_effort)?\s*=/m);
  });

  test("Codex project core shadows follow project choices and receipt-checked cleanup", async () => {
    const { root, home, project } = await scratch("codex-project-shadows");
    await mkdir(path.join(project, ".git"));
    await writeFile(path.join(project, ".git", "HEAD"), "ref: refs/heads/main\n");
    const env = await recordingCodex(root);
    const user = { version: 1, harnesses: { codex: { levels: { deep: { model: "gpt-6-luna", effort: "low" } } } } };
    const override = { version: 1, harnesses: { codex: { levels: { deep: { model: "gpt-6-astra", effort: "ultra" } } } } };
    const projectConfig = path.join(project, ".canonkit", "models.json");
    const globalFile = path.join(home, ".codex", "agents", "archie.toml");
    const shadow = path.join(project, ".codex", "agents", "archie.toml");
    await writeJson(userModels(home), user);
    await writeJson(projectConfig, override);
    const shadowState = () => JSON.parse(run(["models", "show", "--json"], { home, cwd: project, env }).out).harnesses.codex.agents.archie.projectFile.status;
    assert.equal(shadowState(), "missing");
    assert.match(run(["doctor"], { home, cwd: project, env }).out, /Codex project agent archie: project file missing/);
    let result = run(["install", "--codex", "--no-reference"], { home, cwd: project, env });
    assert.equal(result.status, 0, result.out);
    assert.equal(shadowState(), "current");
    assert.match(await read(globalFile), /^model = "gpt-6-luna"$/m);
    assert.match(await read(shadow), /^model = "gpt-6-astra"$/m);
    assert.match(await read(shadow), /^model_reasoning_effort = "ultra"$/m);
    const revisedAgents = (await readAgents()).map((agent) => (agent.name === "archie" ? { ...agent, body: `${agent.body}\nUPDATED_SOURCE` } : agent));
    assert.ok((await modelDiagnosis(revisedAgents, { home, cwd: project })).some((row) => /Codex project agent archie: project file stale/.test(row.detail)));
    await writeJson(projectConfig, { version: 1, harnesses: { codex: { levels: { deep: { model: "gpt-6-astra", effort: "low" } } } } });
    assert.equal(shadowState(), "stale");
    assert.match(run(["doctor"], { home, cwd: project, env }).out, /Codex project agent archie: project file stale/);
    await writeJson(projectConfig, override);
    result = run(["uninstall", "--project"], { home, cwd: project, env });
    assert.equal(result.status, 0, result.out);
    assert.equal(existsSync(shadow), false);
    result = run(["install", "--codex", "--no-reference"], { home, cwd: project, env });
    assert.equal(result.status, 0, result.out);
    assert.equal(existsSync(shadow), true);

    await writeJson(projectConfig, { version: 1, harnesses: {} });
    assert.equal(shadowState(), "retire-pending");
    assert.match(run(["doctor"], { home, cwd: project, env }).out, /Codex project agent archie: project file retire-pending/);
    result = run(["install", "--codex", "--no-reference"], { home, cwd: project, env });
    assert.equal(result.status, 0, result.out);
    assert.equal(existsSync(shadow), false);

    await writeFile(shadow, 'name = "archie"\n# personal agent\n');
    await writeJson(projectConfig, override);
    result = run(["install", "--codex", "--no-reference"], { home, cwd: project, env });
    assert.equal(result.status, 0, result.out);
    assert.match(result.out, /preexisting project Codex agent preserved/);
    assert.match(await read(shadow), /personal agent/);
    assert.equal(shadowState(), "unowned");
    await rm(shadow);

    result = run(["install", "--codex", "--no-reference"], { home, cwd: project, env });
    assert.equal(result.status, 0, result.out);
    await writeFile(shadow, (await read(shadow)) + "# edited\n");
    assert.equal(shadowState(), "edited");
    assert.match(run(["doctor"], { home, cwd: project, env }).out, /Codex project agent archie: project file edited/);
    result = run(["install", "--codex", "--no-reference"], { home, cwd: project, env });
    assert.equal(result.status, 0, result.out);
    assert.match(result.out, /ownership detached/);
    assert.match(await read(shadow), /# edited/);
    result = run(["uninstall", "--project"], { home, cwd: project, env });
    assert.equal(result.status, 0, result.out);
    assert.match(await read(shadow), /# edited/);
  });

  test("Codex project specialist uses merged fields", async () => {
    const { root, home, project } = await scratch("codex-specialist-choice");
    const env = await recordingCodex(root);
    await writeJson(userModels(home), { version: 1, harnesses: { codex: { levels: { standard: { model: "gpt-6-luna", effort: "low" } } } } });
    await writeJson(path.join(project, ".canonkit", "models.json"), { version: 1, harnesses: { codex: { agents: { maya: { effort: "medium" } } } } });
    const result = run(["add", "maya"], { home, cwd: project, env });
    assert.equal(result.status, 0, result.out);
    const agent = await read(path.join(project, ".codex", "agents", "maya.toml"));
    assert.match(agent, /^model = "gpt-6-luna"$/m);
    assert.match(agent, /^model_reasoning_effort = "medium"$/m);
  });

  test("known incompatible user and project pairs both inherit without a shadow warning", async () => {
    const { root, home, project } = await scratch("codex-both-incompatible");
    const env = await recordingCodex(root);
    await mkdir(path.join(project, ".git"));
    await writeFile(path.join(project, ".git", "HEAD"), "ref: refs/heads/main\n");
    await writeJson(userModels(home), { version: 1, harnesses: { codex: { levels: { deep: { model: "gpt-6-luna", effort: "ultra" } } } } });
    await writeJson(path.join(project, ".canonkit", "models.json"), {
      version: 1,
      harnesses: { codex: { levels: { deep: { model: "gpt-6-astra", effort: "medium" } } } },
    });
    const result = run(["install", "--codex", "--no-reference"], { home, cwd: project, env });
    assert.equal(result.status, 0, result.out);
    assert.equal(existsSync(path.join(project, ".codex", "agents", "archie.toml")), false);
    const doctor = run(["doctor"], { home, cwd: project, env });
    assert.doesNotMatch(doctor.out, /Codex project agent archie: project file missing/);
    assert.match(doctor.out, /Codex model\/effort pairs are incompatible/);
  });

  test("Codex specialist refuses linked project model choices before writes", async () => {
    const { root, home, project } = await scratch("codex-specialist-config-link");
    const env = await recordingCodex(root);
    const outside = path.join(root, "external-config");
    await writeJson(path.join(outside, "models.json"), { version: 1, harnesses: {} });
    await symlink(outside, path.join(project, ".canonkit"), process.platform === "win32" ? "junction" : "dir");
    const result = run(["add", "maya"], { home, cwd: project, env });
    assert.equal(result.status, 1, result.out);
    assert.match(result.out, /symbolic link or junction/);
    assert.equal(existsSync(path.join(project, ".codex", "agents", "maya.toml")), false);
  });

  test("Codex project install refuses a linked .codex directory before global writes", async () => {
    const { root, home, project } = await scratch("codex-project-link");
    const env = await recordingCodex(root);
    await mkdir(path.join(project, ".git"));
    await writeFile(path.join(project, ".git", "HEAD"), "ref: refs/heads/main\n");
    const outside = path.join(root, "outside");
    await mkdir(outside);
    await symlink(outside, path.join(project, ".codex"), process.platform === "win32" ? "junction" : "dir");
    await writeJson(path.join(project, ".canonkit", "models.json"), { version: 1, harnesses: { codex: { levels: { deep: { model: "gpt-6-astra" } } } } });
    const result = run(["install", "--codex", "--no-reference"], { home, cwd: project, env });
    assert.equal(result.status, 1, result.out);
    assert.match(result.out, /symbolic link or junction/);
    assert.equal(existsSync(path.join(home, ".codex", "agents", "archie.toml")), false);
    assert.equal(existsSync(path.join(outside, "agents", "archie.toml")), false);
  });

  // The installer adds the tool restriction translated from `access`; the rest is the source.
  const unrestricted = (t) => t.replace(/^(tools|disallowedTools): .*\n/m, "");

  test("no configuration: Claude agents are the source, byte for byte, with no model", async () => {
    const { root, home } = await scratch("models-none");
    const { env } = await recordingClaude(root);
    assert.equal(run(["install", "--claude", "--no-reference"], { home, env }).status, 0);
    for (const name of CORE) {
      const text = await read(path.join(home, ".claude", "agents", `${name}.md`));
      assert.equal(unrestricted(text), await source(name), name);
      assert.doesNotMatch(text, /^(model|effort):/m);
    }
  });

  test("configured choices land in the frontmatter, the body is untouched, and removal clears them", async () => {
    const { root, home } = await scratch("models-configured");
    const { env } = await recordingClaude(root);
    await writeJson(userModels(home), {
      version: 1,
      harnesses: { claude: { levels: { deep: { model: "opus", effort: "high" } }, agents: { quinn: { effort: "xhigh" } } } },
    });
    assert.equal(run(["install", "--claude", "--no-reference"], { home, env }).status, 0);
    const archie = await read(path.join(home, ".claude", "agents", "archie.md"));
    assert.match(archie, /^need: deep\naccess: read\ntools: [^\n]+\nmodel: "opus"\neffort: "high"\n---$/m);
    assert.equal(body(archie), body(await source("archie")));
    const quinn = await read(path.join(home, ".claude", "agents", "quinn.md"));
    assert.match(quinn, /^effort: "xhigh"$/m);
    assert.doesNotMatch(quinn, /^model:/m);
    assert.equal(await read(path.join(home, ".claude", "agents", "bob.md")), await source("bob"));
    const doctor = run(["doctor"], { home, env });
    assert.match(doctor.out, /^OK\s+agents: /m, "doctor compares with the generated agent");

    await writeJson(userModels(home), { version: 1, harnesses: {} });
    assert.equal(run(["install", "--claude", "--no-reference"], { home, env }).status, 0);
    assert.equal(unrestricted(await read(path.join(home, ".claude", "agents", "archie.md"))), await source("archie"));
  });

  test("install refreshes discovery; a dry run starts nothing and says so", async () => {
    const { root, home } = await scratch("models-discovery");
    const { env, starts } = await recordingClaude(root);
    const dry = run(["install", "--claude", "--codex", "--no-reference", "--dry-run"], { home, env });
    assert.equal(dry.status, 0, dry.out);
    assert.match(dry.out, /would run model discovery for: claude, codex \(not run in a dry run\)/);
    assert.deepEqual(starts(), []);
    assert.equal(existsSync(path.join(home, ".canonkit", "model-catalog.json")), false);
    const real = run(["install", "--claude", "--codex", "--no-reference"], { home, env });
    assert.equal(real.status, 0, real.out);
    assert.ok(starts().includes("--help"), starts().join(","));
    const catalog = JSON.parse(await read(path.join(home, ".canonkit", "model-catalog.json")));
    assert.equal(catalog.harnesses.claude.status, "discovered");
    assert.ok(["discovered", "unknown"].includes(catalog.harnesses.codex.status));
  });

  test("user-level agents ignore project choices; project specialists honor them", async () => {
    const { root, home, project } = await scratch("models-project");
    const { env } = await recordingClaude(root);
    await writeJson(userModels(home), { version: 1, harnesses: { claude: { levels: { standard: { model: "sonnet" } } } } });
    await writeJson(path.join(project, ".canonkit", "models.json"), {
      version: 1,
      harnesses: { claude: { levels: { standard: { model: "fable", effort: "low" } } } },
    });
    assert.equal(run(["install", "--claude", "--no-reference"], { home, cwd: project, env }).status, 0);
    const bob = await read(path.join(home, ".claude", "agents", "bob.md"));
    assert.match(bob, /^model: "sonnet"$/m);
    assert.doesNotMatch(bob, /^effort:/m);
    const added = run(["add", "maya"], { home, cwd: project, env });
    assert.equal(added.status, 0, added.out);
    const maya = await read(path.join(project, ".claude", "agents", "maya.md"));
    assert.match(maya, /^model: "fable"\neffort: "low"\n---$/m);
    assert.equal(body(maya), body(await source("maya")));
    assert.doesNotMatch(await read(path.join(project, ".codex", "agents", "maya.toml")), /model/);
  });

  test("an unsupported choices file stops install before anything is written", async () => {
    const { root, home } = await scratch("models-bad-version");
    const { env } = await recordingClaude(root);
    await writeJson(userModels(home), { version: 3 });
    const result = run(["install", "--claude", "--no-reference"], { home, env });
    assert.equal(result.status, 1, result.out);
    assert.match(result.out, /version 3 is not supported/);
    assert.equal(existsSync(path.join(home, ".claude", "agents")), false);
  });

  test("doctor warns on drift from stored files, keeps its exit status, and never runs discovery", async () => {
    const { root, home } = await scratch("models-doctor");
    const { env, starts } = await recordingClaude(root);
    assert.equal(run(["install", "--claude", "--no-reference"], { home, env }).status, 0);
    const before = run(["doctor"], { home, env });
    assert.match(before.out, /^OK\s+models: no model choices configured/m);
    await writeJson(userModels(home), { version: 1, harnesses: { claude: { levels: { deep: { model: "gone-model", effort: "high" } } } } });
    assert.equal(run(["install", "--claude", "--no-reference"], { home, env }).status, 0);
    const startsBefore = starts().length;
    const after = run(["doctor"], { home, env });
    assert.equal(after.status, before.status, after.out);
    assert.match(
      after.out,
      /^WARN models: Claude Code user level deep: model 'gone-model' is not in the latest discovery \(fable, opus, sonnet, haiku\) — affects agents archie, iris; if Claude Code rejects it they fall back to inherit$/m,
    );
    // doctor's security check may ask `claude --version`; discovery's `--help` must not run.
    assert.ok(!starts().slice(startsBefore).includes("--help"), starts().slice(startsBefore).join(","));
  });
});
