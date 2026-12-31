// `canonkit factory`: hermetic. crontab, gh and git are faked through `run`,
// the other tools through `which`; the platform is injected.
import { test } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdtemp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { factoryCommand, githubSlug, spawn } from "../bin/factory.js";
import { main } from "../bin/cli.js";

const REFRESH =
  "7 */6 * * * flock -n /tmp/futlens-refresh.lock bash $HOME/fabrica/futlens-refresh/scripts/scheduled-refresh.sh >> $HOME/fabrica/futlens-refresh.log 2>&1\n";
const BY_HAND = '0 */6 * * * cd "$HOME/fabrica" && ./run.sh --once >/dev/null 2>>"$HOME/fabrica/logs/cron.err"\n';

async function repository(dir, folder, { origin = `git@github.com:me/${folder}.git`, scripts, lockfile = !!scripts } = {}) {
  const root = path.join(dir, folder);
  await mkdir(path.join(root, ".git"), { recursive: true });
  await writeFile(path.join(root, "origin"), origin);
  if (scripts) await writeFile(path.join(root, "package.json"), JSON.stringify({ scripts }));
  if (lockfile) await writeFile(path.join(root, "package-lock.json"), "{}");
  return root;
}

async function setup(t, { crontab = null, missing = [], signedIn = true, crontabError = null, login = "me" } = {}) {
  const home = await mkdtemp(path.join(os.tmpdir(), "canonkit-factory-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const dir = path.join(home, "fabrica");
  await mkdir(dir);
  const state = { crontab, writes: 0, out: [], errors: [] };
  t.mock.method(console, "error", (message) => state.errors.push(message));
  const run = (file, args, { cwd, input } = {}) => {
    const ok = (stdout = "") => ({ status: 0, stdout, stderr: "", error: null });
    const fail = (stderr) => ({ status: 1, stdout: "", stderr, error: null });
    if (file === "gh" && args[0] === "api") return login ? ok(`${login}\n`) : fail("no network");
    if (file === "gh") return signedIn ? ok() : fail("not logged in");
    if (file === "git") return { ...ok(), stdout: state.origins.get(cwd) ?? "" };
    assert.equal(file, "crontab");
    if (args[0] === "-l") {
      if (crontabError) return fail(crontabError);
      return state.crontab === null ? fail("no crontab for someone\n") : ok(state.crontab);
    }
    // latin1 keeps the written bytes as they are.
    state.crontab = input.toString("latin1");
    state.writes++;
    return ok();
  };
  state.origins = new Map();
  const repo = async (folder, options = {}) => {
    const root = await repository(dir, folder, options);
    state.origins.set(root, await readFile(path.join(root, "origin"), "utf8"));
    return root;
  };
  const factory = (sub, options = {}) =>
    factoryCommand({ dryRun: options.dryRun === true, log: (m) => state.out.push(m) }, [sub], {
      home,
      platform: "linux",
      run,
      which: (name) => (missing.includes(name) ? null : name),
      yes: true,
      interactive: false,
      ...options,
    });
  const config = async () => JSON.parse(await readFile(path.join(dir, "config.json"), "utf8"));
  const line = () =>
    `0 */6 * * * cd "${dir.split(path.sep).join("/")}" && ./run.sh --once >/dev/null 2>>"${dir.split(path.sep).join("/")}/logs/cron.err" # canonkit-factory\n`;
  return { home, dir, state, repo, factory, config, line };
}

// Every file under the folder with its content, to show nothing changed.
async function snapshot(dir) {
  const files = {};
  for (const item of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (item.isFile()) files[path.relative(dir, path.join(item.parentPath, item.name))] = await readFile(path.join(item.parentPath, item.name), "utf8");
  }
  return files;
}

test("first install: code, config and one cron line every 6 hours", async (t) => {
  const { dir, state, repo, factory, config, line } = await setup(t);
  await repo("app");
  assert.equal(await factory("install"), 0);
  assert.equal(state.crontab, line());
  for (const file of ["run.sh", "scripts/scheduler.sh", "prompt.md"]) await stat(path.join(dir, file));
  await stat(path.join(dir, "logs"));
  if (process.platform !== "win32") assert.equal((await stat(path.join(dir, "run.sh"))).mode & 0o111, 0o111);
  const { global, projects } = await config();
  assert.equal(global.max_workers, 2);
  assert.deepEqual(Object.keys(projects), ["app"]);
});

test("other cron lines are unchanged after install and uninstall", async (t) => {
  const others = `MAILTO=""\n${REFRESH}# 0 1 * * * cd "$HOME/fabrica" && ./run.sh --once\n`;
  const { state, repo, factory, line } = await setup(t, { crontab: others });
  await repo("app");
  assert.equal(await factory("install"), 0);
  assert.equal(state.crontab, others + line());
  assert.equal(await factory("uninstall"), 0);
  assert.equal(state.crontab, others);
});

test("a line added by hand is replaced, leaving a single factory line", async (t) => {
  for (const byHand of [BY_HAND, BY_HAND.replaceAll("$HOME", "${HOME}"), "*/30 * * * * cd ~/fabrica && ./run.sh\n"]) {
    const { state, repo, factory, line } = await setup(t, { crontab: byHand + REFRESH });
    await repo("app");
    assert.equal(await factory("install"), 0);
    assert.equal(state.crontab, line() + REFRESH);
    assert.equal(await factory("install"), 0);
    assert.equal(state.crontab, line() + REFRESH);
    assert.equal(state.writes, 1);
  }
});

test("someone else's repository is added turned off; an unreadable login stops", async (t) => {
  const { state, repo, factory, config } = await setup(t);
  await repo("app", { origin: "https://github.com/Me/app" });
  await repo("theirs", { origin: "https://github.com/them/theirs" });
  assert.equal(await factory("install"), 0);
  const { projects } = await config();
  assert.equal(projects.app.enabled, true);
  assert.equal(projects.theirs.enabled, false);
  assert.match(state.out.join("\n"), /added turned off.*projects\.theirs\.enabled to true/);

  const unread = await setup(t, { login: null });
  await unread.repo("app");
  const before = await snapshot(unread.dir);
  await assert.rejects(unread.factory("install"), /signed-in gh login.*nothing was changed/);
  assert.equal(unread.state.writes, 0);
  assert.deepEqual(await snapshot(unread.dir), before);
});

test("the person's own lines that mention run.sh are not claimed", async (t) => {
  const others = [
    '0 1 * * * cd "$HOME/fabrica" && ./run.sh --report\n',
    '0 2 * * * cd "$HOME/fabrica" && ./run.sh --once && ./notify.sh\n',
    '0 3 * * * cd "$HOME/fabrica" && ./run.sh --once; rm -f x\n',
    '0 4 * * * tar czf /tmp/a.tgz "$HOME/fabrica/run.sh"\n',
    '0 5 * * * echo hi && cd "$HOME/fabrica" && ./run.sh --once\n',
  ].join("");
  const { state, repo, factory, line } = await setup(t, { crontab: others + BY_HAND });
  await repo("app");
  await factory("install");
  assert.equal(state.crontab, others + line());
  assert.ok(state.out.includes(`Cron line that will be replaced:\n  ${BY_HAND.trimEnd()}`));
  await factory("uninstall");
  assert.equal(state.crontab, others);
  assert.ok(state.out.includes(`Cron line that will be removed:\n  ${line().trimEnd()}`));
});

test("files that differ are listed before asking; README.md and tests are never copied", async (t) => {
  const { dir, state, repo, factory } = await setup(t);
  await repo("app");
  await writeFile(path.join(dir, "README.md"), "mine");
  await writeFile(path.join(dir, "run.sh"), "old");
  let shown = "";
  const prompt = async () => {
    shown = state.out.join("\n");
    return { install: false };
  };
  await factory("install", { yes: false, interactive: true, prompt });
  assert.match(shown, /will be replaced: run\.sh$/m);
  await factory("install");
  assert.equal(await readFile(path.join(dir, "README.md"), "utf8"), "mine");
  await assert.rejects(stat(path.join(dir, "tests")), { code: "ENOENT" });
});

test("crontab bytes that are not UTF-8 survive, beside a non-ASCII folder name", async (t) => {
  // latin1 strings stand for bytes here: \xe9 alone is not valid UTF-8.
  const other = "# caf\xe9\n0 1 * * * echo caf\xe9\n";
  const { home, state, factory } = await setup(t, { crontab: other });
  const dir = path.join(home, "fábrica");
  state.origins.set(await repository(dir, "app"), "git@github.com:me/app.git");
  await factory("install", { dir });
  await factory("install", { dir });
  assert.equal(state.writes, 1);
  assert.ok(state.crontab.startsWith(other));
  assert.match(Buffer.from(state.crontab.slice(other.length), "latin1").toString("utf8"), /fábrica" && \.\/run\.sh/);
  await factory("uninstall", { dir });
  assert.equal(state.crontab, other);
  const echoed = spawn(process.execPath, ["-e", "process.stdin.pipe(process.stdout)"], { input: Buffer.from(other, "latin1"), encoding: "latin1" });
  assert.equal(echoed.stdout, other);
});

test("another folder keeps its own line", async (t) => {
  const { home, state, repo, factory, line } = await setup(t, { crontab: null });
  await repo("app");
  const other = path.join(home, "other");
  state.origins.set(await repository(other, "tool"), "git@github.com:me/tool.git");
  await factory("install");
  await factory("install", { dir: other });
  assert.equal(state.crontab.split("\n").filter(Boolean).length, 2);
  await factory("uninstall", { dir: other });
  assert.equal(state.crontab, line());
});

test("a crontab that cannot be read is never written", async (t) => {
  const { dir, state, repo, factory } = await setup(t, { crontabError: "permission denied" });
  await repo("app");
  const before = await snapshot(dir);
  await assert.rejects(factory("install"), /Cannot read the crontab/);
  await assert.rejects(factory("uninstall"), /Cannot read the crontab/);
  assert.equal(state.writes, 0);
  assert.deepEqual(await snapshot(dir), before);
});

test("declined, no terminal without --yes, or a dry run: nothing changes", async (t) => {
  const { dir, state, repo, factory } = await setup(t, { crontab: REFRESH });
  await repo("app");
  const before = await snapshot(dir);
  assert.equal(await factory("install", { yes: false, interactive: true, prompt: async () => ({ install: false }) }), 1);
  assert.equal(await factory("install", { yes: false, interactive: false }), 1);
  assert.equal(await factory("install", { dryRun: true }), 0);
  assert.equal(state.writes, 0);
  assert.deepEqual(await snapshot(dir), before);
  assert.equal(await factory("install", { yes: false, interactive: true, prompt: async () => ({ install: true }) }), 0);
  assert.equal(state.writes, 1);
});

test("a missing prerequisite is named and nothing changes", async (t) => {
  for (const [options, extra, named] of [
    [{}, { platform: "darwin" }, /Linux/],
    [{ missing: ["jq", "bwrap"] }, {}, /jq, bwrap/],
    [{ signedIn: false }, {}, /gh auth login/],
  ]) {
    const { dir, state, repo, factory } = await setup(t, options);
    await repo("app");
    const before = await snapshot(dir);
    assert.equal(await factory("install", extra), 1);
    assert.match(state.errors.at(-1), named);
    assert.equal(state.writes, 0);
    assert.deepEqual(await snapshot(dir), before);
  }
});

test("a Node repository installs from the lockfile and validates with its scripts", async (t) => {
  const { repo, factory, config } = await setup(t);
  await repo("My App", { origin: "https://github.com/me/app.git", scripts: { test: "node --test", lint: "eslint ." } });
  await factory("install");
  const entry = (await config()).projects["my-app"];
  assert.equal(entry.repo, "me/app");
  assert.deepEqual(entry.setup, ["npm ci"]);
  assert.deepEqual(entry.validation, ["npm run lint", "npm test"]);
  assert.deepEqual(entry.allow, { commit: true, push: true, pr: true });
  assert.deepEqual(entry.protected_paths, [".env*"]);
});

test("no detectable validation: empty list, and the command says it is skipped", async (t) => {
  const { state, repo, factory, config } = await setup(t);
  await repo("plain");
  await repo("default-test", { scripts: { test: 'echo "Error: no test specified" && exit 1' } });
  await repo("no-lock", { scripts: { test: "node --test" }, lockfile: false });
  await factory("install");
  for (const entry of Object.values((await config()).projects)) assert.deepEqual(entry.validation, []);
  assert.match(state.out.join("\n"), /skipped until you fill in projects\.plain\./);
});

test("running again adds only the new repository and keeps everything else", async (t) => {
  const { dir, repo, factory, config } = await setup(t);
  const app = await repo("app");
  await repo("app-copy", { origin: "https://github.com/Me/App" });
  await repo("elsewhere", { origin: "git@gitlab.com:me/elsewhere.git" });
  await factory("install");
  const first = await config();
  assert.deepEqual(Object.keys(first.projects), ["app"]);
  first.projects.app.priority = 99;
  first.note = "mine";
  await writeFile(path.join(dir, "config.json"), JSON.stringify(first));
  await mkdir(path.join(dir, "state"));
  await writeFile(path.join(dir, "state", "task.json"), "{}");
  await writeFile(path.join(dir, "logs", "cron.err"), "old");
  await writeFile(path.join(dir, "run.sh"), "stale");
  const userFiles = await snapshot(app);
  // Same folder name as an existing project name: gets its own.
  first.projects.web = { ...first.projects.app, repo: "me/old-web" };
  await writeFile(path.join(dir, "config.json"), JSON.stringify(first));
  await repo("web");
  await factory("install");
  const second = await config();
  assert.deepEqual(Object.keys(second.projects), ["app", "web", "web-2"]);
  assert.equal(second.projects.app.priority, 99);
  assert.equal(second.note, "mine");
  assert.notEqual(await readFile(path.join(dir, "run.sh"), "utf8"), "stale");
  assert.equal(await readFile(path.join(dir, "state", "task.json"), "utf8"), "{}");
  assert.equal(await readFile(path.join(dir, "logs", "cron.err"), "utf8"), "old");
  assert.deepEqual(await snapshot(app), userFiles);
});

test("invalid config.json stops before any change", async (t) => {
  const { dir, state, repo, factory } = await setup(t);
  await repo("app");
  await writeFile(path.join(dir, "config.json"), "{");
  const before = await snapshot(dir);
  await assert.rejects(factory("install"), /nothing was changed/);
  assert.equal(state.writes, 0);
  assert.deepEqual(await snapshot(dir), before);
});

test("uninstall removes the line and keeps the folder", async (t) => {
  const { dir, state, repo, factory } = await setup(t, { crontab: BY_HAND });
  await repo("app");
  await factory("install");
  const before = await snapshot(dir);
  assert.equal(await factory("uninstall"), 0);
  assert.equal(state.crontab, "");
  assert.deepEqual(await snapshot(dir), before);
  assert.equal(await factory("uninstall"), 0);
});

test("a folder that cannot be quoted in a crontab line is refused", async (t) => {
  const { home, factory } = await setup(t);
  await assert.rejects(factory("install", { dir: path.join(home, "a%b") }), /crontab line/);
});

test("GitHub origins in their https and ssh forms", () => {
  for (const url of ["https://github.com/o/r.git", "git@github.com:o/r", "ssh://git@github.com/o/r.git\n"]) assert.equal(githubSlug(url), "o/r");
  for (const url of ["https://example.com/o/r", "https://github.com.evil.test/o/r", "/srv/o/r"]) assert.equal(githubSlug(url), null);
});

test("the CLI rejects --dir elsewhere and an unknown factory verb", async (t) => {
  const errors = [];
  t.mock.method(console, "error", (message) => errors.push(message));
  assert.equal(await main(["list", "--dir", "x"]), 1);
  assert.equal(await main(["factory", "start"]), 1);
  assert.equal(await main(["factory", "install", "--dir"]), 1);
  assert.match(errors[0], /--dir is only valid for/);
  assert.match(errors[1], /Usage: canonkit factory/);
});
