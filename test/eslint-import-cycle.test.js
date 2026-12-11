import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Linter } from "eslint";

import importCycle from "../scripts/eslint-no-import-cycle.mjs";

const dir = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), "canonkit-cycle-")));
process.on("exit", () => rmSync(dir, { recursive: true, force: true }));

function lint(files, entry) {
  for (const [name, code] of Object.entries(files)) writeFileSync(path.join(dir, name), code);
  const config = { plugins: { local: { rules: { cycle: importCycle } } }, rules: { "local/cycle": "error" } };
  return new Linter({ cwd: dir }).verify(files[entry], config, { filename: path.join(dir, entry) }).map((m) => m.message);
}

test("reports a cycle through import and export-from, naming the chain", () => {
  const files = { "a.js": 'import "./b.js";\n', "b.js": 'export * from "./c.js";\n', "c.js": 'import "./a.js";\n' };
  assert.deepEqual(lint(files, "a.js"), ["Import cycle: a.js -> b.js -> c.js -> a.js"]);
});

test("reports a load-time require cycle, with or without the extension", () => {
  const files = { "d.js": 'const e = require("./e");\n', "e.js": 'module.exports = require("./d.js");\n' };
  assert.deepEqual(lint(files, "d.js"), ["Import cycle: d.js -> e.js -> d.js"]);
});

test("accepts shared dependencies and deferred loads", () => {
  const files = {
    "f.js": 'import "./g.js";\nimport "./h.js";\n',
    "g.js": 'import "./h.js";\n',
    "h.js": 'export const load = () => import("./f.js");\nfunction later() {\n  return require("./f.js");\n}\n',
  };
  assert.deepEqual(lint(files, "f.js"), []);
});
