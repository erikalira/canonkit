// @ts-check
/**
 * Moving an installation made under the pre-4.0 names to the role names without
 * deleting or overwriting anything the person wrote.
 */
import { existsSync } from "node:fs";
import { lstat, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { RENAMES, formerName } from "./renames.js";

/** @param {string} file */
async function entryAt(file) {
  try {
    return await lstat(file);
  } catch (err) {
    if (/** @type {NodeJS.ErrnoException} */ (err).code === "ENOENT") return null;
    throw err;
  }
}

/**
 * Whether `file` holds something no install record covers and that differs from
 * what would be written: the person's, not CanonKit's.
 *
 * @param {any} manifest
 * @param {string} file
 * @param {string} content
 */
async function isUnowned(manifest, file, content) {
  await manifest.start();
  const spec = manifest.byPath.get(path.resolve(file));
  if (!spec || manifest.data.entries[spec.id]) return false;
  const info = await entryAt(file);
  if (!info) return false;
  return !info.isFile() || (await readFile(file, "utf8")) !== content;
}

/**
 * Write one user-level agent, unless the person already has a file of their own
 * under that name. Returns whether CanonKit's agent is there.
 *
 * @param {any} ctx
 * @param {string} file
 * @param {string} name
 * @param {string} content
 */
async function writeAgent(ctx, file, name, content) {
  if (ctx.manifest && (await isUnowned(ctx.manifest, file, content))) {
    ctx.log(`  kept ${file}: CanonKit did not write it, so CanonKit's ${name} was not installed`);
    return false;
  }
  await ctx.write(file, content);
  return true;
}

/**
 * Remove the old-named files an earlier version wrote and left unchanged, and
 * name the ones that stay. Run it after the replacements were written.
 *
 * @param {any} ctx
 * @param {any} manifest Its catalog marks old-named entries with `replacedBy`.
 * @param {{ reference?: boolean }} [options] Without `reference` no skill file is written.
 */
async function retireRenamed(ctx, manifest, { reference = true } = {}) {
  await manifest.start();
  for (const spec of manifest.catalog.values()) {
    if (!spec.replacedBy || !spec.owners.some((/** @type {string} */ owner) => manifest.targets.includes(owner))) continue;
    const file = manifest.target(spec);
    const info = await entryAt(file);
    const recorded = !!manifest.data.entries[spec.id];
    if (!info) {
      if (recorded) await manifest.retire(file);
      continue;
    }
    const replacement = manifest.catalog.get(spec.replacedBy);
    const newName = path.basename(replacement.relative);
    // The new file is missing from a CanonKit install when the person's own file
    // holds its place, or when this run copies no skills.
    // entryAt looks at the link itself: a dangling link is the person's file, not a gap.
    const replaced =
      manifest.data.entries[replacement.id] ||
      manifest.planned?.has(replacement.id) ||
      (!(await entryAt(manifest.target(replacement))) && (reference || !spec.relative.includes("orchestrate/roles/")));
    if (!replaced) {
      ctx.log(`  kept ${file}: CanonKit's ${newName} was not installed`);
      continue;
    }
    if (recorded && info.isFile() && (await manifest.retire(file))) continue;
    ctx.log(`  kept ${file}: a duplicate of ${newName}, edited or not recorded as written by CanonKit; delete it by hand if unwanted`);
  }
}

/**
 * Files in `dest` named after an agent in a way no current or retired catalog
 * entry covers, such as a Markdown copy in Codex's TOML folder.
 *
 * @param {string} dest
 * @param {{ name: string }[]} agents
 * @param {string} ext The extension this harness writes.
 */
async function olderCopies(dest, agents, ext) {
  const names = agents.flatMap(({ name }) => namesOf(name));
  const covered = new Set(names.map((name) => `${name}${ext}`));
  const entries = existsSync(dest) ? await readdir(dest, { withFileTypes: true }) : [];
  return entries.filter((e) => e.isFile() && !covered.has(e.name) && names.includes(e.name.toLowerCase().replace(/\.[^.]+$/, "")));
}

/** Every name a role's files may sit under. @param {string} name */
const namesOf = (name) => /** @type {string[]} */ ([name, formerName(name)].filter((n) => n !== undefined));

/**
 * Whether any of `agents` has a file, under either name.
 *
 * @param {{ name: string }[]} agents
 * @param {(name: string) => string} fileOf
 */
const installedFor = (agents, fileOf) => agents.some((agent) => namesOf(agent.name).some((name) => existsSync(fileOf(name))));

/** Old names of `agents`, paired with the role name. @param {{ name: string }[]} agents */
const formerAgents = (agents) =>
  Object.entries(RENAMES)
    .filter(([, role]) => agents.some((agent) => agent.name === role))
    .map(([old, role]) => ({ old, name: role }));

export { writeAgent, retireRenamed, olderCopies, namesOf, installedFor, formerAgents };
