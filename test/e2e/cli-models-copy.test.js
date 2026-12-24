// The copy of the user model choices inside Claude Code's orchestrate skill,
// through the real CLI: install writes it, a second run leaves it, uninstall
// removes it.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

import { run, scratch } from "../helpers/cli-fixtures.js";

const CHOICES = `${JSON.stringify({ version: 1, harnesses: { claude: { levels: { deep: { model: "opus", effort: "high" } } } } }, null, 2)}\n`;

async function fixture(name) {
  const s = await scratch(name);
  // No claude binary: discovery must not depend on the developer's machine.
  const bin = path.join(s.root, "empty-bin");
  await mkdir(bin, { recursive: true });
  const source = path.join(s.home, ".canonkit", "models.json");
  await mkdir(path.dirname(source), { recursive: true });
  await writeFile(source, CHOICES);
  const skill = path.join(s.home, ".claude", "skills", "orchestrate");
  const cli = (args) => run(args, { home: s.home, cwd: s.project, env: { PATH: bin, CLAUDE_CONFIG_DIR: "" } });
  return { ...s, source, skill, copy: path.join(skill, "models.json"), cli };
}

describe("model choices copy", () => {
  test("install writes it, a second install changes nothing, and it follows the source", async () => {
    const f = await fixture("copy-install");
    const first = await f.cli(["install", "--claude"]);
    assert.equal(first.status, 0, first.out);
    assert.equal(await readFile(f.copy, "utf8"), CHOICES);

    const before = await stat(f.copy, { bigint: true });
    const second = await f.cli(["install", "--claude"]);
    assert.equal(second.status, 0, second.out);
    assert.doesNotMatch(second.out, /model choices copy/);
    assert.equal((await stat(f.copy, { bigint: true })).mtimeNs, before.mtimeNs);
    assert.equal(existsSync(`${f.copy}.local.bak`), false);

    await writeFile(f.source, "");
    const cleared = await f.cli(["install", "--claude"]);
    assert.equal(cleared.status, 0, cleared.out);
    assert.equal(existsSync(f.copy), false);
  });

  test("a dry run of the recommended setup names the copy before any choices exist", async () => {
    const f = await fixture("copy-dry-run-recommended");
    await rm(f.source);
    const preview = await f.cli(["install", "--claude", "--recommended", "--dry-run"]);
    assert.equal(preview.status, 0, preview.out);
    assert.match(preview.out, /would write the model choices copy/);
    assert.equal(existsSync(f.source), false);
    assert.equal(existsSync(f.copy), false);
  });

  test("a dry run without an installed skill names the copy and writes nothing", async () => {
    const f = await fixture("copy-dry-run");
    const preview = await f.cli(["install", "--claude", "--dry-run"]);
    assert.equal(preview.status, 0, preview.out);
    assert.match(preview.out, /would write the model choices copy/);
    assert.equal(existsSync(f.copy), false);

    const skipped = await f.cli(["install", "--claude", "--no-reference", "--dry-run"]);
    assert.equal(skipped.status, 0, skipped.out);
    assert.doesNotMatch(skipped.out, /model choices copy/);
  });

  test("a copy that cannot be written is reported and the install succeeds", async () => {
    const f = await fixture("copy-blocked");
    await mkdir(f.copy, { recursive: true });
    const result = await f.cli(["install", "--claude"]);
    assert.equal(result.status, 0, result.out);
    assert.match(result.out, /WARN the model choices copy .* was not updated: it is not a regular file/);
  });

  test("uninstalling another harness keeps it", async () => {
    const f = await fixture("copy-uninstall-codex");
    const installed = await f.cli(["install", "--claude", "--codex"]);
    assert.equal(installed.status, 0, installed.out);
    const removed = await f.cli(["uninstall", "--codex"]);
    assert.equal(removed.status, 0, removed.out);
    assert.doesNotMatch(removed.out, /model choices copy/);
    assert.equal(await readFile(f.copy, "utf8"), CHOICES);
  });

  test("uninstall removes it, without a backup, and keeps the source", async () => {
    const f = await fixture("copy-uninstall");
    assert.equal((await f.cli(["install", "--claude"])).status, 0);
    await writeFile(f.copy, "stale\n");

    const preview = await f.cli(["uninstall", "--dry-run"]);
    assert.match(preview.out, /would remove the model choices copy/);
    assert.equal(existsSync(f.copy), true);

    const removed = await f.cli(["uninstall"]);
    assert.equal(removed.status, 0, removed.out);
    assert.equal(existsSync(f.skill), false, "the emptied skill folder goes too");
    assert.equal(await readFile(f.source, "utf8"), CHOICES);
  });
});
