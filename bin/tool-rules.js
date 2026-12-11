/**
 * The `Skill(<name>)` allow rules canonkit adds to a project's
 * `.claude/settings.json` for the skills a tool's setup generates, and their
 * removal. Ownership lives in the project's install receipt (`toolRules`): only
 * a rule canonkit added is ever removed.
 */
import path from "node:path";
import { safePath, readSecurityBytes, parseSecuritySettings, serializeSecurity } from "./security.js";
import { scopedSecurityManifest } from "./install-catalog.js";

const SETTINGS = ".claude/settings.json";

/** The rules a `tool add` for these harnesses writes: exact skill names, Claude Code only. */
const claudeSkillRules = (tool, harnesses = []) => (harnesses.includes("claude") ? tool.claudeSkills.map((name) => `Skill(${name})`) : []);

/** Reads the project settings, refusing a link, a non-file or a shape it cannot preserve. */
async function readToolSettings(project) {
  const file = path.join(project, ".claude", "settings.json");
  await safePath(file);
  const before = await readSecurityBytes(file);
  return { file, before, data: parseSecuritySettings(before, "project Claude settings") };
}

const serialize = (data, before) => {
  const text = before?.toString("utf8") ?? "";
  return serializeSecurity(data, text, /^[ \t]+(?=")/m.exec(text)?.[0]);
};

async function withReceipt(ctx, project, run) {
  const manifest = scopedSecurityManifest(ctx, project, ["claude"]);
  try {
    await manifest.load();
    return await run(manifest);
  } finally {
    await manifest.close();
  }
}

async function addSkillRules(ctx, project, name, rules) {
  if (!rules.length) return;
  await withReceipt(ctx, project, async (manifest) => {
    await manifest.start();
    const { file, before, data } = await readToolSettings(project);
    const allow = data.permissions?.allow ?? [];
    const added = rules.filter((rule) => !allow.includes(rule));
    if (!added.length) {
      ctx.log(`already current: ${SETTINGS} skill allow rules`);
      return;
    }
    const old = manifest.data.toolRules?.[name];
    const carried = (old?.rules ?? []).filter((rule) => allow.includes(rule));
    const { createdFile, createdPermissions, createdAllow } = carried.length
      ? old
      : { createdFile: before === null, createdPermissions: data.permissions === undefined, createdAllow: data.permissions?.allow === undefined };
    data.permissions ??= {};
    data.permissions.allow = [...allow, ...added];
    const record = { rules: [...carried, ...added], createdFile, createdPermissions, createdAllow };
    await manifest.writeToolRules(name, file, before, serialize(data, before), record);
    ctx.log(`Added to ${SETTINGS} permissions.allow: ${added.join(", ")}`);
  });
}

/** Removes what the receipt records for `name`. False when it records nothing. */
async function removeRecordedRules(ctx, manifest, project, name) {
  const record = manifest.data.toolRules?.[name];
  if (!record) return false;
  const { file, before, data } = await readToolSettings(project);
  const allow = data.permissions?.allow ?? [];
  // Only a rule that is still there exactly once was provably added by canonkit.
  const gone = record.rules.filter((rule) => allow.filter((entry) => entry === rule).length === 1);
  let after = before;
  if (gone.length) {
    data.permissions.allow = allow.filter((rule) => !gone.includes(rule));
    if (record.createdAllow && !data.permissions.allow.length) delete data.permissions.allow;
    if (record.createdPermissions && !Object.keys(data.permissions).length) delete data.permissions;
    after = record.createdFile && !Object.keys(data).length ? null : serialize(data, before);
    ctx.log(`${ctx.dryRun ? "would remove" : "Removing"} from ${SETTINGS} permissions.allow: ${gone.join(", ")}`);
  }
  if (!ctx.dryRun) await manifest.writeToolRules(name, file, before, after, null);
  return true;
}

const removeSkillRules = (ctx, project, name) => withReceipt(ctx, project, (manifest) => removeRecordedRules(ctx, manifest, project, name));

/** For `uninstall --project`. Returns 1 when some rules could not be removed; they stay recorded. */
async function removeAllSkillRules(ctx, manifest, project) {
  let status = 0;
  for (const name of Object.keys(manifest.data.toolRules ?? {})) {
    try {
      await removeRecordedRules(ctx, manifest, project, name);
    } catch (err) {
      ctx.log(`Retained ${name} skill allow rules: ${err.message}`);
      status = 1;
    }
  }
  return status;
}

/** Read-only, for doctor: every rule the project receipt records as added by canonkit. */
async function recordedSkillRules(project) {
  return withReceipt({ dryRun: true, log: () => {} }, project, (manifest) => Object.values(manifest.data.toolRules ?? {}).flatMap((record) => record.rules));
}

export { claudeSkillRules, readToolSettings, addSkillRules, removeSkillRules, removeAllSkillRules, recordedSkillRules };
