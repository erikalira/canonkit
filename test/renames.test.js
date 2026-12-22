import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { readAgents } from "../bin/agents.js";
import { InstallManifest } from "../bin/install-manifest.js";
import { installCatalog, scopedSecurityManifest } from "../bin/install-catalog.js";
import { RENAMES, formerName, roleName } from "../bin/renames.js";

test("the rename table covers every shipped agent once and collides with no old name", async () => {
  const names = (await readAgents()).map((agent) => agent.name).sort();
  const roles = Object.values(RENAMES).sort();
  assert.deepEqual(roles, names);
  assert.equal(new Set(roles).size, roles.length);
  for (const role of roles) assert.equal(Object.hasOwn(RENAMES, role), false, `${role} is also an old name`);
  for (const [old, role] of Object.entries(RENAMES)) {
    assert.equal(formerName(role), old);
    assert.equal(roleName(old), role);
    assert.equal(roleName(role), role);
  }
  assert.equal(roleName("constructor"), "constructor");
});

test("a receipt naming any 3.4.0 catalog id is still readable", async () => {
  const ids = JSON.parse(await readFile(fileURLToPath(new URL("./fixtures/catalog-ids-3.4.0.json", import.meta.url)), "utf8"));
  const root = path.join(os.tmpdir(), "canonkit-renames-catalog");
  const global = new InstallManifest({ home: root, ...(await installCatalog(await readAgents())), targets: [] });
  const project = scopedSecurityManifest({ dryRun: true, log: () => {} }, root);
  for (const id of ids) {
    const manifest = id.startsWith("project:") ? project : global;
    const spec = manifest.catalog.get(id);
    assert.ok(spec, `${id} has no descriptor`);
    const entry = { id, root: spec.root, relative: spec.relative, kind: spec.kind, owners: spec.owners, provenance: "created", hash: "0".repeat(64) };
    assert.doesNotThrow(() => manifest.validate({ schemaVersion: 1, roots: manifest.roots, entries: { [id]: entry }, pending: null }), id);
  }
});
