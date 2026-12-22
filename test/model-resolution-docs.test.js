import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RENAMES } from "../bin/renames.js";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const flat = async (rel) => (await readFile(path.join(repo, rel), "utf8")).replace(/\s+/g, " ");

const ORDER = "project agent, project level, user agent, user level, inherit";
const STALE = "models show unavailable";

for (const rel of ["reference/agents-block.md", "skills/orchestrate/SKILL.md"]) {
  test(`model resolution order is documented in ${rel}`, async () => {
    assert.ok((await flat(rel)).includes(ORDER), `${rel} lacks: ${ORDER}`);
  });
}

test("the old-name fallback in skills/orchestrate/SKILL.md lists the renamed agents, in order, as bin/renames.js does", async () => {
  const text = await flat("skills/orchestrate/SKILL.md");
  const m = text.match(/pre-4\.0 persona name \(([^)]*)\) is that agent's entry/);
  assert.ok(m, "the fallback sentence is missing");
  const [oldPart, rolePart] = m[1].split(/, for /);
  const names = (s) =>
    s
      .replace(/\bin that order\b/, "")
      .split(/,\s*|\s+and\s+/)
      .map((n) => n.trim())
      .filter(Boolean);
  const olds = names(oldPart);
  const roles = names(rolePart);
  assert.deepEqual(olds, Object.keys(RENAMES));
  assert.deepEqual(roles, Object.values(RENAMES));
});

for (const rel of ["reference/agents-block.md", "skills/orchestrate/SKILL.md", "reference/codex-block.md"]) {
  test(`${rel} no longer mentions "${STALE}"`, async () => {
    assert.ok(!(await flat(rel)).includes(STALE), `${rel} still contains "${STALE}"`);
  });
}
