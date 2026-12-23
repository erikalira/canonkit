// The copy of the user choices Claude Code reads: refresh, its failure paths,
// the commands that save choices, and what doctor is told.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { chmod, lstat, mkdtemp, mkdir, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { existsSync, realpathSync } from "node:fs";
import path from "node:path";
import os from "node:os";

import { claudeCopyPath, inspectChoicesCopy, refreshChoicesCopy, removeChoicesCopy } from "../bin/model-config.js";
import { prepareRecommendedModels, setup } from "../bin/models-command.js";
import { readAgents } from "../bin/cli.js";
import { runCli } from "./helpers/cli-harness.js";

const CHOICES = '{ "version": 1, "harnesses": { "claude": { "levels": { "deep": { "model": "opus" } } } } }\n';
const noProgram = () => ({ status: null, stdout: "", stderr: "", error: "not found on PATH" });

async function fixture(t, { installed = true, source = CHOICES } = {}) {
  const home = realpathSync.native(await mkdtemp(path.join(os.tmpdir(), "canonkit-copy-")));
  t.after(() => rm(home, { recursive: true, force: true }));
  const copy = claudeCopyPath(home);
  const user = path.join(home, ".canonkit", "models.json");
  if (installed) {
    await mkdir(path.dirname(copy), { recursive: true });
    await writeFile(path.join(path.dirname(copy), "SKILL.md"), "skill\n");
  }
  if (source !== null) {
    await mkdir(path.dirname(user), { recursive: true });
    await writeFile(user, source);
  }
  const lines = [];
  return { home, copy, user, lines, ctx: { dryRun: false, log: (line) => lines.push(line) } };
}

const state = async (f) => (await inspectChoicesCopy(f.home))?.state;

describe("refreshChoicesCopy", () => {
  test("writes the source's bytes, reports each state, and is silent when current", async (t) => {
    const f = await fixture(t);
    assert.equal(await state(f), "missing");
    await refreshChoicesCopy(f.ctx, f);
    assert.equal(await readFile(f.copy, "utf8"), CHOICES);
    assert.equal(await state(f), "current");

    f.lines.length = 0;
    await refreshChoicesCopy(f.ctx, f);
    assert.deepEqual(f.lines, []);

    await writeFile(f.copy, "old\n");
    assert.equal(await state(f), "outdated");
    await refreshChoicesCopy(f.ctx, f);
    assert.equal(await readFile(f.copy, "utf8"), CHOICES);
    assert.deepEqual((await readdir(path.dirname(f.copy))).sort(), ["SKILL.md", "models.json"]);
  });

  test("removes the copy when there are no user choices", async (t) => {
    for (const source of [null, "  \n"]) {
      const f = await fixture(t, { source });
      await writeFile(f.copy, CHOICES);
      assert.equal(await state(f), "leftover");
      await refreshChoicesCopy(f.ctx, f);
      assert.equal(existsSync(f.copy), false);
    }
  });

  test("does nothing without the installed skill, and only says what a dry run would do", async (t) => {
    const absent = await fixture(t, { installed: false });
    await refreshChoicesCopy(absent.ctx, absent);
    assert.equal(existsSync(absent.copy), false);
    assert.equal(await inspectChoicesCopy(absent.home), null);

    const f = await fixture(t);
    await refreshChoicesCopy({ ...f.ctx, dryRun: true }, f);
    assert.equal(existsSync(f.copy), false);
    assert.match(f.lines.join("\n"), /would write the model choices copy/);
  });

  test("never follows a link, to write or to remove", { skip: process.platform === "win32" && "file symlinks need a privilege on Windows" }, async (t) => {
    const f = await fixture(t);
    const target = path.join(f.home, "elsewhere.json");
    await writeFile(target, "mine\n");
    await symlink(target, f.copy);
    await refreshChoicesCopy(f.ctx, f);
    await removeChoicesCopy(f.ctx, f);
    assert.equal(await readFile(target, "utf8"), "mine\n");
    assert.equal((await lstat(f.copy)).isSymbolicLink(), true);
    assert.match(f.lines.join("\n"), /was not updated: it, or its folder, is a link/);
  });

  test("never writes through a linked skill folder", async (t) => {
    const f = await fixture(t, { installed: false });
    const elsewhere = path.join(f.home, "elsewhere");
    await mkdir(elsewhere, { recursive: true });
    await writeFile(path.join(elsewhere, "SKILL.md"), "skill\n");
    await mkdir(path.dirname(path.dirname(f.copy)), { recursive: true });
    // A junction on Windows needs no privilege; the type is ignored elsewhere.
    await symlink(elsewhere, path.dirname(f.copy), "junction");
    await refreshChoicesCopy(f.ctx, f);
    assert.deepEqual(await readdir(elsewhere), ["SKILL.md"]);
    assert.match(f.lines.join("\n"), /was not updated/);
  });

  test(
    "reports a write-protected folder instead of failing",
    { skip: (process.platform === "win32" || process.getuid?.() === 0) && "needs POSIX permissions and a non-root user" },
    async (t) => {
      const f = await fixture(t);
      await chmod(path.dirname(f.copy), 0o500);
      t.after(() => chmod(path.dirname(f.copy), 0o700).catch(() => {}));
      await refreshChoicesCopy(f.ctx, f);
      assert.match(f.lines.join("\n"), /was not updated: EACCES/);
      await chmod(path.dirname(f.copy), 0o700);
      assert.equal(existsSync(f.copy), false);
    },
  );
});

describe("an unreadable copy", () => {
  test(
    "is reported by refresh and doctor, never an error",
    { skip: (process.platform === "win32" || process.getuid?.() === 0) && "needs POSIX permissions and a non-root user" },
    async (t) => {
      const f = await fixture(t);
      await writeFile(f.copy, "old\n");
      await chmod(f.copy, 0o000);
      assert.equal(await state(f), "unreadable");
      await refreshChoicesCopy(f.ctx, f);
      assert.match(f.lines.join("\n"), /was not updated: it, or its folder, cannot be read/);
      const result = await runCli(["doctor", "--verbose"], { home: f.home, cwd: f.home, env: { PATH: f.home, CLAUDE_CONFIG_DIR: "" } });
      assert.match(result.out, /WARN models copy: .*cannot be read/);
      await chmod(f.copy, 0o600);
      assert.equal(await readFile(f.copy, "utf8"), "old\n");
    },
  );

  test(
    "a skill folder that cannot be entered is reported, not taken as absent",
    { skip: (process.platform === "win32" || process.getuid?.() === 0) && "needs POSIX permissions and a non-root user" },
    async (t) => {
      const f = await fixture(t);
      await chmod(path.dirname(f.copy), 0o600);
      // Restored here: the fixture's cleanup runs before a later t.after().
      try {
        assert.equal(await state(f), "unreadable");
        await refreshChoicesCopy(f.ctx, f);
        assert.match(f.lines.join("\n"), /was not updated: it, or its folder, cannot be read/);
      } finally {
        await chmod(path.dirname(f.copy), 0o700);
      }
    },
  );
});

describe("saving user choices", () => {
  const answers = { "deep-model": "<other>", "deep-model-other": "opus", agents: [], save: true };
  const ask = async (question) => (question.name in answers ? answers[question.name] : question.type === "select" ? "<none>" : "");

  test("models setup refreshes the copy, at once or when its deferred save runs", async (t) => {
    const agents = await readAgents();
    for (const deferWrite of [false, true]) {
      const f = await fixture(t, { source: null });
      const result = await setup(f.ctx, agents, { ask, run: noProgram, home: f.home, cwd: f.home, deferWrite });
      if (deferWrite) await result.apply();
      assert.equal(await readFile(f.copy, "utf8"), await readFile(f.user, "utf8"));
    }
  });

  test("the recommended setup refreshes the copy", async (t) => {
    const f = await fixture(t);
    const plan = await prepareRecommendedModels(["claude"], { home: f.home, run: noProgram });
    await writeFile(f.copy, "old\n");
    await plan.apply(f.ctx);
    assert.equal(await readFile(f.copy, "utf8"), await readFile(f.user, "utf8"));
  });
});

describe("doctor", () => {
  const rows = async (f) => {
    const result = await runCli(["doctor", "--verbose"], { home: f.home, cwd: f.home, env: { PATH: f.home, CLAUDE_CONFIG_DIR: "" } });
    return result.out.split("\n").filter((line) => line.includes("models copy:"));
  };

  test("names the refresh command for a missing or outdated copy and changes nothing", async (t) => {
    const f = await fixture(t);
    assert.match((await rows(f)).join(), /WARN models copy: .*is missing — run npx canonkit install --claude/);
    assert.equal(existsSync(f.copy), false);

    await writeFile(f.copy, "old\n");
    assert.match((await rows(f)).join(), /WARN models copy: .*differs from your choices — run npx canonkit install --claude/);
    assert.equal(await readFile(f.copy, "utf8"), "old\n");

    await writeFile(f.copy, CHOICES);
    assert.match((await rows(f)).join(), /OK {3}models copy: .*matches your user choices/);
  });

  test("says nothing without the installed skill", async (t) => {
    const f = await fixture(t, { installed: false });
    assert.deepEqual(await rows(f), []);
  });
});
