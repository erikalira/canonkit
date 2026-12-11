// The shape bin/ was split into. Import cycles are not checked here: the
// repository's own lint rule (local/no-import-cycle, `npm run lint`) covers them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as cli from "../bin/cli.js";

const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "bin");
const sources = readdirSync(BIN)
  .filter((file) => file.endsWith(".js"))
  .map((file) => [file, readFileSync(path.join(BIN, file), "utf8")]);

test("no bin module imports cli.js", () => {
  const importers = sources.filter(([, code]) => /(?:\bfrom|\bimport\s*\(?)\s*["']\.\/cli\.js["']/.test(code)).map(([file]) => file);
  assert.deepEqual(importers, []);
});

test("cli.js keeps exporting the names its consumers import", () => {
  assert.deepEqual(Object.keys(cli).sort(), [
    "HONORED_FIELDS",
    "HOOK_FILES",
    "OPENCODE_PLUGIN",
    "applyBlock",
    "applySecurityAnswer",
    "chooseHarness",
    "chooseProjectItems",
    "chooseTargets",
    "claudeAgent",
    "codexAgent",
    "copilotAgent",
    "gitHooksPreflight",
    "main",
    "opencodeAgent",
    "parseAgent",
    "parseTool",
    "printInstallSummary",
    "readAgents",
    "readInstallCatalog",
    "readProjectBlock",
    "readTools",
    "renderRoutingBlock",
    "replaceProjectBlock",
    "resolveInstallProjectTarget",
    "sandboxGit",
    "summaries",
    "toolAdd",
    "unsafeWriteRoot",
    "unsafeWriteRootMessage",
  ]);
});

// A module that locates the package from its own URL breaks silently when it is
// moved. cli.js needs it to know it was run directly; paths.js finds the package
// for the others; stack-packs.js predates the split and stands alone.
test("only the known modules read import.meta.url", () => {
  const readers = sources.filter(([, code]) => code.includes("import.meta.url")).map(([file]) => file);
  assert.deepEqual(readers.sort(), ["cli.js", "paths.js", "stack-packs.js"]);
});
