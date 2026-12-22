/**
 * 4.0 rename, end to end: an install written under the old persona names is
 * upgraded by the receipt, by name lookups from bin/renames.js. A throwaway
 * HOME and project; the old install is built from a current one by renaming
 * its files and receipt entries, which is what 3.4.0 wrote (the same bytes
 * under the old ids).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdir, writeFile, readFile, rename } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { scratch, run, read, snapshot, CORE } from "../helpers/cli-fixtures.js";
import { runCli } from "../helpers/cli-harness.js";
import { formerName } from "../../bin/renames.js";
import { projectStateDir } from "../../bin/security.js";

const FORMATS = {
  claude: { flag: "--claude", dir: (home) => path.join(home, ".claude", "agents"), suffix: ".md" },
  codex: { flag: "--codex", dir: (home) => path.join(home, ".codex", "agents"), suffix: ".toml" },
  copilot: { flag: "--copilot", dir: (home) => path.join(home, ".copilot", "agents"), suffix: ".agent.md" },
  opencode: { flag: "--opencode", dir: (home) => path.join(home, ".config", "opencode", "agents"), suffix: ".md" },
};
const manifestFile = (home) => path.join(home, ".canonkit", "install-manifest.json");
const readManifest = async (home) => JSON.parse(await read(manifestFile(home)));

/** Turn what was just installed for `harness` into the 3.4.0 layout: same bytes, old names and ids. */
async function asThreeFour(home, harness) {
  const { dir, suffix } = FORMATS[harness];
  const data = await readManifest(home);
  for (const name of CORE) {
    const old = formerName(name);
    await rename(path.join(dir(home), `${name}${suffix}`), path.join(dir(home), `${old}${suffix}`));
    const id = `${harness}:file:agents/${name}${suffix}`;
    const entry = data.entries[id];
    if (!entry) continue; // opencode records no receipt id of this shape in every version
    delete data.entries[id];
    const oldRelative = `agents/${old}${suffix}`;
    data.entries[`${harness}:file:${oldRelative}`] = { ...entry, id: `${harness}:file:${oldRelative}`, relative: oldRelative };
  }
  await writeFile(manifestFile(home), JSON.stringify(data, null, 2));
}

describe("an install written under the old names", () => {
  for (const harness of Object.keys(FORMATS)) {
    test(`${harness}: unchanged old files are removed, new ones written, the receipt follows`, async () => {
      const { home, project } = await scratch(`up-${harness}`);
      const { flag, dir, suffix } = FORMATS[harness];
      const env = harness === "opencode" ? { PATH: path.dirname(process.execPath) } : {};
      assert.equal(run(["install", flag, "--no-reference"], { home, cwd: project, env }).status, 0);
      await asThreeFour(home, harness);
      assert.ok(existsSync(path.join(dir(home), `archie${suffix}`)));

      const dry = run(["install", flag, "--no-reference", "--dry-run"], { home, cwd: project, env });
      assert.equal(dry.status, 0, dry.out);
      assert.ok(existsSync(path.join(dir(home), `archie${suffix}`)), "a dry run removes nothing");
      assert.equal(existsSync(path.join(dir(home), `architect${suffix}`)), false, "a dry run writes nothing");

      const result = run(["install", flag, "--no-reference"], { home, cwd: project, env });
      assert.equal(result.status, 0, result.out);
      for (const name of CORE) {
        assert.ok(existsSync(path.join(dir(home), `${name}${suffix}`)), name);
        assert.equal(existsSync(path.join(dir(home), `${formerName(name)}${suffix}`)), false, formerName(name));
      }
      const ids = Object.keys((await readManifest(home)).entries);
      assert.ok(ids.includes(`${harness}:file:agents/architect${suffix}`));
      assert.equal(
        ids.some((id) => id.includes(`agents/archie${suffix}`)),
        false,
      );
    });
  }

  test("an edited old file stays, is named, and uninstall leaves it alone", async () => {
    const { home, project } = await scratch("up-edited");
    const dir = FORMATS.claude.dir(home);
    assert.equal(run(["install", "--claude", "--no-reference"], { home, cwd: project }).status, 0);
    await asThreeFour(home, "claude");
    await writeFile(path.join(dir, "gard.md"), "my edits\n");
    const result = run(["install", "--claude", "--no-reference"], { home, cwd: project });
    assert.equal(result.status, 0, result.out);
    assert.match(result.out, /kept .*gard\.md/);
    assert.equal(await read(path.join(dir, "gard.md")), "my edits\n");
    assert.equal(existsSync(path.join(dir, "archie.md")), false);
    assert.ok(existsSync(path.join(dir, "security-reviewer.md")));

    const gone = runCli(["uninstall"], { home, cwd: project });
    assert.equal(gone.status, 0, gone.out);
    assert.equal(await read(path.join(dir, "gard.md")), "my edits\n");
    assert.equal(existsSync(path.join(dir, "security-reviewer.md")), false);
  });

  test("a byte-identical unrecorded new-name file counts as the replacement: the dry run says it would remove the old file, the real run does", async () => {
    const { home, project } = await scratch("up-identical-new");
    const dir = FORMATS.claude.dir(home);
    assert.equal(run(["install", "--claude", "--no-reference"], { home, cwd: project }).status, 0);
    await asThreeFour(home, "claude");
    // The role-named file is there with the bytes CanonKit would write, but no receipt entry.
    await writeFile(path.join(dir, "architect.md"), await readFile(path.join(dir, "archie.md")));
    const before = await readManifest(home);

    const dry = run(["install", "--claude", "--no-reference", "--dry-run"], { home, cwd: project });
    assert.equal(dry.status, 0, dry.out);
    assert.match(dry.out, /would remove claude:file:agents\/archie\.md/);
    assert.doesNotMatch(dry.out, /archie\.md.*was not installed|was not installed.*architect/);
    assert.ok(existsSync(path.join(dir, "archie.md")), "a dry run removes nothing");
    assert.deepEqual(await readManifest(home), before, "a dry run leaves the receipt");

    const real = run(["install", "--claude", "--no-reference"], { home, cwd: project });
    assert.equal(real.status, 0, real.out);
    assert.equal(existsSync(path.join(dir, "archie.md")), false);
    assert.ok(existsSync(path.join(dir, "architect.md")));
  });

  test("uninstall of a still-old install removes the files its receipt recorded under the old ids", async () => {
    const { home, project } = await scratch("up-uninstall-old");
    const dir = FORMATS.claude.dir(home);
    assert.equal(run(["install", "--claude", "--no-reference"], { home, cwd: project }).status, 0);
    await asThreeFour(home, "claude");
    const gone = runCli(["uninstall"], { home, cwd: project });
    assert.equal(gone.status, 0, gone.out);
    for (const name of CORE) for (const n of [name, formerName(name)]) assert.equal(existsSync(path.join(dir, `${n}.md`)), false, n);
  });

  test("a model choice kept under the old name shows under the role and a read never rewrites the file (set/setup: test/models-command.test.js)", async () => {
    const { home, project } = await scratch("up-models");
    await mkdir(path.join(home, ".canonkit"), { recursive: true });
    const file = path.join(home, ".canonkit", "models.json");
    const before = JSON.stringify({ version: 1, harnesses: { claude: { agents: { archie: { model: "opus", effort: "xhigh" } } } } }, null, 2);
    await writeFile(file, before);
    const shown = runCli(["models", "show", "--json"], { home, cwd: project });
    assert.equal(shown.status, 0, shown.out);
    const architect = JSON.parse(shown.out).harnesses.claude.agents.architect;
    assert.deepEqual(architect.effort, { value: "xhigh", source: "user agent override", unverified: false });
    assert.equal(architect.model.value, "opus");
    assert.equal(architect.model.source, "user agent override");
    assert.equal(await read(file), before, "a read never rewrites the file");
  });
});

describe("uninstall --project of a project whose receipt holds old-named Codex override ids", () => {
  const OLD = [
    "architect",
    "devops",
    "harness-maintainer",
    "performance-reviewer",
    "product-owner",
    "qa-reviewer",
    "security-reviewer",
    "software-engineer",
    "tech-writer",
    "ux-reviewer",
  ];

  /** A project with Codex overrides installed, then rewritten into what 3.4.0 left: `oldOnes` under the old ids and files. */
  async function projectWithOverrides(name, oldOnes) {
    const { home, project } = await scratch(name);
    await mkdir(path.join(project, ".git", "refs"), { recursive: true });
    await mkdir(path.join(project, ".git", "objects"), { recursive: true });
    await writeFile(path.join(project, ".git", "HEAD"), "ref: refs/heads/main\n");
    await mkdir(path.join(project, ".canonkit"), { recursive: true });
    await writeFile(
      path.join(project, ".canonkit", "models.json"),
      JSON.stringify({
        version: 1,
        harnesses: { codex: { levels: { deep: { model: "gpt-5.2", effort: "high" }, standard: { model: "gpt-5.2", effort: "low" } } } },
      }),
    );
    const installed = run(["install", "--codex", "--no-reference"], { home, cwd: project });
    assert.equal(installed.status, 0, installed.out);
    const dir = path.join(project, ".codex", "agents");
    const receipt = path.join(projectStateDir(home, project), "install-manifest.json");
    const data = JSON.parse(await read(receipt));
    for (const role of oldOnes) {
      const id = `project:file:.codex/agents/${role}.toml`;
      assert.ok(data.entries[id], `the install recorded ${role}`);
      const old = formerName(role);
      await rename(path.join(dir, `${role}.toml`), path.join(dir, `${old}.toml`));
      const oldId = `project:file:.codex/agents/${old}.toml`;
      data.entries[oldId] = { ...data.entries[id], id: oldId, relative: `.codex/agents/${old}.toml` };
      delete data.entries[id];
    }
    await writeFile(receipt, JSON.stringify(data, null, 2));
    return { home, project, dir, receipt };
  }

  const remaining = (dir) => OLD.flatMap((role) => [role, formerName(role)]).filter((n) => existsSync(path.join(dir, `${n}.toml`)));

  test("every old-named file the receipt records is removed; a dry run changes nothing", async () => {
    const { home, project, dir, receipt } = await projectWithOverrides("up-project-old", OLD);
    assert.equal(remaining(dir).length, OLD.length);
    const before = await read(receipt);

    const dry = runCli(["uninstall", "--project", "--dry-run"], { home, cwd: project });
    assert.equal(dry.status, 0, dry.out);
    assert.equal(remaining(dir).length, OLD.length, "a dry run removes nothing");
    assert.equal(await read(receipt), before, "a dry run leaves the receipt");

    const gone = runCli(["uninstall", "--project"], { home, cwd: project });
    assert.equal(gone.status, 0, gone.out);
    assert.deepEqual(remaining(dir), []);
  });

  test("an old and new mix is removed by its receipt, and an edited old file stays", async () => {
    const mixed = OLD.slice(0, 5);
    const { home, project, dir } = await projectWithOverrides("up-project-mixed", mixed);
    const edited = path.join(dir, `${formerName(mixed[0])}.toml`);
    await writeFile(edited, "my edits\n");
    const gone = runCli(["uninstall", "--project"], { home, cwd: project });
    assert.equal(gone.status, 0, gone.out);
    assert.match(gone.out, /Preserved edited .*agents\/archie\.toml/);
    assert.equal(await read(edited), "my edits\n");
    assert.deepEqual(remaining(dir), [formerName(mixed[0])]);
  });
});

describe("specialists by either name", () => {
  const repo = async (project) => {
    await mkdir(path.join(project, ".git", "refs"), { recursive: true });
    await mkdir(path.join(project, ".git", "objects"), { recursive: true });
    await writeFile(path.join(project, ".git", "HEAD"), "ref: refs/heads/main\n");
  };

  test("add and remove accept the old name and act on the role file; a dry run changes nothing", async () => {
    const { home, project } = await scratch("up-specialist");
    await repo(project);
    const agent = path.join(project, ".claude", "agents", "game-designer.md");
    const dry = runCli(["add", "maya", "--dry-run"], { home, cwd: project });
    assert.equal(dry.status, 0, dry.out);
    assert.equal(existsSync(agent), false);
    assert.match(dry.out, /maya is now game-designer/);
    const added = runCli(["add", "maya"], { home, cwd: project });
    assert.equal(added.status, 0, added.out);
    assert.match(added.out, /maya is now game-designer/);
    assert.ok(existsSync(agent));
    assert.equal(existsSync(path.join(project, ".claude", "agents", "maya.md")), false);
    const removed = runCli(["remove", "maya"], { home, cwd: project });
    assert.equal(removed.status, 0, removed.out);
    assert.equal(existsSync(agent), false);
  });

  test("re-adding a role next to an old-named copy writes the role's file and removes the old copy, listing it", async () => {
    const { home, project } = await scratch("up-specialist-old-copy");
    await repo(project);
    const dir = path.join(project, ".claude", "agents");
    await mkdir(dir, { recursive: true });
    const first = runCli(["add", "game-designer"], { home, cwd: project });
    assert.equal(first.status, 0, first.out);
    const bytes = await readFile(path.join(dir, "game-designer.md"));
    await rename(path.join(dir, "game-designer.md"), path.join(dir, "maya.md"));
    const again = runCli(["add", "game-designer"], { home, cwd: project });
    assert.equal(again.status, 0, again.out);
    assert.deepEqual(await readFile(path.join(dir, "game-designer.md")), bytes);
    assert.match(again.out, /Removed old maya copies: .*\.claude[\\/]agents[\\/]maya\.md/);
    assert.equal(existsSync(path.join(dir, "maya.md")), false);
  });

  test("a dry run next to an old-named copy says it would remove it and removes nothing", async () => {
    const { home, project } = await scratch("up-specialist-old-copy-dry");
    await repo(project);
    const dir = path.join(project, ".claude", "agents");
    assert.equal(runCli(["add", "game-designer"], { home, cwd: project }).status, 0);
    await writeFile(path.join(dir, "maya.md"), await readFile(path.join(dir, "game-designer.md")));
    const dry = runCli(["add", "game-designer", "--dry-run"], { home, cwd: project });
    assert.equal(dry.status, 0, dry.out);
    assert.match(dry.out, /would remove old maya copies: .*\.claude[\\/]agents[\\/]maya\.md/);
    assert.ok(existsSync(path.join(dir, "maya.md")), "a dry run removes nothing");
  });

  test("remove by role name removes the role's copies and an old-named one, listing it", async () => {
    const { home, project } = await scratch("up-specialist-remove-old-copy");
    await repo(project);
    const dir = path.join(project, ".claude", "agents");
    assert.equal(runCli(["add", "game-designer"], { home, cwd: project }).status, 0);
    await writeFile(path.join(dir, "maya.md"), await readFile(path.join(dir, "game-designer.md")));
    const removed = runCli(["remove", "game-designer"], { home, cwd: project });
    assert.equal(removed.status, 0, removed.out);
    assert.match(removed.out, /Removed old maya copies: .*\.claude[\\/]agents[\\/]maya\.md/);
    assert.equal(existsSync(path.join(dir, "game-designer.md")), false);
    assert.equal(existsSync(path.join(dir, "maya.md")), false);
  });
});

describe("doctor after an upgrade", () => {
  const doctor = (home, project) => run(["doctor"], { home, cwd: project });

  test("an edited old file that install kept is a WARN under 'renamed agents'; doctor writes nothing", async () => {
    const { home, project } = await scratch("doctor-renamed");
    assert.equal(run(["install", "--wire-hooks"], { home, cwd: project }).status, 0);
    await asThreeFour(home, "claude");
    const dir = FORMATS.claude.dir(home);
    await writeFile(path.join(dir, "gard.md"), "my edits\n");
    assert.equal(run(["install", "--wire-hooks"], { home, cwd: project }).status, 0);
    const before = await snapshot(home);
    const res = doctor(home, project);
    assert.equal(res.status, 0, res.out);
    assert.match(res.out, /^WARN +renamed agents: .*gard\.md \(now security-reviewer\.md\)/m);
    assert.doesNotMatch(res.out, /^FAIL/m);
    assert.deepEqual(await snapshot(home), before, "doctor is read-only");
  });

  test("a person's file at a role name is a WARN under 'agent names'; doctor writes nothing", async () => {
    const { home, project } = await scratch("doctor-agent-names");
    const dir = FORMATS.claude.dir(home);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "architect.md"), "my own architect\n");
    const installed = run(["install", "--wire-hooks"], { home, cwd: project });
    assert.equal(installed.status, 0, installed.out);
    assert.match(installed.out, /kept .*architect\.md/);
    const before = await snapshot(home);
    const res = doctor(home, project);
    assert.equal(res.status, 0, res.out);
    assert.match(res.out, /^WARN +agent names: not CanonKit's agent: .*architect\.md/m);
    assert.equal(await read(path.join(dir, "architect.md")), "my own architect\n");
    assert.deepEqual(await snapshot(home), before, "doctor is read-only");
  });
});
