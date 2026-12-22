// The file-removing half of the role rename, on disposable roots only.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { readAgents } from "../bin/agents.js";
import { installCatalog } from "../bin/install-catalog.js";
import { InstallManifest } from "../bin/install-manifest.js";
import { retireRenamed, writeAgent } from "../bin/upgrade.js";

async function fixture(t) {
  // Canonical: the manifest refuses a link in any path segment, and macOS's
  // temp folder sits under /var, a link to /private/var.
  const home = await realpath(await mkdtemp(path.join(os.tmpdir(), "canonkit-upgrade-")));
  t.after(() => rm(home, { recursive: true, force: true }));
  const real = await installCatalog(await readAgents());
  const roots = Object.fromEntries(Object.keys(real.roots).map((name) => [name, path.join(home, name)]));
  const logs = [];
  const open = (dryRun = false) => new InstallManifest({ home, roots, catalog: real.catalog, targets: ["claude"], dryRun, log: (line) => logs.push(line) });
  const agent = (name) => path.join(roots.claude, "agents", `${name}.md`);
  await mkdir(path.join(roots.claude, "agents"), { recursive: true });
  return { logs, open, agent };
}

/** Run `action` under the lock, as one install does. */
async function session(manifest, action) {
  try {
    await manifest.start();
    return await action(manifest, { manifest, dryRun: manifest.dryRun, log: manifest.log, write: (file, bytes) => manifest.write(file, bytes) });
  } finally {
    await manifest.close();
  }
}

test("an upgrade removes only old-named files that were written and left unchanged", async (t) => {
  const { logs, open, agent } = await fixture(t);
  // archie: written then unchanged. bob: written then edited. quinn: only observed. gard: unrecorded.
  await session(open(), async (manifest) => {
    await manifest.write(agent("archie"), "old archie\n");
    await manifest.write(agent("bob"), "old bob\n");
    await writeFile(agent("quinn"), "old quinn\n");
    await manifest.write(agent("quinn"), "old quinn\n");
  });
  await writeFile(agent("bob"), "my own bob\n");
  await writeFile(agent("gard"), "old gard\n");
  const roles = ["architect", "software-engineer", "qa-reviewer", "security-reviewer"];
  const upgrade = async (manifest, ctx) => {
    for (const name of roles) await writeAgent(ctx, agent(name), name, `new ${name}\n`);
    await retireRenamed(ctx, manifest);
  };

  await session(open(true), upgrade);
  for (const name of ["archie", "bob", "quinn", "gard"]) assert.ok(existsSync(agent(name)), `${name} survives a dry run`);
  for (const name of roles) assert.ok(!existsSync(agent(name)), `${name} is not written by a dry run`);
  assert.ok(
    logs.some((line) => /would remove claude:file:agents\/archie\.md/.test(line)),
    logs.join("\n"),
  );

  logs.length = 0;
  await session(open(), upgrade);
  assert.ok(!existsSync(agent("archie")));
  assert.equal(await readFile(agent("bob"), "utf8"), "my own bob\n");
  assert.equal(await readFile(agent("quinn"), "utf8"), "old quinn\n");
  assert.equal(await readFile(agent("gard"), "utf8"), "old gard\n");
  for (const [old, name] of [
    ["bob", "software-engineer"],
    ["quinn", "qa-reviewer"],
    ["gard", "security-reviewer"],
  ])
    assert.ok(
      logs.some((line) => line.includes(`${old}.md`) && line.includes(`duplicate of ${name}.md`)),
      logs.join("\n"),
    );

  // A second run changes nothing and still names what was kept.
  await session(open(), upgrade);
  assert.equal(await readFile(agent("bob"), "utf8"), "my own bob\n");
});

test("a role name held by the person's file is kept, and so is the old agent it would replace", async (t) => {
  const { logs, open, agent } = await fixture(t);
  await session(open(), (manifest) => manifest.write(agent("archie"), "old archie\n"));
  await writeFile(agent("architect"), "mine\n");

  await session(open(), async (manifest, ctx) => {
    assert.equal(await writeAgent(ctx, agent("architect"), "architect", "new architect\n"), false);
    await retireRenamed(ctx, manifest);
  });

  assert.equal(await readFile(agent("architect"), "utf8"), "mine\n");
  assert.equal(await readFile(agent("archie"), "utf8"), "old archie\n");
  assert.ok(
    logs.some((line) => line.includes("CanonKit's architect was not installed")),
    logs.join("\n"),
  );
});
