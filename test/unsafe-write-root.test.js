/**
 * unsafeWriteRoot: the write roots a tool's touches name must not be symlinks.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { unsafeWriteRoot, unsafeWriteRootMessage, gitHooksPreflight } from "../bin/cli.js";

const WIN = process.platform === "win32";
const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "canonkit-uwr-")));
process.on("exit", () => rmSync(root, { recursive: true, force: true }));

let n = 0;
function project() {
  const dir = path.join(root, `p${n++}`);
  mkdirSync(dir);
  return dir;
}
const fake = (touches, harness = { touches: {} }) => ({ touches, ...(harness ? { harness } : {}) });

test("a top-level touch file that is a symlink is refused by name", { skip: WIN }, () => {
  const p = project();
  writeFileSync(path.join(p, "real.md"), "x");
  symlinkSync("real.md", path.join(p, "CLAUDE.md"));
  assert.equal(unsafeWriteRoot(fake(["CLAUDE.md"]), p, []), "CLAUDE.md");
  assert.equal(unsafeWriteRoot(fake(["CLAUDE.md (the memory file)"]), p, []), "CLAUDE.md");
});

test("a regular or absent top-level touch file passes", () => {
  const p = project();
  writeFileSync(path.join(p, "CLAUDE.md"), "x");
  assert.equal(unsafeWriteRoot(fake(["CLAUDE.md"]), p, []), null);
  assert.equal(unsafeWriteRoot(fake(["absent.md", ".dotfile"]), p, []), null);
});

test("prose touch entries are ignored even when a same-named path exists", { skip: WIN }, () => {
  const p = project();
  symlinkSync(p, path.join(p, "openspec's"));
  const prose = "openspec's own user config ($XDG_CONFIG_HOME/openspec/config.json; %APPDATA% on Windows): not written";
  assert.equal(unsafeWriteRoot(fake([prose, "adds to the harnesses configured earlier; removes none"]), p, []), null);
});

test("directory touches behave as before", { skip: WIN }, () => {
  const p = project();
  mkdirSync(path.join(p, "elsewhere"));
  symlinkSync(path.join(p, "elsewhere"), path.join(p, "linked"));
  assert.equal(unsafeWriteRoot(fake(["linked/ (a, b)"]), p, []), "linked");
  assert.equal(unsafeWriteRoot(fake(["absent/ (a, b)"]), p, []), null);
  mkdirSync(path.join(p, "real"));
  assert.equal(unsafeWriteRoot(fake(["real/ (a)"]), p, []), null);
});

test("harness-less tool output roots are checked", { skip: WIN }, () => {
  const p = project();
  const touch = ["graphify-out/ (graph.json, GRAPH_REPORT.md)"];
  assert.equal(unsafeWriteRoot(fake(touch, null), p, []), null);
  mkdirSync(path.join(p, "elsewhere"));
  symlinkSync("elsewhere", path.join(p, "graphify-out"));
  assert.equal(unsafeWriteRoot(fake(touch, null), p, []), "graphify-out");
  rmSync(path.join(p, "graphify-out"));
  writeFileSync(path.join(p, "graphify-out"), "not a directory");
  assert.equal(unsafeWriteRoot(fake(touch, null), p, []), "graphify-out");
});

test("non-ENOENT lstat errors refuse an unsafe write root cleanly", () => {
  const p = project();
  const touch = ["graphify-out/ (graph.json, GRAPH_REPORT.md)"];
  const error = Object.assign(new Error("private OS detail"), { code: "EACCES" });
  const result = unsafeWriteRoot(fake(touch, null), p, [], {
    lstat: (target) => {
      if (path.basename(target) === "graphify-out") throw error;
      return { isSymbolicLink: () => false, isDirectory: () => true };
    },
  });
  assert.deepEqual(result, { path: "graphify-out", error: "EACCES" });
  assert.doesNotMatch(JSON.stringify(result), /private OS detail/);
  assert.match(unsafeWriteRootMessage({ name: "graphify" }, result), /could not inspect graphify-out.*EACCES.*Nothing was run\./);
});

test("a .gitattributes lstat error becomes a clean preflight refusal", () => {
  const p = project();
  const result = gitHooksPreflight(p, {
    withGitHooks: true,
    git: () => (args) => ({ status: 0, stdout: args[0] === "rev-parse" ? `${p}\n` : "", stderr: "" }),
    lstat: () => {
      throw Object.assign(new Error("permission denied"), { code: "EACCES" });
    },
  });
  assert.equal(result.ok, false);
  assert.match(result.message, /\.gitattributes could not be inspected \(EACCES\); nothing was run\./);
  assert.doesNotMatch(result.message, /    at /);
});
