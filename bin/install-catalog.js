/**
 * What canonkit may write and later remove: the catalog of tracked global and
 * project destinations that the install manifests are checked against.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { readdir } from "node:fs/promises";
import {
  DASHBOARD_DIR,
  claudeHome,
  codexHome,
  opencodeDir,
  copilotHome,
  HOOK_FILES,
  OPENCODE_PLUGIN,
  SKILLS_DIR,
  ROSTER,
  ROUTING,
  CODEX,
  OPENCODE,
} from "./paths.js";
import { filesUnder } from "./managed-files.js";
import { InstallManifest } from "./install-manifest.js";
import { undoSecurity, projectSecurityOwnership, projectStateDir, networkSecurityOwnership, undoNetworkSecurity } from "./security.js";
import { core, readAgents } from "./agents.js";
import { formerName } from "./renames.js";
import { unwireTrackedHooks, unwireTrackedPermissions } from "./hook-wiring.js";

// dashboard/dist is gitignored and built by `npm run dashboard:build` (prepack
// in a published package). Missing, it is not skipped: the catalog built from
// this list authorizes install and removal, so a silently shorter list would
// strand installed files. Fail with the fix instead of readdir's ENOENT.
async function dashboardDistributionFiles() {
  if (!existsSync(path.join(DASHBOARD_DIR, "dist", "index.html"))) {
    throw new Error(
      `The dashboard is not built: ${path.join(DASHBOARD_DIR, "dist", "index.html")} is missing. ` +
        "In a source checkout, run `npm run dashboard:build` first; in an installed package, reinstall canonkit.",
    );
  }
  return [
    "serve.js",
    "package.json",
    "execution-model.js",
    "activity.html",
    "THIRD_PARTY_NOTICES.md",
    ...(await filesUnder(path.join(DASHBOARD_DIR, "dist"))).map((file) => path.join("dist", file)),
  ];
}

// Every runtime canonkit can write for.
const TARGETS = ["claude", "codex", "opencode", "copilot"];

const PROJECT_CORE_NAMES = [
  "architect",
  "software-engineer",
  "security-reviewer",
  "performance-reviewer",
  "devops",
  "ux-reviewer",
  "qa-reviewer",
  "product-owner",
  "tech-writer",
  "harness-maintainer",
];
const FORMER_CORE_NAMES = PROJECT_CORE_NAMES.map(formerName);
// Role files of the orchestrate skill that were named after a persona.
const RENAMED_ROLE_FILES = {
  "bob-screens.md": "software-engineer-screens.md",
  "perry-measurement.md": "performance-reviewer-measurement.md",
  "pipe-operations.md": "devops-operations.md",
};
function scopedSecurityManifest(ctx, root, targets = ["claude", "codex"]) {
  const codexEntry = (name, extra = {}) => ({
    id: `project:file:.codex/agents/${name}.toml`,
    root: "project",
    relative: `.codex/agents/${name}.toml`,
    kind: "file",
    owners: ["codex"],
    preserveModified: true,
    ...extra,
  });
  const codexEntries = PROJECT_CORE_NAMES.flatMap((name) => [
    codexEntry(name),
    codexEntry(formerName(name), { replacedBy: `project:file:.codex/agents/${name}.toml` }),
  ]);
  return new InstallManifest({
    home: os.homedir(),
    roots: { project: root },
    catalog: [
      {
        id: "project:json:.claude/settings.json",
        root: "project",
        relative: ".claude/settings.json",
        kind: "json",
        owners: ["claude"],
        undo: undoSecurity,
        securityOwnership: projectSecurityOwnership,
      },
      ...codexEntries,
    ],
    stateDir: projectStateDir(os.homedir(), root),
    targets,
    dryRun: ctx.dryRun,
    log: ctx.log,
  });
}

// Only this catalog authorizes global destinations. A path found in a manifest
// is checked against it, never used as authority to read, write or delete.
// Before retiring a distributed artifact, retain its descriptor here (including
// owners/markers/undo). Old receipts must remain readable; never learn a path
// from the manifest to compensate for a removed package file.
const RETIRED_GLOBAL_ARTIFACTS = [
  // Pre-build dashboard versions installed dashboard/index.html. Keep its
  // descriptor so existing manifests remain valid; the running server now
  // serves the compiled dist/index.html, and this legacy copy is left intact.
  {
    id: "claude:file:canonkit-dashboard/index.html",
    root: "claude",
    relative: "canonkit-dashboard/index.html",
    kind: "file",
    owners: ["claude"],
    public: true,
  },
];
async function installCatalog(agents) {
  const roots = {
    home: path.resolve(os.homedir()),
    claude: claudeHome(),
    codex: codexHome(),
    opencode: path.resolve(opencodeDir()),
    copilot: copilotHome(),
    skills: path.join(os.homedir(), ".agents", "skills"),
  };
  const catalog = [];
  const add = (root, relative, kind, owners, extra = {}) => {
    relative = relative.split(path.sep).join("/");
    catalog.push({ id: `${root}:${kind}:${relative}`, root, relative, kind, owners, public: kind === "file", ...extra });
  };
  for (const harness of TARGETS) {
    const suffix = { claude: "md", codex: "toml", opencode: "md", copilot: "agent.md" }[harness];
    for (const agent of core(agents)) add(harness, `agents/${agent.name}.${suffix}`, "file", [harness]);
    for (const file of HOOK_FILES[harness] ?? []) add(harness, `${harness === "claude" ? "hooks" : "canonkit"}/${file}`, "file", [harness]);
  }
  // The files 3.x installed under persona names. Their descriptors stay, so old
  // receipts remain readable and install can retire the unchanged ones.
  const retired = (root, before, after, owners) => add(root, before, "file", owners, { preserveModified: true, replacedBy: `${root}:file:${after}` });
  for (const harness of TARGETS) {
    const suffix = { claude: "md", codex: "toml", opencode: "md", copilot: "agent.md" }[harness];
    for (const { name } of core(agents)) {
      const old = formerName(name);
      if (old) retired(harness, `agents/${old}.${suffix}`, `agents/${name}.${suffix}`, [harness]);
    }
  }
  for (const [before, after] of Object.entries(RENAMED_ROLE_FILES)) {
    retired("claude", `skills/orchestrate/roles/${before}`, `skills/orchestrate/roles/${after}`, ["claude"]);
    retired("skills", `orchestrate/roles/${before}`, `orchestrate/roles/${after}`, ["codex", "opencode"]);
    retired("copilot", `skills/orchestrate/roles/${before}`, `skills/orchestrate/roles/${after}`, ["copilot"]);
  }
  add("opencode", OPENCODE_PLUGIN.to, "file", ["opencode"], { plugin: true });
  add("claude", "hooks/meu-time-hook.js", "file", ["claude"]);
  for (const file of await dashboardDistributionFiles()) add("claude", `canonkit-dashboard/${file}`, "file", ["claude"]);
  for (const name of (await readdir(SKILLS_DIR, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name)) {
    if (!existsSync(path.join(SKILLS_DIR, name, "SKILL.md"))) continue;
    for (const file of await filesUnder(path.join(SKILLS_DIR, name))) {
      add("claude", `skills/${name}/${file}`, "file", ["claude"]);
      add("skills", `${name}/${file}`, "file", ["codex", "opencode"]);
      add("copilot", `skills/${name}/${file}`, "file", ["copilot"]);
    }
  }
  add("home", "AGENTS.md", "block", TARGETS, { markers: ROSTER });
  for (const [harness, file, markers] of [
    ["claude", "CLAUDE.md", ROUTING],
    ["codex", "AGENTS.md", CODEX],
    ["opencode", "AGENTS.md", OPENCODE],
  ]) {
    add(harness, file, "block", [harness], { markers });
  }
  add("claude", "settings.json", "json", ["claude"], {
    securityOwnership: networkSecurityOwnership,
    undo: (before, after, current, entry) => undoNetworkSecurity(before, after, unwireTrackedHooks(before, after, current, "claude"), entry),
  });
  add("codex", "hooks.json", "json", ["codex"], { undo: (before, after, current) => unwireTrackedHooks(before, after, current, "codex") });
  add("opencode", "opencode.json", "json", ["opencode"], { undo: unwireTrackedPermissions });
  for (const entry of RETIRED_GLOBAL_ARTIFACTS) {
    if (!catalog.some((current) => current.id === entry.id)) catalog.push(entry);
  }
  return { roots, catalog };
}

async function globalManifest(ctx, targets) {
  return new InstallManifest({
    home: os.homedir(),
    ...(await installCatalog(await readAgents())),
    targets,
    dryRun: ctx.dryRun,
    log: ctx.log,
    onChange: ctx.onChange,
  });
}

export { dashboardDistributionFiles, TARGETS, PROJECT_CORE_NAMES, FORMER_CORE_NAMES, scopedSecurityManifest, installCatalog, globalManifest };
