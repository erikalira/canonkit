import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const flat = async (rel) => (await readFile(path.join(repo, rel), "utf8")).replace(/\s+/g, " ");

const ORDER = "project agent, project level, user agent, user level, inherit";
const STALE = "models show unavailable";

for (const rel of ["reference/agents-block.md", "skills/orchestrate/SKILL.md"]) {
  test(`model resolution order is documented in ${rel}`, async () => {
    assert.ok((await flat(rel)).includes(ORDER), `${rel} lacks: ${ORDER}`);
  });
}

for (const rel of ["reference/agents-block.md", "skills/orchestrate/SKILL.md", "reference/codex-block.md"]) {
  test(`${rel} no longer mentions "${STALE}"`, async () => {
    assert.ok(!(await flat(rel)).includes(STALE), `${rel} still contains "${STALE}"`);
  });
}
