import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import {
  diagnoseRoster,
  effectiveInstructionFiles,
  memoryImports,
  blockingFiles,
  managedSettingsDir,
  readManagedInstructionFiles,
  MAX_IMPORT_HOPS,
} from "../bin/roster-check.js";

// Paths are built with path.resolve so the cases hold on POSIX and Windows alike; only the managed-settings cases touch the disk.
const HOME = path.resolve("/fixture-home");
const PROJECT = path.join(HOME, "work", "project");
const CLAUDE_DIR = path.join(HOME, ".claude");
const SETTING = (value, id = "cc-plugin-agents-md@builtin") => ({ data: { pluginConfigs: { [id]: { options: { instructionFiles: value } } } } });

const ROSTER = path.join(HOME, "AGENTS.md");
const USER_MEMORY = path.join(CLAUDE_DIR, "CLAUDE.md");

function run({ files = {}, managed = null, user = null, cwd = PROJECT, platform = "linux", claudeVersion = "2.1.314", roster = "# roster", deny = [] } = {}) {
  const all = roster === null ? files : { [ROSTER]: roster, ...files };
  const table = new Map(Object.entries(all).map(([file, text]) => [path.resolve(file), text]));
  return diagnoseRoster({
    home: HOME,
    cwd,
    claudeDir: CLAUDE_DIR,
    managed,
    user,
    claudeVersion,
    platform,
    exists: (file) => {
      if (deny.includes(path.resolve(file))) throw Object.assign(new Error("EACCES"), { code: "EACCES" });
      return table.has(path.resolve(file));
    },
    readText: (file) => {
      const text = table.get(path.resolve(file));
      if (text === "UNREADABLE") throw Object.assign(new Error("EACCES"), { code: "EACCES" });
      return text ?? null;
    },
  });
}

test("no CLAUDE.md in the folder or above: the roster loads under the default value", () => {
  const rows = run();
  assert.deepEqual(
    rows.map((row) => row.status),
    ["OK"],
  );
  assert.match(rows[0].detail, /no CLAUDE\.md, CLAUDE\.local\.md or \.claude\/CLAUDE\.md/);
});

test("~/.claude/CLAUDE.md does not count as a blocking file", () => {
  assert.equal(run({ files: { [path.join(CLAUDE_DIR, "CLAUDE.md")]: "personal rules" } })[0].status, "OK");
});

test("each blocking file name, in the folder or above it, warns naming the nearest one and both fixes", () => {
  for (const [dir, name] of [
    [PROJECT, "CLAUDE.md"],
    [PROJECT, "CLAUDE.local.md"],
    [PROJECT, path.join(".claude", "CLAUDE.md")],
    [path.join(HOME, "work"), "CLAUDE.md"],
  ]) {
    const file = path.join(dir, name);
    const [row] = run({ files: { [file]: "# rules" } });
    assert.equal(row.status, "WARN", file);
    assert.ok(row.detail.includes(file), row.detail);
    assert.match(row.detail, /Project instructions to claude-md-and-agents-md/);
    assert.match(row.detail, /pluginConfigs/);
    assert.match(row.detail, /@~\/AGENTS\.md/);
  }
});

test("the filesystem root is skipped", () => {
  const root = path.parse(PROJECT).root;
  assert.deepEqual(
    blockingFiles(PROJECT, (file) => file === path.join(root, "CLAUDE.md")),
    [],
  );
});

test("setting claude-md-and-agents-md in user or managed settings reports the roster as loaded", () => {
  const files = { [path.join(PROJECT, "CLAUDE.md")]: "# rules" };
  for (const layer of [
    { user: SETTING("claude-md-and-agents-md") },
    { managed: SETTING("claude-md-and-agents-md") },
    { user: SETTING("claude-md-and-agents-md", "agents-md@builtin") },
  ]) {
    const rows = run({ files, ...layer });
    assert.equal(rows[0].status, "OK", rows[0].detail);
    assert.match(rows[0].detail, /claude-md-and-agents-md/);
  }
});

test("a managed value wins over the user value and is reported as admin-only", () => {
  const files = { [path.join(PROJECT, "CLAUDE.md")]: "# rules" };
  for (const value of ["claude-md", "managed-only"]) {
    const [row] = run({ files, managed: SETTING(value), user: SETTING("claude-md-and-agents-md") });
    assert.equal(row.status, "WARN", value);
    assert.match(row.detail, new RegExp(`${value} in managed settings`));
    assert.match(row.detail, /only an administrator can change it/);
  }
  assert.deepEqual(effectiveInstructionFiles(SETTING("claude-md"), SETTING("claude-md-and-agents-md")), { value: "claude-md", source: "managed" });
});

test("a user choice of claude-md or managed-only is reported with the fix, never silently kept as OK", () => {
  for (const value of ["claude-md", "managed-only"]) {
    const [row] = run({ user: SETTING(value) });
    assert.equal(row.status, "WARN", value);
    assert.match(row.detail, /Project instructions to claude-md-and-agents-md/);
  }
});

test("an import of ~/AGENTS.md in a project memory file needs the approval dialog: recognized in every spelling, never OK", () => {
  const claude = path.join(PROJECT, "CLAUDE.md");
  for (const text of ["@~/AGENTS.md", `@${ROSTER}`, "@../../AGENTS.md", "see @docs/rules.md"]) {
    const [row] = run({ files: { [claude]: text, [path.join(PROJECT, "docs", "rules.md")]: "@~/AGENTS.md" } });
    assert.equal(row.status, "WARN", `${text}: ${row.detail}`);
    assert.match(row.detail, /only import is in .*external-import dialog/);
  }
  // Windows paths differ in drive-letter case (the 2026-10-16 double load): folded on win32 only.
  if (path.sep === "\\") assert.match(run({ files: { [claude]: `@${ROSTER.toUpperCase()}` }, platform: "win32" })[0].detail, /external-import dialog/);
});

test("imports from the user memory file are OK, and so is one that stays inside the working folder", () => {
  assert.equal(run({ files: { [USER_MEMORY]: "@~/AGENTS.md" } })[0].status, "OK");
  const [internal] = run({ cwd: HOME, files: { [path.join(HOME, "CLAUDE.md")]: "@AGENTS.md" } });
  assert.equal(internal.status, "OK", internal.detail);
});

test("an absent ~/AGENTS.md is never reported as loaded, whatever the setting or imports say", () => {
  for (const input of [{}, { user: SETTING("claude-md-and-agents-md") }, { files: { [USER_MEMORY]: "@~/AGENTS.md" } }]) {
    const rows = run({ ...input, roster: null });
    assert.deepEqual(
      rows.map((row) => row.status),
      ["WARN"],
    );
    assert.match(rows[0].detail, /does not exist/);
  }
  assert.match(run({ deny: [ROSTER] })[0].detail, /^unknown:/);
});

test("a project outside the home folder reads no ~/AGENTS.md: only a user memory import loads it", () => {
  const cwd = path.resolve("/elsewhere/project");
  for (const user of [null, SETTING("claude-md-and-agents-md")]) {
    const [row] = run({ cwd, user });
    assert.equal(row.status, "WARN", row.detail);
    assert.match(row.detail, /outside your home folder/);
    assert.ok(row.detail.includes(USER_MEMORY), row.detail);
    assert.equal(run({ cwd, user, files: { [USER_MEMORY]: "@~/AGENTS.md" } })[0].status, "OK");
  }
});

test("an explicit import is reported even when the value is one doctor does not know", () => {
  assert.equal(run({ user: SETTING("something-new"), files: { [USER_MEMORY]: "@~/AGENTS.md" } })[0].status, "OK");
});

test("claude-md suggests the import first; managed-only excludes imports too", () => {
  const [claudeMd] = run({ user: SETTING("claude-md"), files: { [path.join(PROJECT, "CLAUDE.md")]: "# rules" } });
  assert.ok(claudeMd.detail.indexOf('Fix: add "@~/AGENTS.md"') > 0, claudeMd.detail);
  const [managedOnly] = run({ user: SETTING("managed-only"), files: { [USER_MEMORY]: "@~/AGENTS.md" } });
  assert.equal(managedOnly.status, "WARN", managedOnly.detail);
});

test("before 2.1.281 a direct load is not OK; an import still is", () => {
  for (const input of [{}, { user: SETTING("claude-md-and-agents-md") }]) {
    const [row] = run({ ...input, claudeVersion: "2.1.280" });
    assert.equal(row.status, "WARN", row.detail);
    assert.match(row.detail, /before Claude Code 2\.1\.281 some sessions/);
    assert.equal(run({ ...input, claudeVersion: "2.1.281" })[0].status, "OK");
  }
  assert.equal(run({ claudeVersion: "2.1.280", files: { [USER_MEMORY]: "@~/AGENTS.md" } })[0].status, "OK");
  // Below 2.1.277 no session reads AGENTS.md itself, so the row must not say "some".
  const [old] = run({ claudeVersion: "2.1.276" });
  assert.equal(old.status, "WARN");
  assert.match(old.detail, /does not load here: .*only from 2\.1\.277/);
  assert.doesNotMatch(old.detail, /some sessions/);
});

async function managedDir(t, files) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "canonkit-managed-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(dir, name)), { recursive: true });
    await writeFile(path.join(dir, name), text);
  }
  return dir;
}
const managedValue = (value) => JSON.stringify(SETTING(value).data);
const readValue = async (dir, list) => effectiveInstructionFiles(await readManagedInstructionFiles(dir, list), null);

test("managed settings: drop-ins apply by name after the base file, and only .json files", async (t) => {
  const dir = await managedDir(t, {
    "managed-settings.json": managedValue("claude-md"),
    "managed-settings.d/20-last.json": managedValue("managed-only"),
    "managed-settings.d/10-first.json": managedValue("claude-md-and-agents-md"),
    "managed-settings.d/30-ignored.txt": managedValue("claude-md"),
    "managed-settings.d/40-unrelated.json": "{}",
  });
  assert.deepEqual(await readValue(dir), { value: "managed-only", source: "managed" });
  assert.deepEqual(await readValue(await managedDir(t, { "managed-settings.json": managedValue("claude-md") })), { value: "claude-md", source: "managed" });
  assert.deepEqual(await readValue(await managedDir(t, {})), { value: "claude-md-or-agents-md", source: "default" });
});

test("managed settings: an unreadable drop-in folder or bad JSON is unknown, never absent", async (t) => {
  const unreadable = () => {
    throw Object.assign(new Error("EACCES"), { code: "EACCES" });
  };
  assert.deepEqual(await readManagedInstructionFiles(await managedDir(t, {}), unreadable), { error: true });
  for (const files of [{ "managed-settings.json": "{ nope" }, { "managed-settings.d/10.json": "[1]" }])
    assert.deepEqual(await readManagedInstructionFiles(await managedDir(t, files)), { error: true });
});

test("managed settings paths are fixed per OS", () => {
  assert.equal(managedSettingsDir("linux"), "/etc/claude-code");
  assert.equal(managedSettingsDir("darwin"), "/Library/Application Support/ClaudeCode");
  assert.equal(managedSettingsDir("win32"), "C:\\Program Files\\ClaudeCode");
});

test("a candidate that cannot be checked is unknown, never 'no CLAUDE.md'", () => {
  const [row] = run({ deny: [path.join(PROJECT, "CLAUDE.md")] });
  assert.equal(row.status, "WARN", row.detail);
  assert.match(row.detail, /^unknown: .*could not be checked/);
});

test("control characters in paths and import tokens never reach the terminal", () => {
  const dir = path.join(HOME, "work", "evil\u001b[31m");
  const rows = run({ cwd: dir, user: SETTING("\u001b]0;x\u0007"), files: { [path.join(dir, "CLAUDE.md")]: "# rules" } });
  for (const row of rows) assert.doesNotMatch(row.detail, /[\u0000-\u001f\u007f-\u009f]/);
});

test("an import inside a code span or fenced block is not an import", () => {
  assert.deepEqual(memoryImports("run `@~/AGENTS.md`\n```\n@~/AGENTS.md\n```\nmail me@example.com\n@real.md."), ["real.md"]);
  assert.equal(run({ files: { [path.join(PROJECT, "CLAUDE.md")]: "`@~/AGENTS.md`" } })[0].status, "WARN");
});

test("~/.claude/CLAUDE.md importing the roster loads it under claude-md too", () => {
  const [row] = run({ user: SETTING("claude-md"), files: { [path.join(CLAUDE_DIR, "CLAUDE.md")]: "@~/AGENTS.md" } });
  assert.equal(row.status, "OK");
});

test("imports are followed up to four hops; beyond that the result is unknown, never OK", () => {
  const chain = (hops) => {
    const files = {};
    let from = USER_MEMORY;
    for (let i = 1; i <= hops; i++) {
      const next = path.join(PROJECT, `hop${i}.md`);
      files[from] = `@${next}`;
      from = next;
    }
    files[from] = "@~/AGENTS.md";
    return files;
  };
  // claude-md, so that only the import can load the roster.
  const user = SETTING("claude-md");
  assert.equal(run({ user, files: chain(MAX_IMPORT_HOPS - 1) })[0].status, "OK");
  const deep = run({ user, files: chain(MAX_IMPORT_HOPS + 1) });
  assert.equal(deep[0].status, "WARN");
  assert.ok(
    deep.some((row) => /unknown: imports in .* could not be followed/.test(row.detail)),
    JSON.stringify(deep),
  );
});

test("an unreadable imported file is reported as unknown", () => {
  const rows = run({ files: { [path.join(PROJECT, "CLAUDE.md")]: "@notes.md", [path.join(PROJECT, "notes.md")]: "UNREADABLE" } });
  assert.ok(
    rows.some((row) => /^unknown: imports in .*notes\.md/.test(row.detail)),
    JSON.stringify(rows),
  );
  assert.ok(rows.every((row) => row.status === "WARN"));
});

test("an unreadable settings source or unknown value is unknown, never OK", () => {
  assert.equal(run({ managed: { error: true } })[0].status, "WARN");
  assert.match(run({ managed: { error: true } })[0].detail, /^unknown:/);
  assert.match(run({ user: { error: true } })[0].detail, /^unknown:/);
  assert.match(run({ user: SETTING("something-new") })[0].detail, /^unknown:/);
});

test("with the setting on, a CLAUDE.md that imports AGENTS.md is noted as redundant", () => {
  const rows = run({ user: SETTING("claude-md-and-agents-md"), files: { [path.join(PROJECT, "CLAUDE.md")]: "@AGENTS.md" } });
  assert.equal(rows[0].status, "OK");
  assert.ok(
    rows.some((row) => /import is redundant/.test(row.detail)),
    JSON.stringify(rows),
  );
});

test("only an import of an AGENTS.md that loads by itself is called redundant", () => {
  const claude = path.join(PROJECT, "CLAUDE.md");
  const redundant = (text) =>
    run({ user: SETTING("claude-md-and-agents-md"), files: { [claude]: text } }).filter((row) => /import is redundant/.test(row.detail));
  // A sibling folder, a subfolder and a bare file under ~/.claude are not on the working folder's ancestor path.
  for (const text of ["@../policies/AGENTS.md", "@docs/AGENTS.md", "@~/.claude/AGENTS.md"]) assert.deepEqual(redundant(text), [], text);
  for (const [text, target] of [
    ["@AGENTS.md", path.join(PROJECT, "AGENTS.md")],
    ["@../AGENTS.md", path.join(HOME, "work", "AGENTS.md")],
    ["@~/AGENTS.md", ROSTER],
  ]) {
    const rows = redundant(`@../policies/AGENTS.md\n${text}`);
    assert.equal(rows.length, 1, text);
    assert.ok(rows[0].detail.includes(`imports ${target};`), rows[0].detail);
  }
});

test("before 2.1.281 the only advice is to update Claude Code, never to add or remove an import", () => {
  const files = { [path.join(PROJECT, "CLAUDE.md")]: "@~/AGENTS.md" };
  for (const claudeVersion of ["2.1.276", "2.1.280"]) {
    const rows = run({ user: SETTING("claude-md-and-agents-md"), files, claudeVersion });
    assert.deepEqual(
      rows.map((row) => row.status),
      ["WARN"],
      JSON.stringify(rows),
    );
    assert.match(rows[0].detail, /Fix: update Claude Code$/);
  }
});

test("the legacy plugin ID is read as well", () => {
  assert.deepEqual(effectiveInstructionFiles(null, SETTING("claude-md", "agents-md@builtin")), { value: "claude-md", source: "user" });
});
