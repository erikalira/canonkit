import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const flat = async (rel) => (await readFile(path.join(repo, rel), "utf8")).replace(/\s+/g, " ");

const ORDER = "project agent, project level, user agent, user level, inherit";
const STALE = "models show unavailable";

test("the inherited block triggers model selection without duplicating its procedure", async () => {
  const block = await flat("reference/agents-block.md");
  assert.ok(block.includes("Every planned dispatch names its model and effort"));
  assert.ok(block.includes("skills/orchestrate/SKILL.md"));
  assert.ok(!block.includes(ORDER));
});

test("model resolution order is documented in the orchestrate skill", async () => {
  assert.ok((await flat("skills/orchestrate/SKILL.md")).includes(ORDER));
});

for (const rel of ["reference/agents-block.md", "skills/orchestrate/SKILL.md", "reference/codex-block.md"]) {
  test(`${rel} no longer mentions "${STALE}"`, async () => {
    assert.ok(!(await flat(rel)).includes(STALE), `${rel} still contains "${STALE}"`);
  });
}
