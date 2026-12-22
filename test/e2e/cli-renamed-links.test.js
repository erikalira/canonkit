/**
 * 4.0 rename: a link the person put under a new role name is theirs. Install
 * keeps it, says so, carries on with everything else, and never reads or writes
 * through it. The old-named file is kept too while CanonKit's replacement is
 * missing. Throwaway HOME and project; no real home is touched.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdir, writeFile, symlink, lstat, readlink } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { scratch, run, read, opencodeOnPath } from "../helpers/cli-fixtures.js";
import { runCli } from "../helpers/cli-harness.js";
import { CORE } from "../helpers/cli-fixtures.js";

const POSIX = { skip: process.platform === "win32" && "POSIX symlinks" };

const HARNESSES = [
  { flag: "--claude", dir: (home) => path.join(home, ".claude", "agents"), file: (n) => `${n}.md` },
  { flag: "--codex", dir: (home) => path.join(home, ".codex", "agents"), file: (n) => `${n}.toml` },
  { flag: "--opencode", dir: (home) => path.join(home, ".config", "opencode", "agents"), file: (n) => `${n}.md` },
  { flag: "--copilot", dir: (home) => path.join(home, ".copilot", "agents"), file: (n) => `${n}.agent.md` },
];

describe("a person-owned link under a new role name", POSIX, () => {
  for (const harness of HARNESSES) {
    for (const dangling of [false, true]) {
      test(`${harness.flag}: ${dangling ? "dangling " : ""}link is kept, reported and never written through`, async () => {
        const { root, home, project } = await scratch(`links-${harness.flag.slice(2)}-${dangling ? "dangling" : "live"}`);
        const env = await opencodeOnPath(root, "2.1.4");
        const dir = harness.dir(home);
        await mkdir(dir, { recursive: true });
        const outside = path.join(root, "mine", "architect.txt");
        await mkdir(path.dirname(outside), { recursive: true });
        if (!dangling) await writeFile(outside, "my own agent\n");
        const link = path.join(dir, harness.file("architect"));
        await symlink(outside, link);

        const result = run(["install", harness.flag, "--no-reference"], { home, cwd: project, env });
        assert.equal(result.status, 0, result.out);
        assert.match(result.out, /kept .*architect/);
        assert.ok((await lstat(link)).isSymbolicLink(), "the link is still a link");
        assert.equal(await readlink(link), outside);
        if (dangling) assert.equal(existsSync(outside), false, "nothing was created behind the link");
        else assert.equal(await read(outside), "my own agent\n");
        // The rest of the roster is installed.
        for (const name of CORE.filter((n) => n !== "architect")) assert.ok(existsSync(path.join(dir, harness.file(name))), name);

        // A second run, and a dry run, leave it alone too; doctor reports it without failing on it.
        for (const args of [
          ["install", harness.flag, "--no-reference"],
          ["install", harness.flag, "--no-reference", "--dry-run"],
        ]) {
          const again = run(args, { home, cwd: project, env });
          assert.equal(again.status, 0, again.out);
          assert.ok((await lstat(link)).isSymbolicLink());
        }
        const gone = runCli(["uninstall"], { home, cwd: project, env });
        assert.equal(gone.status, 0, gone.out);
        assert.ok((await lstat(link)).isSymbolicLink(), "uninstall leaves what it never wrote");
      });
    }
  }

  test("project Codex override: a link at a new name is kept, the rest is written, uninstall --project leaves it", async () => {
    const { root, home, project } = await scratch("links-project-codex");
    // A repository marker is all the installer reads; no git binary is needed on PATH.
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
    const dir = path.join(project, ".codex", "agents");
    await mkdir(dir, { recursive: true });
    const outside = path.join(root, "mine", "architect.toml");
    await mkdir(path.dirname(outside), { recursive: true });
    await writeFile(outside, "my own override\n");
    const link = path.join(dir, "architect.toml");
    await symlink(outside, link);

    const result = run(["install", "--codex", "--no-reference"], { home, cwd: project });
    assert.equal(result.status, 0, result.out);
    assert.match(result.out, /preexisting project Codex agent preserved: .*architect\.toml/);
    assert.ok((await lstat(link)).isSymbolicLink());
    assert.equal(await read(outside), "my own override\n");
    assert.ok(existsSync(path.join(dir, "software-engineer.toml")), "the other overrides are written");

    const gone = runCli(["uninstall", "--project"], { home, cwd: project });
    assert.equal(gone.status, 0, gone.out);
    assert.ok((await lstat(link)).isSymbolicLink());
    assert.equal(existsSync(path.join(dir, "software-engineer.toml")), false);
  });

  test("a link in the folder path is still refused", async () => {
    const { root, home, project } = await scratch("links-folder");
    await mkdir(path.join(root, "elsewhere"), { recursive: true });
    await mkdir(path.join(home, ".claude"), { recursive: true });
    await symlink(path.join(root, "elsewhere"), path.join(home, ".claude", "agents"));
    const result = run(["install", "--claude", "--no-reference"], { home, cwd: project });
    assert.notEqual(result.status, 0, result.out);
    assert.equal(existsSync(path.join(root, "elsewhere", "architect.md")), false);
  });

  test("a recorded agent file replaced by a link is still refused", async () => {
    const { root, home, project } = await scratch("links-recorded");
    assert.equal(run(["install", "--claude", "--no-reference"], { home, cwd: project }).status, 0);
    const file = path.join(home, ".claude", "agents", "architect.md");
    const { rm } = await import("node:fs/promises");
    await rm(file);
    await writeFile(path.join(root, "target.md"), "theirs\n");
    await symlink(path.join(root, "target.md"), file);
    const result = run(["install", "--claude", "--no-reference"], { home, cwd: project });
    assert.notEqual(result.status, 0, result.out);
    assert.equal(await read(path.join(root, "target.md")), "theirs\n");
  });
});
