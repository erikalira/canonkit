#!/usr/bin/env node
/**
 * Install the agent team into the local Claude Code / Codex / OpenCode / GitHub Copilot runtime.
 *
 * Agent source lives in agents/<name>.md. Installation writes Claude frontmatter
 * and Codex TOML with the model choices resolved for each destination.
 *
 * This is the single implementation. The shell and PowerShell scripts under
 * scripts/ are wrappers around it. That is deliberate: the core/specialist
 * split used to be a literal list repeated in three installers, and keeping
 * those copies honest cost validate.sh an entire section. The split now lives
 * in each agent's own frontmatter (`tier:`), which is where the runtime
 * already reads `name` and `model`, and every installer derives from it.
 *
 * One dependency, and only for the install menu: `prompts` is imported when the
 * menu is shown and not otherwise, so an install that a flag or the lack of a
 * terminal decides runs on Node alone. Everything else stays dependency-free —
 * an installer that runs before you trust the repo should not ask you to trust
 * a dependency tree first.
 */
import os from "node:os";
import { realpathSync, existsSync, statSync, constants as fsc } from "node:fs";
import path from "node:path";
import { lstat, readFile, readdir, mkdir, writeFile, chmod, rename, rm, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { TARGETS, scopedSecurityManifest, dashboardDistributionFiles, globalManifest } from "./install-catalog.js";
import { formerName, roleName } from "./renames.js";
import { writeAgent, retireRenamed, olderCopies, namesOf, formerAgents } from "./upgrade.js";
import {
  repositoryRoot,
  isSandboxNullPlaceholder,
  safePath,
  parseProjectLocalSandboxSettings,
  collectEnvironment,
  parseSecuritySettings,
  compileNetworkSecurity,
  compileInstructionFiles,
  instructionFilesReason,
  isInstructionFilesKey,
  INSTRUCTION_FILES_FLOORS,
  atLeast,
  withModelsRead,
  detectRuntimeRoots,
  compileRuntimeReads,
  compileTelemetryRead,
  telemetryReadSymlink,
  projectStateDir,
  compileSecurity,
  TELEMETRY_READ_ITEM,
  SECURITY_SETTINGS,
  applyRuntimeReads,
  SECURITY_VERSION_FLOORS,
  TELEMETRY_EXPOSURE,
  serializeSecurity,
  readSettingsText,
  directoryBlocker,
} from "./security.js";
import {
  PACKAGE_ROOT,
  settingsPath,
  claudeHome,
  plain,
  codexHome,
  opencodeAgentsDir,
  copilotAgentsDir,
  DASHBOARD_DIR,
  ROUTING,
  REFERENCE_DIR,
  HOOK,
  HOOKS_DIR,
  ROSTER,
  CODEX,
  opencodeDir,
  OPENCODE,
  SKILLS_DIR,
  copilotHome,
  PROJECT_SPECIALISTS,
  HOOK_FILES,
  OPENCODE_PLUGIN,
} from "./paths.js";
import {
  printMissing,
  chooseHarness,
  readTools,
  activeTools,
  toolEnv,
  toolAdd,
  toolRemove,
  unsafeWriteRoot,
  unsafeWriteRootMessage,
  parseTool,
  gitHooksPreflight,
} from "./tools.js";
import { toolExec, gitIgnoreSandboxFiles, sandboxGit } from "./sandbox-files.js";
import {
  optionalBytes,
  securityDigest,
  copyKeepingLocal,
  readOwned,
  applyBlock,
  toEol,
  usesCrlf,
  syncBlock,
  filesUnder,
  readProjectAgents,
  replaceProjectBlock,
  readProjectBlock,
} from "./managed-files.js";
import { readWindowsRoots, resolveBin, binVersion, windowsOnlyHits, danglingHits } from "./exec.js";
import { migrateClaudeHooks, isCanonicalClaudeHook } from "./claude-hooks.js";
import { rowText, LEGEND } from "./change-rows.js";
import {
  readSettingsForWiring,
  refuseUnquotableCodexPath,
  readCodexHooksForWiring,
  codexHooksPath,
  readOpencodeConfigForWiring,
  refuseOpencodeBelow2,
  installCodexHooks,
  installOpencodeHooks,
  installHooks,
  upgradeFromMeuTime,
  isObject,
  wiringGaps,
  opencodeConfigPath,
  configuration,
  LEGACY,
} from "./hook-wiring.js";
import {
  warnIgnoredCodexModel,
  readAgents,
  core,
  claudeAgent,
  choiceFor,
  specialists,
  codexAgent,
  codexChoiceFor,
  opencodeAgent,
  copilotAgent,
  summaries,
  parseAgent,
} from "./agents.js";
import { readChoices, projectConfigPath, userConfigPath, projectRoot, refreshChoicesCopy, removeChoicesCopy, HONORED_FIELDS } from "./model-config.js";
import { readCatalog, catalogPath, HARNESSES as DISCOVERABLE } from "./model-discovery.js";
import { refresh as refreshModels, prepareRecommendedModels, setup as setupModels, show as showModels } from "./models-command.js";
import { removeManagedBlock } from "./install-manifest.js";
import { STACK_PACK_IDS, StackPackStore } from "./stack-packs.js";
import { renderRemainingItems, renderInstallReport } from "./install-report.js";
import { doctor } from "./doctor.js";
import { factoryCommand } from "./factory.js";

// What install wrote before OpenCode was a target, and still writes when no
// flag or menu says otherwise. OpenCode is opt-in: writing its global
// AGENTS.md also ends its fallback to ~/.claude/CLAUDE.md, which is not a
// change to make for someone who never asked for OpenCode.
const DEFAULT_TARGETS = ["claude", "codex"];

/**
 * Which runtimes to write for. A flag decides (`--claude`, `--codex`,
 * `--opencode`, `--copilot`, any combination); without one, a terminal gets the menu, and
 * anything else — a script, CI, the tests — gets the defaults, which is what
 * install did before the choice existed. Returns null when the menu is
 * cancelled: nothing is written. A terminal menu starts empty; non-terminal
 * runs keep the historic Claude + Codex defaults.
 */
async function chooseTargets(flags, { interactive = !!(process.stdin.isTTY && process.stdout.isTTY), prompt } = {}) {
  const picked = TARGETS.filter((t) => flags.includes(`--${t}`));
  if (picked.length) return picked;
  if (!interactive) return [...DEFAULT_TARGETS];

  const { default: prompts } = await import("prompts");
  const ask = prompt ?? prompts;
  const answer = await askInstallChoice(ask, {
    type: "multiselect",
    name: "targets",
    message: "Install the team for",
    choices: [
      { title: "Claude Code", value: "claude", selected: false, description: "~/.claude/agents, hooks, dashboard" },
      { title: "Codex", value: "codex", selected: false, description: "$CODEX_HOME (~/.codex), ~/.agents/skills" },
      { title: "OpenCode", value: "opencode", selected: false, description: "~/.config/opencode, ~/.agents/skills" },
      { title: "GitHub Copilot", value: "copilot", selected: false, description: "~/.copilot/agents, ~/.copilot/skills" },
    ],
    min: 1,
    hint: "space selects, enter confirms. Pick at least one.",
    // The hint already says how; prompts' own instruction block adds five lines
    // that a Windows terminal miscounts on redraw, leaving a copy of the header
    // behind on every keypress.
    instructions: false,
  });
  const targets = answer.value;
  return !answer.cancelled && targets?.length ? targets : null;
}

async function resolveInstallProjectTarget(cwd = process.cwd(), home = os.homedir()) {
  const target = realpathSync.native(cwd);
  const root = await repositoryRoot(target);
  const packageRoot = realpathSync.native(PACKAGE_ROOT);
  const homeRoot = realpathSync.native(home);
  const same = (a, b) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);
  if (!root || same(realpathSync.native(root), packageRoot) || same(target, homeRoot)) return null;
  return target;
}

function projectMenuName(project) {
  const name = path.basename(path.resolve(project));
  return name.length > 42 ? `…${name.slice(-41)}` : name;
}

async function chooseProjectItems(
  catalog,
  project,
  { interactive = !!(process.stdin.isTTY && process.stdout.isTTY), prompt, explicit = { tools: [], specialists: [], stacks: [] }, targets } = {},
) {
  const selected = {
    tools: [...new Set(explicit.tools)],
    specialists: [...new Set(explicit.specialists)],
    stacks: [...new Set(explicit.stacks)],
    toolHarnesses: {},
    skippedTools: [],
  };
  if (interactive && !selected.tools.length && !selected.specialists.length && !selected.stacks.length) {
    const ask = prompt ?? (async (config) => (await import("prompts")).default(config));
    const recommended = (category, item) => category === "tools" && ["graphify", "openspec"].includes(item.name);
    for (const [category, label, rows] of [
      ["tools", "Optional tools", catalog.tools],
      ["specialists", "Domain specialists", catalog.specialists],
      ["stacks", "Stack packs", catalog.stacks],
    ]) {
      const prompted = await askInstallChoice(ask, {
        type: "multiselect",
        name: category,
        message: `${label} for ${projectMenuName(project)}`,
        choices: rows.map((item) => {
          const tags = [...(recommended(category, item) ? ["recommended"] : []), ...(category === "tools" && item.missing ? ["not installed"] : [])];
          return {
            title: fitMenuLine(`${item.name}${tags.length ? ` (${tags.join(", ")})` : ""}`),
            value: item.name,
            // A recommended tool whose binary is missing starts unselected: selecting it
            // would only fail after everything else was applied.
            selected: recommended(category, item) && !item.missing,
            description: fitMenuLine([item.description, item.state, item.active ? "active" : ""].filter(Boolean).join(" · "), 74),
          };
        }),
        // Both variants must fit fitMenuLine's 78 columns.
        hint:
          category === "tools" && rows.some((item) => item.missing)
            ? "space toggles, enter confirms; none selected skips; missing tools are skipped"
            : "space toggles, enter confirms; none selected skips this category",
        instructions: false,
      });
      if (prompted.cancelled) return null;
      if (!Array.isArray(prompted.value)) {
        console.error("Input closed: nothing was installed.");
        return null;
      }
      selected[category] = prompted.value;
      if (category === "tools") {
        // Guidance before anything is written; the tool is skipped, not failed,
        // and stays in the report's remaining items.
        const missing = rows.filter((item) => item.missing && prompted.value.includes(item.name));
        for (const item of missing) {
          console.error(`\n${item.name} is not installed, so it was skipped; the rest of the install continues.`);
          printMissing(item.tool, project, toolExec());
          console.error("");
        }
        selected.skippedTools = missing.map((item) => item.name);
        selected.tools = prompted.value.filter((name) => !selected.skippedTools.includes(name));
      }
    }
  }
  const selectedHarnesses = targets && new Set(targets.map((target) => (target === "copilot" ? "github-copilot" : target)));
  for (const name of [...new Set(selected.tools)]) {
    const tool = catalog.tools.find((item) => item.name === name)?.tool;
    if (!tool?.harness) continue;
    if (selectedHarnesses) {
      selected.toolHarnesses[name] = tool.harness.allowed.filter((key) => selectedHarnesses.has(key));
      continue;
    }
    const choice = await chooseHarness(tool, null, { interactive, prompt });
    if (!choice) return null;
    selected.toolHarnesses[name] = choice.keys;
  }
  return selected;
}

async function chooseProjectScope(project, { interactive, noProject, prompt } = {}) {
  if (!project || noProject) return !noProject;
  if (!interactive) return true;
  const name = projectMenuName(project);
  console.log(`Project: ${name}`);
  console.log("Adds selected tools, specialists, and project model/security settings.");
  const ask = prompt ?? (async (question) => (await import("prompts")).default(question));
  const answer = await askInstallChoice(ask, {
    type: "select",
    name: "project-scope",
    message: `Set up ${name}?`,
    choices: [
      { title: "Yes, set up this project (recommended)", value: true },
      { title: "No, user level only", value: false },
    ],
    initial: 0,
    hint: "Enter sets up this project; choose No for user-level setup only.",
    instructions: false,
  });
  return answer.cancelled ? null : !!answer.value;
}

async function readProjectLocalSandbox(file) {
  try {
    const placeholder = await isSandboxNullPlaceholder(file);
    if (!placeholder) await safePath(file);
    const bytes = placeholder ? null : await optionalBytes(file);
    return parseProjectLocalSandboxSettings(bytes, { placeholder });
  } catch {
    // An unreadable or unsafe higher-precedence file makes the effective strict
    // profile unknown; it must not authorize a new auto-approval default.
    return { settings: {}, known: false };
  }
}

async function prepareSecurity(ctx, targets, { wireHooks = false, projectInScope = true } = {}) {
  if (!targets.includes("claude")) return null;
  const root = await repositoryRoot();
  const evidence = await collectEnvironment({ cwd: root ?? process.cwd(), dryRun: ctx.dryRun, windowsRoots: readWindowsRoots() });
  const globalFile = settingsPath();
  await safePath(globalFile);
  const globalBefore = await optionalBytes(globalFile);
  const userSettings = parseSecuritySettings(globalBefore, "user Claude settings");
  const migration = wireHooks ? null : migrateClaudeHooks(userSettings, claudeHome());
  const globalSource = migration?.data ?? userSettings;
  const globalPlan = {
    file: globalFile,
    before: globalBefore,
    migration,
    originalData: structuredClone(userSettings),
    sourceData: structuredClone(globalSource),
    ...compileUserSettings(globalSource, evidence),
  };
  globalPlan.rows = globalPlan.changes.map((key) => {
    const current = key.split(".").reduce((value, part) => value?.[part], globalSource);
    const recommended = key.split(".").reduce((value, part) => value?.[part], globalPlan.data);
    return {
      path: key,
      scope: "user",
      current: current ?? null,
      recommended,
      marker: current === undefined ? "+" : "->",
      reason: settingReason(key),
      answerKey: `user:${key}`,
      selectable: true,
    };
  });
  if (migration?.removed.length)
    globalPlan.rows.push({
      path: "hooks.legacyCanonkit",
      scope: "user",
      current: `${migration.removed.length} handlers`,
      recommended: "unregistered",
      marker: "->",
      reason: "legacy canonkit hook handlers are removed during native security setup",
      answerKey: "user:hooks.legacyCanonkit",
      selectable: true,
    });
  // Runtime read exceptions are only proposed here; the review step decides whether they are written.
  const detected =
    evidence.sandboxCapability === "available-unverified"
      ? withModelsRead(detectRuntimeRoots({ cwd: root ?? process.cwd(), windowsRoots: readWindowsRoots() }))
      : undefined;
  globalPlan.runtimeReads = compileRuntimeReads(migration?.data ?? userSettings, evidence, { detected });
  for (const root of globalPlan.runtimeReads.proposed)
    globalPlan.rows.push({
      path: `sandbox.filesystem.allowRead:${root.item}`,
      scope: "user",
      current: null,
      recommended: root.item,
      marker: "+",
      reason: `${root.label} needs this runtime read location`,
      answerKey: `runtime:${root.item}`,
      selectable: true,
    });
  // The telemetry read is opt-in: kept off `rows` and `runtimeReads`, so no recommended path can apply it.
  globalPlan.telemetryRead = compileTelemetryRead(migration?.data ?? userSettings, evidence, {
    claudeInstalled: true,
    symlinked: await telemetryReadSymlink(),
  });
  if (migration?.removed.length) globalPlan.changes.push("hooks.legacyCanonkit");
  let project = null;
  if (root) {
    const file = path.join(root, ".claude", "settings.json");
    const localFile = path.join(root, ".claude", "settings.local.json");
    await safePath(file);
    if (projectInScope) await safePath(projectStateDir(os.homedir(), root));
    const before = await optionalBytes(file);
    const settings = parseSecuritySettings(before, "project Claude settings");
    const migration = wireHooks ? null : migrateClaudeHooks(settings, claudeHome());
    if (projectInScope) {
      const local = await readProjectLocalSandbox(localFile);
      const sourceData = migration?.data ?? settings;
      project = {
        root,
        file,
        before,
        migration,
        originalData: structuredClone(settings),
        sourceData: structuredClone(sourceData),
        localFile,
        localSettings: local.settings,
        localSettingsKnown: local.known,
        ...compileSecurity(sourceData, evidence, { userSettings, projectLocalSettings: local.settings, projectLocalSettingsKnown: local.known }),
      };
      project.rows = project.rows.map((row) => ({ ...row, scope: "project", answerKey: `project:${row.path}` }));
      if (migration?.removed.length) {
        project.changes.push("hooks.legacyCanonkit");
        project.rows.push({
          path: "hooks.legacyCanonkit",
          scope: "project",
          current: `${migration.removed.length} handlers`,
          recommended: "unregistered",
          marker: "->",
          reason: "legacy canonkit hook handlers are removed during native security setup",
          answerKey: "project:hooks.legacyCanonkit",
          selectable: true,
        });
      }
    } else {
      project = {
        root,
        file,
        before,
        migration: null,
        sourceData: structuredClone(settings),
        localFile,
        localSettings: {},
        localSettingsKnown: true,
        changes: [],
        gaps: [],
        weaker: [],
        rows: [],
        unapplied: [],
        notConfigured: true,
        legacyLeft: migration?.removed ?? [],
      };
    }
  }
  return { evidence, global: globalPlan, project };
}

const TELEMETRY_ANSWER = "telemetry:~/.claude/canonkit-activity";
const TELEMETRY_SNIPPET = `  "sandbox": { "filesystem": { "allowRead": ["${TELEMETRY_READ_ITEM}"] } }`;
const AUTO_APPROVAL = "sandbox.autoAllowBashIfSandboxed";
const settingReason = (key) => SECURITY_SETTINGS.find((row) => row.key === key)?.reason || instructionFilesReason(key);
/**
 * The user-settings plan: the network row plus the Project instructions row, each switchable so
 * a customize answer can keep one and not the other. Both rows compile against the same source.
 */
function compileUserSettings(source, evidence, { network = true, instructions = true } = {}) {
  const net = compileNetworkSecurity(source, evidence);
  const files = compileInstructionFiles(source, evidence);
  let data = structuredClone(source);
  const changes = [];
  if (network) {
    data = net.data;
    changes.push(...net.changes);
  }
  if (instructions) {
    // Disjoint top-level keys from the network compiler (pluginConfigs vs sandbox).
    if (files.data.pluginConfigs !== undefined) data.pluginConfigs = files.data.pluginConfigs;
    changes.push(...files.changes);
  }
  return { data, changes, gaps: net.gaps, instructionsConditional: files.conditional && instructions };
}
const instructionsSnippet = (row) =>
  `  "pluginConfigs": { "${row.path.split(".")[1]}": { "options": { "instructionFiles": ${JSON.stringify(row.recommended)} } } }`;
const fitMenuLine = (value, width = 78) => (value.length <= width ? value : `${value.slice(0, width - 1)}…`);
const wrapText = (value, width = 78) => {
  const words = String(value).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    if (!line) line = word;
    else if (`${line} ${word}`.length <= width) line += ` ${word}`;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.join("\n");
};
const actionRowText = (action, row) => {
  const prefix = `${action} `;
  return `${prefix}${rowText({ ...row, label: row.path }, { padded: false, limit: 78 - prefix.length })}`;
};
function applySecurityAnswer(security, { securityAnswer = "default", selectedRows = [] } = {}) {
  if (!security) return security;
  if (securityAnswer === "default") {
    // No terminal and no --recommended: the Project instructions row changes what loads in every
    // project, so it needs an explicit answer and is never part of the unattended default.
    const global = security.global;
    global.data = compileUserSettings(global.sourceData, security.evidence, { instructions: false }).data;
    global.changes = global.changes.filter((key) => !isInstructionFilesKey(key));
    return security;
  }
  if (securityAnswer === "keep") {
    // The install plan starts with recommended changes already compiled. A
    // keep decision must disable those writes as well as leave proposed
    // runtime read exceptions unapplied.
    security.global.changes = [];
    if (security.project) security.project.changes = [];
    return security;
  }
  const selected = new Set(selectedRows);
  if (securityAnswer === "customize" && security.project && !security.project.notConfigured) {
    const auto = "project:sandbox.autoAllowBashIfSandboxed";
    const base = ["sandbox.enabled", "sandbox.failIfUnavailable", "sandbox.allowUnsandboxedCommands"]
      .map((key) => security.project.rows.find((row) => row.path === key && row.marker !== "="))
      .filter(Boolean);
    if (selected.has(auto) && base.some((row) => !selected.has(row.answerKey))) selected.delete(auto);
  }
  const checked = (row) => !!row && (securityAnswer === "recommended" || selected.has(row.answerKey) || selected.has(row.path));
  const project = security.project;
  if (project && !project.notConfigured) {
    const migration = project.migration;
    const migrationRow = project.rows.find((row) => row.path === "hooks.legacyCanonkit");
    const migrationSelected = !!migration && checked(migrationRow);
    const sourceData = migrationSelected ? migration.data : project.originalData;
    const answers = {};
    for (const row of project.rows) {
      if (row.path === "hooks.legacyCanonkit" || row.marker === "=" || !row.selectable) continue;
      answers[row.path] = checked(row);
    }
    const compiled = compileSecurity(sourceData, security.evidence, {
      userSettings: security.global.originalData,
      projectLocalSettings: project.localSettings,
      projectLocalSettingsKnown: project.localSettingsKnown,
      answers,
    });
    Object.assign(project, compiled, { sourceData: structuredClone(sourceData), migration: migrationSelected ? migration : null });
    if (migrationSelected) project.changes.push("hooks.legacyCanonkit");
    project.rows = [
      ...compiled.rows.map((row) => ({ ...row, scope: "project", answerKey: `project:${row.path}` })),
      ...(migrationRow ? [migrationRow] : []),
    ].filter(Boolean);
    project.legacyLeft = migrationSelected ? [] : (migration?.removed ?? []);
  }

  const global = security.global;
  const globalMigration = global.migration;
  const migrationRow = global.rows.find((row) => row.path === "hooks.legacyCanonkit");
  const migrationSelected = !!globalMigration && checked(migrationRow);
  const globalSource = migrationSelected ? globalMigration.data : global.originalData;
  const networkRow = global.rows.find((row) => row.path === "sandbox.network.strictAllowlist");
  const instructionsRow = global.rows.find((row) => isInstructionFilesKey(row.path));
  const network = compileUserSettings(globalSource, security.evidence, {
    network: !!networkRow && checked(networkRow),
    instructions: !!instructionsRow && checked(instructionsRow),
  });
  Object.assign(global, network, { sourceData: structuredClone(globalSource), migration: migrationSelected ? globalMigration : null });
  if (migrationSelected) global.changes.push("hooks.legacyCanonkit");
  const runtimeItems = (global.runtimeReads?.proposed ?? []).filter((root) => checked(global.rows.find((row) => row.answerKey === `runtime:${root.item}`)));
  if (runtimeItems.length) {
    global.data = applyRuntimeReads(
      global.data,
      runtimeItems.map((root) => root.item),
    );
    if (!global.changes.includes("sandbox.filesystem.allowRead")) global.changes.push("sandbox.filesystem.allowRead");
  }
  // Opt-in only: the customize menu's own answer. Never through checked() (which "recommended" satisfies) and never by path.
  if (securityAnswer === "customize" && global.telemetryRead?.proposed && selectedRows.includes(TELEMETRY_ANSWER)) {
    global.withoutTelemetry = { data: global.data, changes: [...global.changes] };
    global.data = applyRuntimeReads(global.data, [TELEMETRY_READ_ITEM]);
    global.telemetryApplied = true;
    if (!global.changes.includes("sandbox.filesystem.allowRead")) global.changes.push("sandbox.filesystem.allowRead");
  }
  return security;
}

/**
 * The link check of prepareSecurity ran before the prompts, so it is repeated right before the
 * writes. A folder that became a link (or cannot be checked) drops the telemetry entry only; the
 * rest of the user plan is still applied.
 */
async function recheckTelemetryRead(ctx, global) {
  if (!global?.telemetryApplied || !(await telemetryReadSymlink())) return;
  Object.assign(global, global.withoutTelemetry, { telemetryApplied: false });
  ctx.log(
    `WARN security telemetry-read: not added: ~/.claude or ${TELEMETRY_READ_ITEM} became a symbolic link, or could not be checked, after you chose it. The sandbox follows links, so the entry could expose the link target. To let sandboxed commands read it anyway, add this to sandbox.filesystem.allowRead in user Claude settings yourself:`,
  );
  ctx.log(TELEMETRY_SNIPPET);
}

function allSecurityRows(security) {
  return [...(security?.global?.rows ?? []), ...(security?.project?.rows ?? [])];
}

/** Resolve a security answer using arrow-key menus; no writes happen here. */
async function reviewSecurity(ctx, security, { interactive = false, securityAnswer, prompt, yes = false } = {}) {
  // Why nothing is asked, in the words of the run: --yes on a terminal is not "no terminal".
  const unasked = ctx.dryRun ? "dry run" : yes ? "--yes" : "no terminal";
  if (!security) return { securityAnswer: "default", selectedRows: [] };
  const runtime = security.global.runtimeReads;
  for (const item of runtime?.unhandled ?? [])
    ctx.log(`WARN security runtime-reads: ${item.item} (${item.label}) is not a known runtime location; no read exception was proposed for it`);
  for (const entry of (security.project?.weaker ?? []).filter((item) => item.source === "local" && item.path !== AUTO_APPROVAL)) {
    ctx.log(
      `WARN security project-local: ${entry.path} is ${entry.current} in this project's .claude/settings.local.json; set it to ${entry.recommended} there (${settingReason(entry.path)}). canonkit does not write that file`,
    );
  }
  const version = security.evidence.claudeVersion;
  if (version && !atLeast(version, INSTRUCTION_FILES_FLOORS.allSessions) && security.global.rows.some((row) => isInstructionFilesKey(row.path)))
    ctx.log(
      `WARN security project-instructions: before Claude Code ${INSTRUCTION_FILES_FLOORS.allSessions} some sessions (Amazon Bedrock, telemetry disabled) read CLAUDE.md files only, so this setting has no effect there until you update (${version} is installed)`,
    );
  const proposed = runtime?.proposed ?? [];
  const telemetry = security.global.telemetryRead;
  if (telemetry?.gaps.includes("telemetry-read-symlink")) {
    ctx.log(
      `WARN security telemetry-read: not offered: ~/.claude or ${TELEMETRY_READ_ITEM} is a symbolic link or could not be checked, and the sandbox follows links, so the entry could expose the link target. To let sandboxed commands read it anyway, add this to sandbox.filesystem.allowRead in user Claude settings yourself:`,
    );
    ctx.log(TELEMETRY_SNIPPET);
  }
  // Every path that cannot ask (Yes, keep current, --recommended, --yes, no terminal, dry run) says how to opt in.
  const telemetryHint = () => {
    if (!telemetry?.proposed) return;
    ctx.log(
      `RECOMMENDATION security telemetry-read: not added (opt-in, closed to sandboxed commands). To add it, choose "No, customize" in canonkit install, or put this in sandbox.filesystem.allowRead of user Claude settings:${telemetry.conditional ? ` (conditional on Claude >= ${SECURITY_VERSION_FLOORS.sandbox}, version not probed in dry run)` : ""}`,
    );
    ctx.log(TELEMETRY_SNIPPET);
  };
  if (!interactive && !securityAnswer) {
    const instructions = security.global.rows.find((row) => isInstructionFilesKey(row.path) && row.marker !== "=");
    if (instructions)
      ctx.log(
        `RECOMMENDATION security project-instructions: not written (${unasked}); use canonkit install --recommended to apply it, or put this in user Claude settings (${instructionFilesReason(instructions.path)}):`,
      );
    if (instructions) ctx.log(instructionsSnippet(instructions));
    telemetryHint();
    if (proposed.length) {
      const snippet = `  "sandbox": { "filesystem": { "allowRead": ${JSON.stringify(proposed.map((root) => root.item))} } }`;
      ctx.log(
        `RECOMMENDATION security runtime-reads: add these to sandbox.filesystem.allowRead in user Claude settings (${unasked}: not written; use canonkit install --recommended to apply them${runtime.conditional ? `; conditional on Claude >= ${SECURITY_VERSION_FLOORS.sandbox}, version not probed in dry run` : ""}):`,
      );
      ctx.log(snippet);
    }
    return { securityAnswer: "default", selectedRows: [] };
  }
  if (!securityAnswer) securityAnswer = "customize";
  if (["recommended", "keep"].includes(securityAnswer)) {
    if (securityAnswer === "keep") {
      const changes = allSecurityRows(security).filter((row) => row.marker !== "=" && row.answerKey && !row.answerKey.startsWith("runtime:"));
      if (changes.length) {
        ctx.log("RECOMMENDATION security settings (not written; apply with canonkit install --recommended):");
        for (const row of changes) ctx.log(rowTextForSecurity(row));
      }
      const instructions = changes.find((row) => isInstructionFilesKey(row.path));
      if (instructions) {
        ctx.log(
          "RECOMMENDATION security project-instructions: kept current; user Claude settings unchanged. To load ~/AGENTS.md next to a project CLAUDE.md, add this later:",
        );
        ctx.log(instructionsSnippet(instructions));
      }
      if (proposed.length) {
        const snippet = `  "sandbox": { "filesystem": { "allowRead": ${JSON.stringify(proposed.map((root) => root.item))} } }`;
        ctx.log(
          "RECOMMENDATION security runtime-reads: kept current; user Claude settings unchanged. Add these detected paths to sandbox.filesystem.allowRead later:",
        );
        ctx.log(snippet);
      }
    }
    telemetryHint();
    return { securityAnswer, selectedRows: [] };
  }
  if (securityAnswer !== "customize") throw new Error(`Unknown security answer: ${securityAnswer}`);
  const ask = prompt ?? (async (question) => (await import("prompts")).default(question));
  const answer = async (question) => {
    const result = await askInstallChoice(ask, question, { report: false });
    if (result.cancelled) throw Object.assign(new Error(result.message), { code: result.eof ? "INSTALL_INPUT_CLOSED" : "INSTALL_CANCELLED" });
    return result.value;
  };
  let selectedRows = [];
  if (proposed.length) {
    const add = await answer({
      type: "select",
      name: "security-runtime-reads",
      message: "Add detected runtime reads?",
      choices: [
        { title: "Yes, add them (recommended)", value: true },
        { title: "Keep current", value: false },
      ],
      initial: 0,
      hint: "Enter adds the listed runtime reads",
    });
    if (add) selectedRows.push(...proposed.map((root) => `runtime:${root.item}`));
  }
  if (telemetry?.proposed) {
    // Its own question, default off. The long text goes through ctx.log: menu messages are cut to one line.
    ctx.log(TELEMETRY_EXPOSURE);
    ctx.log("Alternative: run the dashboard from your own terminal, which needs no exception.");
    const result = await askInstallChoice(
      ask,
      {
        type: "select",
        name: "security-telemetry-read",
        message: `Let sandboxed commands read ${TELEMETRY_READ_ITEM}?`,
        choices: [
          { title: "Keep closed (recommended)", value: false },
          { title: `Add ${TELEMETRY_READ_ITEM} to allowRead`, value: true },
        ],
        initial: 0,
        hint: "Enter keeps it closed",
      },
      { report: false },
    );
    // Closed input declines; Ctrl-C aborts like every other security menu.
    if (result.cancelled && !result.eof) throw Object.assign(new Error(result.message), { code: "INSTALL_CANCELLED" });
    if (!result.cancelled && result.value === true) selectedRows.push(TELEMETRY_ANSWER);
  }
  const changes = allSecurityRows(security).filter((row) => row.selectable && row.marker !== "=" && !row.answerKey.startsWith("runtime:"));
  if (changes.length) {
    const choices = changes.map((row) => ({
      title: fitMenuLine(`${row.scope.toUpperCase()}  ${rowTextForSecurity(row)}`),
      value: row.answerKey,
      selected: true,
    }));
    const selected = await answer({
      type: "multiselect",
      name: "security-choices",
      message: "Security changes",
      choices,
      hint: "Unchecked keeps current; unchecking any sandbox row keeps auto-approval off.",
    });
    if (!Array.isArray(selected)) throw Object.assign(new Error("Input closed: nothing was installed."), { code: "INSTALL_INPUT_CLOSED" });
    selectedRows.push(...selected);
    const checked = new Set(selectedRows);
    const baseSandbox = ["sandbox.enabled", "sandbox.failIfUnavailable", "sandbox.allowUnsandboxedCommands"]
      .map((key) => security.project?.rows.find((row) => row.path === key && row.marker !== "="))
      .filter(Boolean);
    if (baseSandbox.some((row) => !checked.has(row.answerKey))) {
      checked.delete("project:sandbox.autoAllowBashIfSandboxed");
      selectedRows = [...checked];
      ctx.log(
        "WARN security coverage: auto-approval was not enabled because it requires the full sandbox profile; the selected sandbox settings leave the profile partial.",
      );
    }
  }
  return { securityAnswer: "customize", selectedRows };
}

function rowTextForSecurity(row) {
  return fitMenuLine(rowText({ ...row, label: row.path }, { padded: false }));
}

async function applyClaudeUserPlan(ctx) {
  const plan = ctx.networkSecurityPlan;
  if (!plan?.changes.length) return;
  await safePath(plan.file);
  if (securityDigest(await optionalBytes(plan.file)) !== securityDigest(plan.before))
    throw new Error("Concurrent edit of user Claude settings; security configuration was preserved");
  if (ctx.recommendedSetup) {
    const rows = (plan.rows ?? []).filter((row) => row.marker !== "=" && plan.changes.some((key) => row.path === key || row.path.startsWith(`${key}:`)));
    for (const row of rows) {
      ctx.log(actionRowText(`${ctx.dryRun ? "would apply" : "Applying"} user security:`, row));
      if (plan.instructionsConditional && isInstructionFilesKey(row.path))
        ctx.log(wrapText(`  (conditional on Claude >= ${INSTRUCTION_FILES_FLOORS.renamedPlugin}; version not probed in dry run)`));
    }
    if (plan.telemetryApplied)
      ctx.log(`${ctx.dryRun ? "would apply" : "Applying"} user Claude setting: sandbox.filesystem.allowRead += ${TELEMETRY_READ_ITEM}`);
  } else {
    for (const key of plan.changes)
      ctx.log(`${ctx.dryRun ? "would apply" : "Applying"} user Claude setting: ${key} (native modes and personal permissions preserved)`);
  }
  await ctx.writeAtomic(plan.file, serializeSecurity(plan.data, plan.before?.toString("utf8")).toString("utf8"));
}

async function planInstall(ctx, options = {}) {
  const targets = options.targets ?? DEFAULT_TARGETS;
  const projectInScope = options.projectInScope !== false;
  // Every selected harness and both security stores are validated before a
  // manifest lock/recovery or any distribution write begins.
  if (options.wireHooks && targets.includes("claude")) await readSettingsForWiring(settingsPath());
  if (options.wireHooks && targets.includes("codex")) {
    refuseUnquotableCodexPath();
    await readCodexHooksForWiring(codexHooksPath());
  }
  if (options.wireHooks && targets.includes("opencode")) {
    await readOpencodeConfigForWiring();
    if (!ctx.dryRun) refuseOpencodeBelow2();
  }
  warnIgnoredCodexModel(ctx);
  const security = await prepareSecurity(ctx, targets, { ...options, projectInScope });
  const codexRoot = projectInScope && targets.includes("codex") ? await repositoryRoot() : null;
  const projectRootForInstall = projectInScope ? (security?.project?.root ?? codexRoot) : null;
  const projectCodexChoices = projectInScope && codexRoot ? await readChoices(projectConfigPath(codexRoot), { project: true }) : null;
  const projectManifest = projectInScope && projectRootForInstall ? scopedSecurityManifest(ctx, projectRootForInstall, targets) : null;
  if (projectManifest) await projectManifest.load();
  for (const manifest of [ctx.manifest, projectManifest].filter(Boolean)) {
    for (const spec of manifest.catalog.values()) {
      // A retired name is only ever removed, and a link the person put there is theirs.
      if (spec.replacedBy || !spec.owners.some((owner) => targets.includes(owner))) continue;
      await safeAgentPath(manifest, spec);
    }
  }
  return {
    targets,
    security,
    projectInScope,
    projectRootForInstall,
    projectCodexChoices,
    projectManifest,
    close: async () => {
      await projectManifest?.close();
    },
    apply: async (securityDecision, { userModelChoices, userModelCatalog, choicesPlanned } = {}) => {
      applySecurityAnswer(security, securityDecision);
      const completed = [];
      try {
        // Fixed order: global distribution, then the current repository receipt.
        await ctx.manifest?.start();
        await projectManifest?.start();
        await recheckTelemetryRead(ctx, security?.global);
        const configured = {
          ...ctx,
          networkSecurityPlan: security?.global,
          hookWiringRequested: options.wireHooks === true,
          recommendedSetup: !!userModelChoices,
          choicesPlanned,
        };
        if (security && !options.wireHooks) {
          for (const [label, plan] of [
            ["user", security.global],
            ["project", security.project],
          ]) {
            if (!plan?.migration) continue;
            if (plan.migration.removed.length) {
              if (securityDecision.securityAnswer === "keep") {
                ctx.log(
                  `WARN migration ${label}: ${plan.migration.removed.length} canonical canonkit hook handler(s) remain in ${label} settings; apply with canonkit install --recommended`,
                );
              } else {
                ctx.log(
                  `${ctx.dryRun ? "would unregister" : "Unregistering"} ${plan.migration.removed.length} canonical canonkit hook handlers in ${label} settings`,
                );
              }
            }
            for (const key of plan.migration.ambiguous)
              ctx.log(`WARN migration ${label} ${key}: ambiguous canonkit command preserved; inspect /hooks manually`);
          }
          await applyClaudeUserPlan(configured);
          if (!ctx.dryRun && security.global.changes.length) completed.push("user Claude settings");
        }
        await installDistribution(configured, { ...options, userModelChoices, userModelCatalog });
        if (projectManifest && targets.includes("codex")) {
          await installProjectCodex(ctx, projectManifest, projectRootForInstall, projectCodexChoices, {
            userChoices: userModelChoices,
            catalog: userModelCatalog,
          });
        }
        if (security) {
          for (const gap of security.global.gaps) ctx.log(`WARN security network: ${gap}`);
          const project = security.project;
          if (!project) ctx.log("WARN security project: no project here; project security not set up, and user settings do not cover it");
          else if (project.notConfigured) {
            ctx.log(`WARN security project: not configured for this project (${project.root}); install again with project setup selected to apply it`);
            if (project.legacyLeft?.length)
              ctx.log(
                `WARN migration project: this project still has ${project.legacyLeft.length} legacy canonkit hook handler(s); setting up this project during install removes them`,
              );
          } else {
            ctx.log(`Project security (${project.root}):`);
            for (const key of project.changes) {
              if (userModelChoices) {
                const row = project.rows.find((item) => item.path === key);
                if (row) ctx.log(actionRowText(`${ctx.dryRun ? "would apply" : "Applying"} project security:`, row));
                else ctx.log(`${ctx.dryRun ? "would apply" : "Applying"} project security: ${key}`);
              } else ctx.log(`${ctx.dryRun ? "would apply" : "Applying"} project security: ${key}`);
            }
            for (const row of project.unapplied ?? []) {
              const current = row.current === null ? "is not set" : `remains ${JSON.stringify(row.current)}`;
              ctx.log(`RECOMMENDATION security: ${row.path} ${current}; ${row.reason}. Apply with canonkit install --recommended`);
            }
            const hasAutoApprovalChoice =
              project.data.sandbox?.autoAllowBashIfSandboxed !== undefined ||
              project.localSettings.sandbox?.autoAllowBashIfSandboxed !== undefined ||
              security.global.data.sandbox?.autoAllowBashIfSandboxed !== undefined;
            const localSandbox = project.localSettings?.sandbox ?? {};
            const localKeepsStrictProfile =
              project.localSettingsKnown &&
              localSandbox.enabled !== false &&
              localSandbox.failIfUnavailable !== false &&
              localSandbox.allowUnsandboxedCommands !== true;
            if (
              ctx.dryRun &&
              localKeepsStrictProfile &&
              !hasAutoApprovalChoice &&
              project.environment?.versionEvidence === "not-probed-dry-run" &&
              project.environment.platform !== "win32"
            ) {
              // A dry run deliberately does not probe Claude or infer sandbox
              // support from PATH. Still show the conditional catalog row so the
              // preview makes the recommended setting visible.
              const conditional = rowText(
                {
                  label: "sandbox.autoAllowBashIfSandboxed",
                  current: "unset",
                  recommended: true,
                  marker: "+",
                },
                { padded: false },
              );
              ctx.log(`would apply project security: ${conditional}`);
              ctx.log(wrapText(`  (conditional on Claude >= ${SECURITY_VERSION_FLOORS.sandbox} and OS sandbox support; version not probed in dry run)`));
            }
            if (project.gaps.includes("sandbox-autoapproval-disabled-under-strict-profile")) {
              const target =
                project.localSettings.sandbox?.autoAllowBashIfSandboxed === false
                  ? "this project's .claude/settings.local.json"
                  : project.data.sandbox?.autoAllowBashIfSandboxed === false
                    ? "this project's .claude/settings.json"
                    : "user Claude settings";
              ctx.log(
                `RECOMMENDATION security approval: set sandbox.autoAllowBashIfSandboxed to true in ${target} for the strict sandbox profile; the explicit false was preserved.`,
              );
            }
            await safePath(project.file);
            if (securityDigest(await optionalBytes(project.file)) !== securityDigest(project.before))
              throw new Error("Concurrent edit of project settings; security configuration was preserved");
            if (project.changes.length) await projectManifest.write(project.file, serializeSecurity(project.data, project.before?.toString("utf8")));
            if (!ctx.dryRun && project.changes.length) completed.push("project Claude settings");
            for (const gap of project.gaps) {
              if (gap === "sandbox-autoapproval-requires-full-sandbox-profile")
                ctx.log("WARN security coverage: auto-approval was not enabled because it requires the full sandbox profile");
              else ctx.log(`WARN security coverage: ${gap}`);
            }
          }
          if (ctx.dryRun) ctx.log("Security version/runtime checks not executed in dry run; effective coverage unknown");
          if (security.evidence.versionEvidence === "windows-binary-ignored")
            ctx.log(
              `WARN security claude: a Windows copy at ${plain(security.evidence.ignoredWindowsBinary)} was ignored (it reads Windows settings, not these), so its version is unknown and version-gated settings are not added or updated by this install (existing ones are kept); install Claude Code inside WSL and re-run`,
            );
          ctx.log("Check native permissions and security coverage: npx canonkit doctor");
        }
      } catch (err) {
        if (completed.length)
          ctx.log(
            `Partial installation: completed ${completed.join(" and ")}; later stages did not complete. Receipts and private snapshots remain; fix the reported condition and re-run install. Removed hook registrations were not restored.`,
          );
        throw err;
      } finally {
        await projectManifest?.close();
      }
    },
  };
}

function interactiveHeading(title) {
  const line = `── ${title} ──────────`;
  return process.stdout.isTTY && !Object.hasOwn(process.env, "NO_COLOR") && process.env.TERM !== "dumb" ? `\u001b[1m${line}\u001b[0m` : line;
}

function printRecommendedSetup(ctx, modelPlan, security, projectInScope) {
  const modelRows = modelPlan?.rows ?? [];
  const allUserSecurityRows = security?.global?.rows ?? [];
  const allProjectSecurityRows = projectInScope ? (security?.project?.rows ?? []) : [];
  const securityComplete = allProjectSecurityRows.length > 0 && allProjectSecurityRows.every((row) => row.marker === "=");
  const userRows = [...modelRows, ...allUserSecurityRows.filter((row) => row.marker !== "=").map((row) => ({ ...row, label: row.path }))];
  const projectRows = projectInScope ? allProjectSecurityRows.filter((row) => row.marker !== "=").map((row) => ({ ...row, label: row.path })) : [];
  const allRows = [...modelRows, ...allUserSecurityRows, ...allProjectSecurityRows];
  ctx.log(interactiveHeading("Recommended setup"));
  ctx.log("");
  ctx.log(LEGEND);
  ctx.log("");
  ctx.log("USER · Models");
  if (modelRows.length) {
    const labelWidth = Math.max(...modelRows.map((row) => row.label.length));
    for (const row of modelRows) ctx.log(`  ${rowText({ ...row, label: row.label.padEnd(labelWidth) }, { limit: 76 })}`);
  } else ctx.log("  no model changes");
  ctx.log("");
  ctx.log("USER · Security");
  const userSecurityRows = userRows.filter((row) => !modelRows.includes(row));
  if (userSecurityRows.length) for (const row of userSecurityRows) ctx.log(`  ${rowText(row, { limit: 76 })}`);
  else ctx.log("  no user security changes");
  ctx.log("");
  ctx.log("PROJECT · Security");
  if (!projectInScope) ctx.log("  not set up");
  else if (projectRows.length) for (const row of projectRows) ctx.log(`  ${rowText(row, { limit: 76 })}`);
  else ctx.log("  no project changes");
  if (securityComplete) {
    ctx.log("  ✓ Already at the recommended profile");
  }
  const counts = { replaced: 0, added: 0, matched: 0, unresolved: 0 };
  for (const row of allRows) {
    if (row.marker === "->") counts.replaced++;
    else if (row.marker === "+") counts.added++;
    else if (row.marker === "=") counts.matched++;
    else if (row.marker === "!") counts.unresolved++;
  }
  ctx.log("");
  ctx.log(`${counts.replaced + counts.added} changes · ${counts.replaced} replaced · ${counts.added} added`);
  ctx.log(`${counts.matched} already recommended${counts.unresolved ? ` · ! ${counts.unresolved} unresolved` : ""}`);
  ctx.log("");
  return { userRows, projectRows, allRows };
}

async function askInstallChoice(prompt, question, { report = true } = {}) {
  const ask = prompt ?? (async (config) => (await import("prompts")).default(config));
  const configuration = {
    ...question,
    message: fitMenuLine(question.message ?? ""),
    hint: question.hint ? fitMenuLine(question.hint) : question.hint,
    choices: question.choices?.map((choice) => ({
      ...choice,
      title: fitMenuLine(choice.title ?? ""),
      description: choice.description ? fitMenuLine(choice.description, 74) : choice.description,
    })),
    instructions: false,
  };
  const answer = await ask(configuration);
  if (answer === undefined || answer === null) {
    const message = "Cancelled: nothing was installed.";
    if (report) console.error(message);
    return { cancelled: true, message };
  }
  if (typeof answer === "object") {
    if (!Object.hasOwn(answer, question.name)) {
      const message = "Input closed: nothing was installed.";
      if (report) console.error(message);
      return { cancelled: true, eof: true, message };
    }
    if (answer[question.name] === undefined) {
      const message = "Input closed: nothing was installed.";
      if (report) console.error(message);
      return { cancelled: true, eof: true, message };
    }
    if (answer[question.name] === null) {
      const message = "Cancelled: nothing was installed.";
      if (report) console.error(message);
      return { cancelled: true, message };
    }
    return { value: answer[question.name] };
  }
  return { value: answer };
}

function printInstallSummary(ctx, { targets, projectItems, projectInScope, modelPlan, customModelPlan, setupAnswer, security, securityDecision }) {
  ctx.log(interactiveHeading("Review installation"));
  ctx.log("");
  ctx.log("USER");
  ctx.log(
    fitMenuLine(
      `  Harnesses: ${targets.map((target) => ({ claude: "Claude Code", codex: "Codex", opencode: "OpenCode", copilot: "GitHub Copilot" })[target]).join(", ")}`,
    ),
  );
  let legendPrinted = false;
  const printLegend = () => {
    if (!legendPrinted) ctx.log(`  ${LEGEND}`);
    legendPrinted = true;
  };
  if (setupAnswer === "keep") ctx.log("  Models: unchanged (kept current)");
  else if (setupAnswer === "recommended" && modelPlan?.rows.length && modelPlan.rows.every((row) => row.marker === "=")) ctx.log("  Models: unchanged");
  else if (setupAnswer === "recommended" && modelPlan?.rows.length) {
    printLegend();
    for (const row of modelPlan.rows) ctx.log(fitMenuLine(`  ${rowText(row, { limit: 76 })}`));
  } else if (setupAnswer === "customize" && customModelPlan?.apply) {
    ctx.log("  Model choices: customized");
  }
  const userSecurity = security?.global?.rows ?? [];
  const selected = new Set(securityDecision?.selectedRows ?? []);
  const visibleUserSecurity =
    setupAnswer === "keep"
      ? []
      : userSecurity.filter((row) => setupAnswer === "recommended" || setupAnswer === "default" || selected.has(row.answerKey) || selected.has(row.path));
  if (setupAnswer === "keep") ctx.log("  Security: unchanged (kept current)");
  else if (setupAnswer === "recommended" && userSecurity.length && userSecurity.every((row) => row.marker === "=")) ctx.log("  Security: unchanged");
  else if (visibleUserSecurity.length) {
    printLegend();
    for (const row of visibleUserSecurity) ctx.log(fitMenuLine(`  ${rowText({ ...row, label: row.path }, { limit: 76 })}`));
  } else if (!modelPlan?.rows.length) ctx.log("  Models: unchanged");
  if (setupAnswer === "customize" && selected.has(TELEMETRY_ANSWER))
    ctx.log(`  + sandbox.filesystem.allowRead: ${TELEMETRY_READ_ITEM} (sandboxed commands can read your activity history)`);

  ctx.log("");
  ctx.log("PROJECT");
  if (!projectInScope) ctx.log("  not set up");
  else {
    const itemNames = [...(projectItems?.tools ?? []), ...(projectItems?.specialists ?? []), ...(projectItems?.stacks ?? [])];
    if (itemNames.length) ctx.log(fitMenuLine(`  Items: ${itemNames.join(", ")}`));
    else ctx.log("  No project items selected");
    if (projectItems?.skippedTools?.length) ctx.log(fitMenuLine(`  Skipped (not installed): ${projectItems.skippedTools.join(", ")}`));
    const projectSecurity = security?.project?.rows ?? [];
    const visibleProjectSecurity =
      setupAnswer === "keep"
        ? []
        : projectSecurity.filter((row) => setupAnswer === "recommended" || setupAnswer === "default" || selected.has(row.answerKey) || selected.has(row.path));
    if (setupAnswer === "keep") ctx.log("  Security: unchanged (kept current)");
    else if (setupAnswer === "recommended" && projectSecurity.length && projectSecurity.every((row) => row.marker === "=")) ctx.log("  Security: unchanged");
    else if (visibleProjectSecurity.length) {
      printLegend();
      for (const row of visibleProjectSecurity) ctx.log(fitMenuLine(`  ${rowText({ ...row, label: row.path }, { limit: 76 })}`));
    } else if (security?.project?.notConfigured) ctx.log("  Security: not set up");
    else ctx.log("  No project security changes");
  }
  ctx.log("");
}

/**
 * Name the ~/.agents/<old>.md copies that 2.0 wrote. Nothing records them and no
 * current source matches an old name, so deleting them is the person's call.
 */
function reportAgentsLeftovers(ctx, coreAgents) {
  for (const { old, name } of formerAgents(coreAgents)) {
    const file = path.join(os.homedir(), ".agents", `${old}.md`);
    if (existsSync(file)) ctx.log(`  kept ${file}: a 2.0 leftover that duplicates ${name}; delete it by hand if unwanted`);
  }
}

/**
 * A specialist left at user level is available in every project and silently
 * defeats the per-project rule. Removing it is what actually enforces the split.
 * Only names this repo owns are touched, and an old-named one is only reported.
 */
async function dropStraySpecialists(ctx, agents, dest, ext) {
  for (const agent of specialists(agents)) {
    for (const name of namesOf(agent.name)) {
      const stray = path.join(dest, `${name}${ext}`);
      if (!existsSync(stray)) continue;
      if (ctx.manifest || name !== agent.name) {
        ctx.log(`  preserved untracked user-level specialist: ${stray}${name === agent.name ? "" : ` (now ${agent.name})`}`);
        continue;
      }
      await ctx.remove(stray);
      ctx.log(`  removed specialist left at user level: ${name}${ext}`);
    }
  }
}

async function installDistribution(ctx, options = {}) {
  const reference = options.reference !== false;
  const wire = options.wireHooks === true;
  const targets = options.targets ?? DEFAULT_TARGETS;
  const claude = targets.includes("claude");
  const codex = targets.includes("codex");
  const opencode = targets.includes("opencode");
  const copilot = targets.includes("copilot");
  // Each harness's wiring is written only for a harness in the install: wiring
  // one the person said no to would be writing it anyway.
  const agents = await readAgents();
  // Before anything is written, for every harness: a settings.json, hooks.json
  // or opencode.json --wire-hooks would have to guess about, or an OpenCode the
  // plugin cannot run in, stops the whole install, so a refusal leaves no
  // half-install.
  if (wire && claude) await readSettingsForWiring(settingsPath());
  if (wire && codex) {
    refuseUnquotableCodexPath();
    await readCodexHooksForWiring(codexHooksPath());
  }
  if (wire && opencode) {
    await readOpencodeConfigForWiring();
    // A dry run starts no program, `opencode --version` included.
    if (ctx.dryRun) ctx.log("would check that opencode --version is 2 or later (not run in a dry run)");
    else refuseOpencodeBelow2();
  }

  // User-level agents follow the user's choices only: a project's choices
  // reach them through dispatch parameters, never by rewriting them here.
  // Read before any write, so a file this version cannot trust stops the install.
  const userChoices = claude || codex ? (options.userModelChoices ?? (await readChoices(userConfigPath()))) : null;
  if (!options.userModelChoices) await discoverModels(ctx, targets);
  const codexCatalog = codex ? (options.userModelCatalog ?? (await readCatalog(catalogPath()).catch(() => null))) : null;

  // Claude Code reads ~/.claude/agents only; no verified harness reads
  // ~/.agents/<agent>.md, so install no longer writes it (doctor warns on leftovers).
  const dests = claude ? [path.join(claudeHome(), "agents")] : [];

  for (const dest of dests) {
    await ctx.mkdir(dest);
    let installed = 0;
    for (const agent of core(agents)) {
      const content = claudeAgent(agent, choiceFor(agent, "claude", { user: userChoices }));
      if (await writeAgent(ctx, path.join(dest, `${agent.name}.md`), agent.name, content)) installed++;
    }
    ctx.log(`Installed ${installed} agents -> ${dest}`);
    await dropStraySpecialists(ctx, agents, dest, ".md");
  }

  // 2.0 also copied the core agents to ~/.agents/<agent>.md, which no harness reads.
  if (claude) reportAgentsLeftovers(ctx, core(agents));

  if (codex) {
    await installCodex(ctx, agents, path.join(codexHome(), "agents"), { userChoices, record: codexCatalog?.harnesses?.codex });
    await installCodexHooks(ctx, { wire });
  }
  if (opencode) {
    await installOpencode(ctx, agents, opencodeAgentsDir());
    await installOpencodeHooks(ctx, { wire });
  }
  if (copilot) await installCopilot(ctx, agents, copilotAgentsDir());
  if (claude) {
    const planned = await installHooks(ctx, path.join(claudeHome(), "hooks"), { wire });
    await upgradeFromMeuTime(ctx, claudeHome(), { wire, planned });
    await installDashboard(ctx, path.join(claudeHome(), "canonkit-dashboard"));
  }

  if (reference) {
    ctx.log("");
    await syncReference(ctx, targets);
  } else if (claude && !wire) {
    // --no-reference skips distribution, but a migration must retire stale
    // claims in an already installed kit block, including a retry after a
    // partial migration. Never create a new block here.
    await syncClaudeRouting(ctx, { existingOnly: true });
  }

  // After the skills, which the copy lives among. A step that saves new choices
  // later in this run refreshes it again.
  const planned = reference && (ctx.choicesPlanned || Object.keys(userChoices?.harnesses ?? {}).length > 0);
  if (claude) await refreshChoicesCopy(ctx, { planned });

  // Last, so every replacement is written before an old-named file goes.
  if (ctx.manifest) await retireRenamed(ctx, ctx.manifest, { reference });

  ctx.log("");
  ctx.log("Core installed.");
  if (options.showProjectHint) ctx.log("Project items: run npx canonkit list to see optional tools, specialists and stack packs.");
  // doctor checks the Claude Code half (the agents, the blocks and the hook),
  // plus the Codex hook where one is installed. Without Claude Code its rows
  // would all FAIL, so a Codex-only install is not pointed at it.
  if (claude) ctx.log("Check the install (agents, blocks, hook wiring, config): npx canonkit doctor");
}

/**
 * Refresh the model catalog for the harnesses being installed, so `models
 * setup` and doctor compare against what is installed now. Advice only: a
 * failure is a warning, and a dry run starts no program.
 */
async function discoverModels(ctx, targets) {
  const harnesses = targets.filter((t) => DISCOVERABLE.includes(t));
  if (!harnesses.length) return;
  try {
    await refreshModels(ctx, { harnesses, keepWithin: 24 * 60 * 60 * 1000 });
  } catch (err) {
    ctx.log(`WARN model discovery: ${err.message}; agents keep their configured choices or inherit`);
  }
}

/**
 * Write the core team as Codex custom agents. Same split as everywhere else:
 * core at user level, specialists per project.
 */
async function installCodex(ctx, agents, dest, { userChoices, record } = {}) {
  await ctx.mkdir(dest);
  let installed = 0;
  for (const agent of core(agents)) {
    const content = codexAgent(agent, codexChoiceFor(agent, { user: userChoices }, record, ctx));
    if (await writeAgent(ctx, path.join(dest, `${agent.name}.toml`), agent.name, content)) installed++;
  }
  ctx.log(`Installed ${installed} agents -> ${dest}`);
  await dropStraySpecialists(ctx, agents, dest, ".toml");

  // Your own Codex agents live here too and are none of this installer's
  // business. The one thing worth saying is narrower: a file that looks like an
  // older copy of an agent this repo owns, in a format Codex does not load from
  // here — which leaves a second, divergent version of that agent lying around.
  // Reported, never removed: the name is not one this repo claims, so deleting
  // it is not an installer's decision to make.
  const stale = await olderCopies(dest, agents, ".toml");

  if (stale.length) {
    ctx.log(`  possible older copies of agents this repo owns: ${stale.map((e) => e.name).join(", ")}`);
    ctx.log("  Codex does not load these — remove them yourself once you have checked.");
  }
}

/**
 * Refuse a link anywhere on an agent file's path, except that a link (or other
 * non-regular file) sitting at the agent file itself, with no install record,
 * is the person's own: its folder is checked and the file is left for
 * `writeAgent` to keep and report. Nothing is ever read or written through it.
 * A recorded file keeps the strict check.
 */
async function safeAgentPath(manifest, spec) {
  const file = manifest.target(spec);
  const isAgentFile = /^[^:]+:file:(?:\.codex\/)?agents\//.test(spec.id);
  if (!isAgentFile) return safePath(file);
  await manifest.start();
  if (manifest.data.entries[spec.id]) return safePath(file);
  const info = await lstat(file).catch(() => null);
  // Only a link at the file itself is tolerated; everything else gets the full check.
  if (!info?.isSymbolicLink()) return safePath(file);
  const folder = path.dirname(file);
  await safePath(folder);
  if (!(await lstat(folder)).isDirectory()) throw new Error("Security destination has a non-directory parent");
}

async function installProjectCodex(ctx, manifest, root, project, { userChoices, catalog } = {}) {
  const agents = core(await readAgents());
  const user = userChoices ?? (await readChoices(userConfigPath()));
  const record = (catalog ?? (await readCatalog(catalogPath()).catch(() => null)))?.harnesses?.codex;
  for (const agent of agents) {
    const file = path.join(root, ".codex", "agents", `${agent.name}.toml`);
    const relative = path.relative(root, file);
    if (!relative || relative.startsWith(`..${path.sep}`) || relative === ".." || path.isAbsolute(relative))
      throw new Error("Project Codex destination escapes repository root");
    const spec = manifest.byPath.get(path.resolve(file));
    if (!spec) throw new Error(`Uncatalogued project Codex agent: ${agent.name}`);
    await safeAgentPath(manifest, spec);
    const userChoice = codexChoiceFor(agent, { user }, record, ctx);
    const projectChoice = codexChoiceFor(agent, { user, project }, record, ctx);
    const desired = project && (userChoice.model !== projectChoice.model || userChoice.effort !== projectChoice.effort);
    if (!desired) {
      await manifest.retire(file);
      continue;
    }
    const receipt = manifest.data.entries[spec.id];
    // lstat, not existsSync: a dangling link is the person's file too, and writing would follow it.
    if (
      !receipt &&
      (await lstat(file).then(
        () => true,
        () => false,
      ))
    ) {
      ctx.log(`WARN preexisting project Codex agent preserved: ${file}`);
      continue;
    }
    if (receipt) {
      const bytes = await readFile(file).catch((err) => {
        if (err.code === "ENOENT") return null;
        throw err;
      });
      if (bytes && createHash("sha256").update(bytes).digest("hex") !== receipt.hash) {
        await manifest.retire(file);
        continue;
      }
    }
    await manifest.write(file, codexAgent(agent, projectChoice));
    ctx.log(`${ctx.dryRun ? "would install" : "Installed"} project Codex agent: ${agent.name}`);
  }
  await retireRenamed(ctx, manifest);
}

/**
 * Write the core team as OpenCode subagents, with the same split and the same
 * hands-off rule for files this repo does not own as installCodex.
 */
async function installOpencode(ctx, agents, dest) {
  await ctx.mkdir(dest);
  let installed = 0;
  for (const agent of core(agents)) {
    if (await writeAgent(ctx, path.join(dest, `${agent.name}.md`), agent.name, opencodeAgent(agent))) installed++;
  }
  ctx.log(`Installed ${installed} agents -> ${dest}`);
  await dropStraySpecialists(ctx, agents, dest, ".md");

  // Unlike Codex's case, an older copy saved as .md here is not inert: OpenCode
  // loads every .md in this folder, so it runs as a second agent beside ours.
  const stale = await olderCopies(dest, agents, ".md");

  if (stale.length) {
    ctx.log(`  possible older copies of agents this repo owns: ${stale.map((e) => e.name).join(", ")}`);
    ctx.log("  OpenCode loads any .md here as an agent — remove them yourself once you have checked.");
  }
}

async function installCopilot(ctx, agents, dest) {
  await ctx.mkdir(dest);
  let installed = 0;
  for (const agent of core(agents)) {
    if (await writeAgent(ctx, path.join(dest, `${agent.name}.agent.md`), agent.name, copilotAgent(agent))) installed++;
  }
  ctx.log(`Installed ${installed} agents -> ${dest}`);
  await dropStraySpecialists(ctx, agents, dest, ".agent.md");
}

/**
 * Install the activity dashboard the hook's event log feeds. It used to live
 * only in ~/.claude/, the same unversioned single copy the
 * hook once was — so the hook could change the log's shape with nothing in the
 * repo able to follow it.
 */
async function installDashboard(ctx, dest) {
  if (!existsSync(DASHBOARD_DIR)) return;
  const files = await dashboardDistributionFiles();
  await copyKeepingLocal(ctx, DASHBOARD_DIR, dest, files);
  const serve = path.join(dest, "serve.js").split(path.sep).join("/");
  ctx.log(`Installed dashboard -> ${dest}  (run: node ${serve})`);
}

async function syncClaudeRouting(ctx, { existingOnly = false } = {}) {
  const existing = existingOnly ? await optionalBytes(path.join(claudeHome(), "CLAUDE.md")) : null;
  const existingBlock = existing === null ? null : removeManagedBlock(existing, ROUTING).block;
  if (existingOnly && !existingBlock) return;
  // Claude Code reads ~/.claude/CLAUDE.md. The routing block only points at
  // ~/AGENTS.md in plain text and tells the agent to read it when the roster is
  // not in context: Claude Code loads it as an ancestor only when the project has
  // no CLAUDE.md of its own or Project instructions is claude-md-and-agents-md
  // (the install row for that setting covers the other case), and an `@` import
  // would load it a second time where it does load (observed 2026-10-16; see
  // docs/install.md).
  const claudeMd = path.join(claudeHome(), "CLAUDE.md");

  // The Claude Code mechanics — hooks and their enforcement — mean nothing to
  // Codex, so they stay out of the runtime-neutral roster. A CLAUDE.md that does not exist yet is created by
  // this call with the routing block as its entire content.
  const source = path.join(REFERENCE_DIR, "routing-block.md");
  let registered = ctx.dryRun && ctx.hookWiringRequested === true;
  if (!registered) {
    try {
      const combined = {};
      let disabled = false;
      for (const file of [settingsPath(), path.join(claudeHome(), "settings.local.json")]) {
        const bytes =
          ctx.hookWiringRequested === false && file === settingsPath() && ctx.networkSecurityPlan
            ? serializeSecurity(ctx.networkSecurityPlan.data)
            : await optionalBytes(file);
        if (bytes === null) continue;
        const data = JSON.parse(readSettingsText(bytes));
        disabled ||= data.disableAllHooks === true;
        for (const [event, groups] of Object.entries(isObject(data.hooks) ? data.hooks : {}))
          if (Array.isArray(groups)) combined[event] = [...(combined[event] ?? []), ...groups];
      }
      const canonical = Object.fromEntries(
        Object.entries(combined).map(([event, groups]) => [
          event,
          groups.map((group) => ({
            ...group,
            hooks: Array.isArray(group?.hooks) ? group.hooks.filter((hook) => isCanonicalClaudeHook(hook, claudeHome())) : [],
          })),
        ]),
      );
      registered =
        !disabled &&
        wiringGaps(canonical, HOOK).length === 0 &&
        (await optionalBytes(path.join(claudeHome(), "hooks", HOOK)))?.equals(await readFile(path.join(HOOKS_DIR, HOOK)));
    } catch {
      registered = false;
    }
  }
  const rendered = renderRoutingBlock(await readOwned(source), registered);
  if (existingOnly) {
    // Retiring stale claims is narrower than reference distribution: preserve
    // every byte outside the existing block, including BOM and mixed EOLs.
    const marked = applyBlock("", rendered, ROUTING).text;
    const block = removeManagedBlock(Buffer.from(toEol(marked, usesCrlf(existing.toString("utf8")))), ROUTING).block;
    const start = existing.indexOf(Buffer.from(ROUTING[0]));
    const next = Buffer.concat([existing.subarray(0, start), block, existing.subarray(start + existingBlock.length)]);
    if (next.equals(existing)) await ctx.manifest?.observe(claudeMd);
    else {
      await ctx.write(claudeMd, next);
      ctx.log(`Refreshed existing Claude hook claims in ${claudeMd}`);
    }
    return;
  }
  await syncBlock(source, claudeMd, ROUTING, ctx, rendered);
}

async function syncReference(ctx, targets = DEFAULT_TARGETS) {
  // The roster says who exists and what each one owns, and is runtime-neutral.
  await syncBlock(path.join(REFERENCE_DIR, "agents-block.md"), path.join(os.homedir(), "AGENTS.md"), ROSTER, ctx);

  if (targets.includes("claude")) await syncClaudeRouting(ctx);

  if (targets.includes("codex")) {
    // Codex does not load ~/AGENTS.md from a repository below home, so its own
    // block (in $CODEX_HOME/AGENTS.md) points at it. Its [ENFORCED] lines name
    // the Codex hook, not the Claude one.
    await syncBlock(path.join(REFERENCE_DIR, "codex-block.md"), path.join(codexHome(), "AGENTS.md"), CODEX, ctx);
  }

  if (targets.includes("opencode")) {
    // OpenCode's own block, never the routing one: the routing block's [ENFORCED]
    // lines name the Claude hook, this one's only the plugin's two deny gates.
    // Creating this file is also what stops OpenCode falling back to
    // ~/.claude/CLAUDE.md, rules of your own included.
    const opencodeMd = path.join(opencodeDir(), "AGENTS.md");
    const fallback = !existsSync(opencodeMd) && existsSync(path.join(claudeHome(), "CLAUDE.md"));
    await syncBlock(path.join(REFERENCE_DIR, "opencode-block.md"), opencodeMd, OPENCODE, ctx);
    if (fallback) {
      ctx.log(`  OpenCode now reads ${opencodeMd} instead of ~/.claude/CLAUDE.md:`);
      ctx.log("  copy any rule of your own from there that OpenCode should keep, outside the markers.");
    }
  }

  await installSkills(ctx, targets);
}

function renderRoutingBlock(source, registered) {
  const optional = /<!-- canonkit:optional-hooks:start -->[\s\S]*?<!-- canonkit:optional-hooks:end -->/;
  return registered ? source.replace(/<!-- canonkit:optional-hooks:(?:start|end) -->\n?/g, "") : source.replace(optional, "").trimEnd() + "\n";
}

/**
 * Skills are the on-demand half of the reference: the roster keeps one
 * always-loaded line per rule and points at the skill for the rationale, so the
 * rule never disappears when the skill is not loaded. Claude Code discovers
 * them under ~/.claude/skills; Codex and OpenCode under $HOME/.agents/skills (checked
 * against OpenAI's skills documentation, "Build skills", user scope). Every file
 * in a skill's directory goes, not only SKILL.md: Codex reads its invocation
 * policy from agents/openai.yaml beside it.
 */
async function installSkills(ctx, targets = DEFAULT_TARGETS) {
  if (!existsSync(SKILLS_DIR)) return;
  const names = (await readdir(SKILLS_DIR, { withFileTypes: true }))
    .filter((e) => e.isDirectory() && existsSync(path.join(SKILLS_DIR, e.name, "SKILL.md")))
    .map((e) => e.name)
    .sort();
  if (!names.length) return;

  const roots = [
    targets.includes("claude") && path.join(claudeHome(), "skills"),
    // OpenCode reads both of these natively; this one is the runtime-neutral
    // path, so an OpenCode-only install writes nothing under ~/.claude.
    (targets.includes("codex") || targets.includes("opencode")) && path.join(os.homedir(), ".agents", "skills"),
    targets.includes("copilot") && path.join(copilotHome(), "skills"),
  ].filter(Boolean);
  for (const root of roots) {
    for (const name of names) {
      await copyKeepingLocal(ctx, path.join(SKILLS_DIR, name), path.join(root, name), await filesUnder(path.join(SKILLS_DIR, name)));
    }
    ctx.log(`Installed ${names.length} skill${names.length === 1 ? "" : "s"} (${names.join(", ")}) -> ${root}`);
  }
}

/**
 * Install or remove domain specialists in the CURRENT project. Choosing which
 * ones a project gets stays a deliberate decision; only the bookkeeping that is
 * easy to forget — registering the agent in the project's AGENTS.md so Codex
 * sees it too — is automated.
 */
/**
 * The Claude Code sandbox leaves 0-byte placeholder files where it write-protects
 * a path, .claude/agents among them (a 0-byte file, or a /dev/null device inside
 * the sandbox). mkdir over one fails with a raw EEXIST/ENOTDIR, so say what it is
 * and stop before anything is written; anything else is left to the error it already raises.
 */
async function refuseEmptyFileAsDirectory(dirs) {
  for (const dir of dirs) {
    let info;
    try {
      info = await lstat(dir);
    } catch {
      continue;
    }
    const kind = directoryBlocker(info);
    if (kind === "device")
      throw new Error(`${plain(dir)} is write-protected by the Claude Code sandbox. Run this command from your own terminal; nothing was written.`);
    if (kind === "empty")
      throw new Error(`${plain(dir)} is an empty file, but a directory is needed there. Delete it and run this command again; nothing was written.`);
  }
}

// Old names are accepted: act on the role each maps to, and say which it is now.
function currentNames(ctx, names) {
  return [
    ...new Set(
      names.map((name) => {
        const role = roleName(name);
        if (role !== name) ctx.log(`${name} is now ${role}`);
        return role;
      }),
    ),
  ];
}

async function addSpecialists(ctx, requested, options = {}) {
  const names = currentNames(ctx, requested);
  if (!options.remove) warnIgnoredCodexModel(ctx);
  const remove = options.remove === true;
  const agents = await readAgents();
  const project = process.cwd();

  if (path.resolve(project) === PACKAGE_ROOT) {
    throw new Error("Refusing: this is canonkit itself, the source of truth.\n" + "Run this from the project that should receive the specialists.");
  }

  const known = new Map(specialists(agents).map((a) => [a.name, a]));
  for (const name of names) {
    if (!known.has(name)) {
      const isCore = core(agents).some((a) => a.name === name);
      throw new Error(
        isCore
          ? `${name} is a core agent — install it with 'npx canonkit install'.`
          : `Not a domain specialist: ${name}\nSpecialists: ${[...known.keys()].join(" ")}`,
      );
    }
  }

  // Every runtime reads its own folder: Claude Code .claude/agents/<name>.md,
  // Codex .codex/agents/<name>.toml, OpenCode .opencode/agents/<name>.md,
  // Copilot .github/agents/<name>.agent.md, and the AGENTS.md block below
  // tells the main agent when to reach for a project specialist.
  // Project specialists live in the project, so the project's choices apply
  // on top of the user's. "The project" for choices is the repository root,
  // the same one `models show` and the orchestrate skill read.
  const choicesRoot = remove ? null : await projectRoot(project);
  const layers = remove
    ? null
    : { user: await readChoices(userConfigPath()), project: choicesRoot ? await readChoices(projectConfigPath(choicesRoot), { project: true }) : null };
  const codexRecord = remove ? null : (await readCatalog(catalogPath()).catch(() => null))?.harnesses?.codex;
  const agentsDir = path.join(project, ".claude", "agents");
  const codexDir = path.join(project, ".codex", "agents");
  await safePath(codexDir);
  for (const name of names.flatMap(namesOf)) await safePath(path.join(codexDir, `${name}.toml`));
  const opencodeProjectDir = path.join(project, ".opencode", "agents");
  const copilotProjectDir = path.join(project, ".github", "agents");
  // Validate the project instruction file before creating any runtime agent
  // copies; a FIFO or dangling link must leave project state untouched.
  readProjectAgents(project);
  await refuseEmptyFileAsDirectory([path.join(project, ".claude"), agentsDir, codexDir, opencodeProjectDir, copilotProjectDir]);
  await ctx.mkdir(agentsDir);
  await ctx.mkdir(codexDir);
  await ctx.mkdir(opencodeProjectDir);
  await ctx.mkdir(copilotProjectDir);

  const copiesOf = (name) => [
    path.join(agentsDir, `${name}.md`),
    path.join(codexDir, `${name}.toml`),
    path.join(opencodeProjectDir, `${name}.md`),
    path.join(copilotProjectDir, `${name}.agent.md`),
  ];
  for (const name of names) {
    const [target, codexTarget, opencodeTarget, copilotTarget] = copiesOf(name);
    // Taken before writing: these are the copies the old name left behind.
    const oldCopies = copiesOf(formerName(name)).filter((p) => existsSync(p));
    if (remove) await removeCopies(ctx, name, copiesOf(name), oldCopies);
    else {
      await ctx.write(target, claudeAgent(known.get(name), choiceFor(known.get(name), "claude", layers)));
      await ctx.write(codexTarget, codexAgent(known.get(name), codexChoiceFor(known.get(name), layers, codexRecord, ctx)));
      await ctx.write(opencodeTarget, opencodeAgent(known.get(name)));
      await ctx.write(copilotTarget, copilotAgent(known.get(name)));
      ctx.log(`Installed ${name} -> .claude/agents/${name}.md, .codex/agents/${name}.toml, .opencode/agents/${name}.md and .github/agents/${name}.agent.md`);
    }
    await removeOldCopies(ctx, project, formerName(name), oldCopies);
  }

  const projected = ctx.dryRun ? projectedSpecialists(agents, agentsDir, names, remove) : null;
  await rebuildProjectBlock(ctx, project, agents, agentsDir, projected);
}

async function removeCopies(ctx, name, copies, oldCopies) {
  if (copies.some((p) => existsSync(p))) {
    for (const file of copies) await ctx.remove(file);
    ctx.log(`Removed ${name} from .claude/agents/, .codex/agents/, .opencode/agents/ and .github/agents/`);
  } else if (!oldCopies.length) {
    ctx.log(`Not installed: ${name}`);
  }
}

// Specialists have no install record, so old-named copies go like the current ones do.
async function removeOldCopies(ctx, project, old, copies) {
  if (!copies.length) return;
  for (const file of copies) await ctx.remove(file);
  ctx.log(`${ctx.dryRun ? "would remove" : "Removed"} old ${old} copies: ${copies.map((file) => path.relative(project, file)).join(", ")}`);
}

// A dry run copies nothing, so reading the disk back would report the state
// before the command rather than the one it describes. Project what the disk
// would hold instead — a dry run that misreports is worse than none.
function projectedSpecialists(agents, agentsDir, names, remove) {
  const projected = new Set(
    specialists(agents)
      .flatMap((a) => namesOf(a.name))
      .filter((n) => existsSync(path.join(agentsDir, `${n}.md`))),
  );
  for (const name of names) {
    for (const stem of namesOf(name)) projected.delete(stem);
    if (!remove) projected.add(name);
  }
  return projected;
}

// Packs contribute instructions to the existing team, not new specialist agents.
// Validate the whole request before either writer runs; pack preflight also
// precedes the legacy specialist writer in a mixed request.
async function changeProject(ctx, requested, options = {}) {
  const names = currentNames(ctx, requested);
  const agents = await readAgents();
  const known = new Set(specialists(agents).map((agent) => agent.name));
  for (const name of names) {
    if (known.has(name) || STACK_PACK_IDS.includes(name)) continue;
    if (core(agents).some((agent) => agent.name === name)) throw new Error(`${name} is a core agent — install it with 'npx canonkit install'.`);
    throw new Error(`Not a domain specialist or stack pack: ${name}\nSpecialists: ${[...known].join(" ")}\nStack packs: ${STACK_PACK_IDS.join(" ")}`);
  }
  const packs = names.filter((name) => STACK_PACK_IDS.includes(name));
  const selected = names.filter((name) => known.has(name));
  if (!packs.length) {
    await addSpecialists(ctx, selected, options);
    return 0;
  }
  return new StackPackStore({ dryRun: ctx.dryRun, log: ctx.log }).change(packs, {
    remove: options.remove,
    before: async () => {
      if (selected.length) await addSpecialists(ctx, selected, options);
    },
  });
}

/**
 * Rebuild the managed block in the project's AGENTS.md from what is actually on
 * disk, so the file reflects reality rather than the history of commands.
 */
async function rebuildProjectBlock(ctx, project, agents, agentsDir, projected = null) {
  const summary = await summaries();
  // A specialist still under its old name stays listed as it can be dispatched,
  // so changing another one never unregisters it.
  const present = (name) => (projected ? projected.has(name) : existsSync(path.join(agentsDir, `${name}.md`)));
  const installed = specialists(agents).flatMap((a) => {
    const stem = namesOf(a.name).find(present);
    return stem ? [{ ...a, stem }] : [];
  });
  const target = path.join(project, "AGENTS.md");
  const raw = readProjectAgents(project);

  if (!installed.length) {
    // No specialists left: drop the block entirely rather than leave an empty one.
    const { text, had } = replaceProjectBlock(raw, PROJECT_SPECIALISTS, null);
    if (!had) return ctx.log("No specialist block in AGENTS.md");
    await ctx.writeAtomic(target, text);
    return ctx.log("Removed specialist block from AGENTS.md");
  }

  const label = { veto: "veto", blocks: "blocks", none: "no veto" };
  const entries = installed
    .map((a) => {
      const renamed = a.stem === a.name ? "" : ` Still installed under its old name; \`npx canonkit add ${a.name}\` renames it.`;
      return `- **${a.stem}** (${label[a.authority]}) — ${summary.get(a.name) ?? "specialist."}${renamed}`;
    })
    .join("\n");
  const body = `# Project subagents

Besides the core team (see ~/AGENTS.md), this project installs the specialists below.
Use the Agent tool to delegate to them when the request clearly fits their role.

${entries}

A specialist is in play when its domain is, not for completeness.
Installed by canonkit: \`npx canonkit add|remove <name>\` changes this list, and
the runtime-specific files in .claude/agents/, .codex/agents/, .opencode/agents/
and .github/agents/ are copies the next add overwrites.`;

  const { text, had } = replaceProjectBlock(raw, PROJECT_SPECIALISTS, body);
  if (text === raw) return ctx.log("already current: AGENTS.md");
  await ctx.writeAtomic(target, text);
  ctx.log(`${had ? "Updated" : "Added"} specialist block in AGENTS.md`);
}

async function readInstallCatalog({ project = realpathSync.native(process.cwd()), checkToolVersions = false, dryRun = false } = {}) {
  const agents = await readAgents();
  const tools = await readTools();
  const agentsDir = path.join(project, ".claude", "agents");
  const raw = readProjectAgents(project);
  const active = activeTools(raw, tools);
  const toolExecOptions = toolExec();
  const toolRows = [...tools.values()].map((tool) => {
    const abs = resolveBin(tool.bin, { cwd: project, ...toolExecOptions });
    const state = !abs
      ? "not on PATH"
      : checkToolVersions && !dryRun
        ? `installed ${binVersion(abs, { project, env: toolEnv(tool), ...toolExecOptions }) ?? "?"}`
        : dryRun && checkToolVersions
          ? "not checked"
          : "installed (version not checked)";
    return { name: tool.name, description: tool.rules[0] ?? "", state, missing: !abs, active: active.has(tool.name), tool };
  });
  const specialistRows = specialists(agents).map((agent) => {
    const present = [
      path.join(agentsDir, `${agent.name}.md`),
      path.join(project, ".codex", "agents", `${agent.name}.toml`),
      path.join(project, ".opencode", "agents", `${agent.name}.md`),
      path.join(project, ".github", "agents", `${agent.name}.agent.md`),
    ].filter(existsSync).length;
    return { ...agent, installed: existsSync(path.join(agentsDir, `${agent.name}.md`)), state: present === 4 ? "installed" : present ? "partial" : "absent" };
  });
  const stacks = await new StackPackStore({ project }).catalogItems();
  return { agents, tools: toolRows, specialists: specialistRows, stacks };
}

async function list(ctx) {
  const catalog = await readInstallCatalog();
  const agents = catalog.agents;
  const userDest = path.join(claudeHome(), "agents");
  const copilotDest = copilotAgentsDir();
  const projectDest = path.join(process.cwd(), ".claude", "agents");
  const mark = (dir, name) => (existsSync(path.join(dir, `${name}.md`)) ? "installed" : "-");

  ctx.log(`Core team (user level: ${userDest})`);
  for (const a of core(agents)) {
    ctx.log(`  ${a.name.padEnd(21)} ${String(a.need).padEnd(8)} ${mark(userDest, a.name)}`);
  }

  ctx.log("");
  ctx.log(`Copilot profiles (user level: ${copilotDest})`);
  for (const a of core(agents)) {
    ctx.log(`  ${a.name.padEnd(21)} ${existsSync(path.join(copilotDest, `${a.name}.agent.md`)) ? "installed" : "-"}`);
  }

  ctx.log("");
  ctx.log(`Domain specialists (this project: ${projectDest})`);
  for (const a of catalog.specialists) {
    ctx.log(`  ${a.name.padEnd(21)} ${String(a.need).padEnd(8)} ${a.installed ? "installed" : "-"}`);
  }

  ctx.log("");
  ctx.log("Optional tools (graphify, openspec): canonkit tool list");
  ctx.log("");
  ctx.log("Stack packs (this project; skills, installed explicitly with canonkit add <stack>)");
  for (const { name, state } of catalog.stacks) ctx.log(`  ${name.padEnd(12)} ${state}`);
}

async function toolList(ctx) {
  const project = realpathSync.native(process.cwd());
  const catalog = await readInstallCatalog({ project, checkToolVersions: true, dryRun: ctx.dryRun });
  const active = new Set(catalog.tools.filter((tool) => tool.active).map((tool) => tool.name));

  ctx.log(`Optional tools (this project: ${project})`);
  const exec = toolExec();
  const ignored = [];
  const unreadable = [];
  for (const t of catalog.tools) {
    const abs = resolveBin(t.tool.bin, { cwd: project, ...exec });
    if (!abs) {
      ignored.push(...windowsOnlyHits(t.tool.bin, { cwd: project, ...exec }));
      unreadable.push(...danglingHits(t.tool.bin, { cwd: project, ...exec }));
    }
    ctx.log(`  ${t.name.padEnd(10)} pin ${t.tool.pin.padEnd(9)} ${t.state.padEnd(18)} ${active.has(t.name) ? "active" : "-"}`);
  }
  if (ignored.length) ctx.log(`  (ignored Windows copies, not run through WSL interop: ${ignored.map(plain).join(", ")})`);
  for (const { link, target } of unreadable) ctx.log(`  (unreadable: ${plain(link)} -> ${plain(target)})`);
  ctx.log("");
  ctx.log("canonkit installs none of these: `tool add` prints the pinned install command when one is missing.");
}

async function toolCommand(ctx, [sub, ...names], flags, { harness, confirmAction } = {}) {
  if (sub === "list" && !names.length) {
    await toolList(ctx);
    return 0;
  }
  if ((sub === "add" || sub === "remove") && names.length === 1) {
    return sub === "add"
      ? toolAdd(ctx, names[0], { yes: flags.includes("--yes"), withGitHooks: flags.includes("--with-git-hooks"), harness, confirmAction })
      : toolRemove(ctx, names[0]);
  }
  console.error("Usage: canonkit tool add|remove <name> | canonkit tool list\n");
  console.error(usage());
  return 1;
}

async function trackedGlobal(ctx, targets, action) {
  const manifest = await globalManifest(ctx, targets);
  try {
    await manifest.load();
    return await action(manifest.wrap(ctx));
  } finally {
    await manifest.close();
  }
}

async function uninstallGlobal(ctx, flags) {
  const manifest = await globalManifest(ctx, []);
  const exists = await manifest.load();
  const selected = TARGETS.filter((target) => flags.includes(`--${target}`));
  manifest.targets = selected.length ? selected : [...new Set(Object.values(manifest.data.entries).flatMap((entry) => entry.owners))];
  const harnessNames = manifest.targets.map(
    (target) => ({ claude: "Claude Code", codex: "Codex", opencode: "OpenCode", copilot: "GitHub Copilot" })[target] ?? target,
  );
  // Header only when a manifest exists; uninstall() reports the missing case itself.
  if (exists) ctx.log(`User level: ${ctx.dryRun ? "would remove" : "removing"} tracked entries${harnessNames.length ? ` for ${harnessNames.join(", ")}` : ""}`);
  const referenceFiles = {
    claude: [
      settingsPath(),
      path.join(claudeHome(), "settings.local.json"),
      path.join(process.cwd(), ".claude", "settings.json"),
      path.join(process.cwd(), ".claude", "settings.local.json"),
      ...[process.env.CLAUDE_PROJECT_DIR]
        .filter(Boolean)
        .flatMap((dir) => [path.join(dir, ".claude", "settings.json"), path.join(dir, ".claude", "settings.local.json")]),
    ],
    codex: [
      codexHooksPath(),
      path.join(codexHome(), "config.toml"),
      path.join(process.cwd(), ".codex", "hooks.json"),
      path.join(process.cwd(), ".codex", "config.toml"),
    ],
    opencode: [
      opencodeConfigPath(),
      path.join(opencodeDir(), "opencode.jsonc"),
      path.join(process.cwd(), "opencode.json"),
      path.join(process.cwd(), "opencode.jsonc"),
    ],
  };
  try {
    return await manifest.uninstall({
      // Not in the manifest: `models setup` rewrites it. Gone before the skill's
      // files, so their folder can be pruned.
      beforeRemove: async (active) => {
        if (active.has("claude")) await removeChoicesCopy(ctx);
      },
      references: async (harness, projected) => {
        const residual = [];
        for (const file of new Set(referenceFiles[harness])) {
          let text;
          if (projected.has(file) && projected.get(file) === null) continue;
          try {
            text = projected.has(file) ? projected.get(file).toString("utf8") : await readFile(file, "utf8");
          } catch (err) {
            if (err.code === "ENOENT") continue;
            throw new Error(`Cannot inspect reference file ${file}`);
          }
          if (harness === "opencode" && file.endsWith(".jsonc")) {
            residual.push(file);
            continue;
          }
          if (text === "" && path.basename(file) === "settings.local.json") continue; // empty: a sandbox placeholder, no reference
          // Refuse invalid user-scope JSON even when it no longer contains a
          // recognizable command. Its intended references cannot be established.
          if (file.endsWith(".json")) configuration(Buffer.from(text));
          const names =
            harness === "codex"
              ? /canonkit-(?:codex|hook)\.js/
              : harness === "opencode"
                ? /canonkit-(?:opencode|hook)\.js|plugins[\\/]canonkit\.js/
                : /(?:canonkit|meu-time)-hook\.js/;
          if (names.test(text)) residual.push(file);
        }
        if (harness === "claude" && existsSync(path.join(claudeHome(), "hooks", LEGACY.hook)))
          residual.push("legacy meu-time forwarder (other projects may use it)");
        if (harness === "opencode") {
          const plugins = path.join(opencodeDir(), "plugins");
          let files;
          try {
            files = await readdir(plugins, { withFileTypes: true });
          } catch (err) {
            if (err.code !== "ENOENT") throw new Error(`Cannot inspect ${plugins}`);
            files = [];
          }
          for (const entry of files) {
            if (entry.name === "canonkit.js") continue;
            if (!entry.isFile()) {
              residual.push(path.join(plugins, entry.name));
              continue;
            }
            const file = path.join(plugins, entry.name);
            const text = await readFile(file, "utf8");
            if (/canonkit-(?:opencode|hook)\.js|\.\.[\\/]canonkit[\\/]/.test(text)) residual.push(file);
          }
        }
        return residual;
      },
    });
  } finally {
    await manifest.close();
  }
}

async function uninstallProject(ctx) {
  const root = await repositoryRoot();
  if (!root) throw new Error("uninstall --project: no project here; run it inside the project (a Git repository) you want to undo");
  await safePath(path.join(root, ".claude", "settings.json"));
  // The folder is checked here. A file in it is only touched when the receipt records it, and the
  // manifest checks that path itself, so a link the person put at an unrecorded name is left alone.
  await safePath(path.join(root, ".codex", "agents"));
  const manifest = scopedSecurityManifest(ctx, root);
  try {
    if (await manifest.load()) ctx.log(`Project (${root}): reversing tracked project security and Codex core shadows`);
    return await manifest.uninstall({
      messages: {
        missing: "No project install manifest for this project: nothing was removed.",
        kept: "Kept: backups and everything at user level (canonkit uninstall removes it).",
      },
    });
  } finally {
    await manifest.close();
  }
}

function usage() {
  return `canonkit — a versioned agent team for Claude Code, Codex, OpenCode and GitHub Copilot

Usage:
  canonkit install [--no-reference]   install the core team at user level
           [--claude] [--codex]       for these runtimes only (asked in a terminal;
           [--opencode] [--copilot]   default Claude Code and Codex)
           [--specialist name]...    project items: optional specialists, stacks and tools
           [--stack name]...         can be repeated; tool setup still asks before running
           [--tool name]...
           [--recommended]             apply recommended models and security without menus
           [--no-project]              skip project setup and project security
           [--wire-hooks]             also wire hooks for selected runtimes that support them
           [--verbose]                print every step instead of the short summary
  canonkit doctor [--verbose]         check the install; exits 1 on any FAIL (--verbose: every row in full)
           [--github]                  also read origin's default branch protection with gh (network)
  canonkit uninstall [--claude] [--codex] [--opencode] [--copilot]
                                      remove tracked user-level entries (default: all recorded runtimes)
  canonkit reference [--claude] [--codex] [--opencode] [--copilot]
                                      sync only the user-level reference blocks
  canonkit add <name>...              add specialists or stack-pack skills to this project
  canonkit remove <name>...           remove specialists or tracked stack-pack skills
  canonkit list                       show the roster and what is installed
  canonkit tool add <tool> [--yes]    run an installed tool's setup here (graphify, openspec)
           [--harness a,b]            openspec: which harnesses to set up (claude, codex, opencode, github-copilot)
  canonkit tool remove <tool>         take a tool out of this project's AGENTS.md
  canonkit tool list                  show the tools, their pins, and which are active here
  canonkit git-ignore-sandbox-files [--remove]
                                      opt in: hide the Claude Code sandbox's 0-byte placeholder files from git status
                                      (this clone's .git/info/exclude only; --dry-run shows the change)
  canonkit models refresh             ask each harness which models and efforts it offers
  canonkit models setup [--project]   choose a model and effort per need level (and agent)
  canonkit models show [--json]       print each agent's effective model and effort, and why
  canonkit factory install [--yes]    run the software factory on the GitHub clones in one folder,
           [--dir <folder>]           every 6 hours by cron (default ~/fabrica; Linux and WSL)
  canonkit factory uninstall [--dir <folder>]
                                      remove that cron line; every file is kept

Options:
  --dry-run       report what would change without writing (or running) anything
  --recommended  install: apply recommended model and security settings without a setup question
  --no-project   install: apply user-level setup only; do not write project files or settings
  --project       uninstall: reverse tracked security settings and Codex core shadows in this project;
                  models setup: write this project's .canonkit/models.json
  --json          models show: machine-readable output
  --claude        install, reference, uninstall, models: select Claude Code
  --codex         install, reference, uninstall, models: select Codex
  --opencode      install, reference, uninstall, models: select OpenCode
  --copilot       install, reference, uninstall, models: select GitHub Copilot. Flags combine; install/reference without flags:
                  a terminal shows a menu, a script or CI gets Claude Code and Codex
  --wire-hooks   install: wire hooks for selected runtimes that support them, with a dated
                  backup of each file it changes and every other key kept.
                  Claude Code: entries in ~/.claude/settings.json (settings.local.json
                  never written). Legacy meu-time forwarders are kept for manual removal.
                  Codex: a group in $CODEX_HOME/hooks.json; run /hooks in Codex to
                  trust it. OpenCode 2+: plugins/canonkit.js and two asks in
                  opencode.json permissions
  --yes           explicitly skip a selected tool's setup confirmation
  --harness a,b   tool add openspec: harnesses to set up, comma-separated, exact names (claude, codex,
                  opencode, github-copilot; --harness=a,b also works). Without it: --yes, a script or
                  --dry-run use claude,codex; a terminal shows a menu
  --with-git-hooks tool add graphify: opt in to automatic Git hooks and merge driver
  -h, --help      show this
  -v, --version   show the package version

Core agents install to ~/.claude/agents (Codex: $CODEX_HOME/agents, ~/.codex by default;
OpenCode: ~/.config/opencode/agents; GitHub Copilot: ~/.copilot/agents).
Specialists install to the current project's .claude/, .codex/, .opencode/agents/
and .github/agents/ and are registered in its AGENTS.md.
Stack packs (${STACK_PACK_IDS.join(", ")}) install only when added, to this
project's .agents/skills/canonkit-<stack>/, .claude/skills/canonkit-<stack>/
and .github/skills/canonkit-<stack>/.
They are not agents or part of the core install. Local edits are preserved.
Tools are never installed by canonkit: a missing one gets its pinned install
command printed.`;
}

/**
 * Every write goes through this so --dry-run is one flag rather than a branch
 * at each call site — the shape where a dry run quietly writes something.
 */
function context(dryRun) {
  const tag = dryRun ? "[dry-run] " : "";
  return {
    dryRun,
    log: (m) => console.log(m ? tag + m : ""),
    write: async (p, text) => {
      if (dryRun) return;
      await mkdir(path.dirname(p), { recursive: true });
      await writeFile(p, text);
    },
    // For a file the user owns (a project's AGENTS.md, settings.json): an
    // interrupted write leaves the old file or the new one, never half of it.
    writeAtomic: async (target, text) => {
      if (dryRun) return;
      // Write through a symlink (AGENTS.md -> CLAUDE.md is a common setup):
      // renaming onto the link itself would replace it with a plain file and
      // let the two drift apart.
      const p = existsSync(target) ? realpathSync(target) : target;
      await mkdir(path.dirname(p), { recursive: true });
      const tmp = `${p}.canonkit-${process.pid}.tmp`;
      // The new file keeps the old one's mode: a settings.json kept at 0600
      // must not come back 0644. The temp file is private until then.
      let mode = null;
      try {
        mode = statSync(p).mode & 0o7777;
      } catch {
        /* a new file: default mode */
      }
      try {
        await writeFile(tmp, text, mode === null ? undefined : { mode: 0o600 });
        // Best effort: where chmod is refused the file stays 0600, tighter, not looser.
        if (mode !== null) await chmod(tmp, mode).catch(() => {});
        await rename(tmp, p);
      } catch (err) {
        await rm(tmp, { force: true });
        throw err;
      }
    },
    mkdir: async (p) => {
      if (!dryRun) await mkdir(p, { recursive: true });
    },
    copy: async (from, to) => {
      if (!dryRun) await copyFile(from, to);
    },
    // A dated copy beside the file that never replaces an earlier one; copyFile
    // keeps the mode. Returns its path (null in a dry run).
    backup: async (p) => {
      if (dryRun) return null;
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      for (let n = 0; ; n++) {
        const bak = `${p}.canonkit-${stamp}${n ? `-${n}` : ""}.bak`;
        try {
          await copyFile(p, bak, fsc.COPYFILE_EXCL);
          return bak;
        } catch (err) {
          if (err.code !== "EEXIST") throw err;
        }
      }
    },
    remove: async (p) => {
      if (!dryRun) await rm(p, { force: true });
    },
    move: async (from, to) => {
      if (!dryRun) await rename(from, to);
    },
    removeTree: async (p) => {
      if (!dryRun) await rm(p, { recursive: true, force: true });
    },
  };
}

// Piping into `head`, or quitting `less` early, closes stdout mid-write. That is
// the reader's decision, not a failure — without this it surfaces as an
// unhandled EPIPE and a stack trace that reads like the install broke.
process.stdout.on("error", (err) => {
  if (err.code === "EPIPE") process.exit(0);
  throw err;
});

const PROJECT_SELECTION_FLAGS = ["--specialist", "--stack", "--tool"];
const KNOWN_FLAGS = [
  "--dry-run",
  "--no-reference",
  "--remove",
  "--yes",
  "--with-git-hooks",
  "--wire-hooks",
  "--project",
  "--no-project",
  "--recommended",
  "--json",
  "--verbose",
  "--github",
  "--claude",
  "--codex",
  "--opencode",
  "--copilot",
  ...PROJECT_SELECTION_FLAGS,
  "-h",
  "--help",
  "-v",
  "--version",
];

// `--harness` is the one option with a value, so it is lifted out before the
// split on a leading dash: otherwise `--harness a,b` leaves `a,b` as a
// positional and `--harness=a,b` reads as an unknown flag. The raw values
// (null for a missing one) are checked later against the tool's own list.
function liftHarness(argv) {
  const kept = [];
  const given = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--harness=")) given.push(a.slice("--harness=".length));
    else if (a === "--harness") given.push(i + 1 < argv.length ? argv[++i] : null);
    else kept.push(a);
  }
  return { kept, harness: given.length ? given : undefined };
}

function liftProjectSelections(argv) {
  const kept = [];
  const selected = { tools: [], specialists: [], stacks: [] };
  const present = new Set();
  const category = { "--tool": "tools", "--specialist": "specialists", "--stack": "stacks" };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const equal = PROJECT_SELECTION_FLAGS.find((flag) => arg.startsWith(`${flag}=`));
    if (equal) {
      present.add(equal);
      selected[category[equal]].push(arg.slice(equal.length + 1));
      continue;
    }
    if (Object.hasOwn(category, arg)) {
      present.add(arg);
      selected[category[arg]].push(i + 1 < argv.length && !argv[i + 1].startsWith("-") ? argv[++i] : null);
      continue;
    }
    kept.push(arg);
  }
  return { kept, selected, present };
}

function validateProjectSelections(selected, catalog) {
  const categories = [
    ["tools", catalog.tools.map(({ name }) => name), "Tools"],
    ["specialists", catalog.specialists.map(({ name }) => name), "Specialists"],
    ["stacks", catalog.stacks.map(({ name }) => name), "Stack packs"],
  ];
  for (const [key, names, label] of categories) {
    for (const name of selected[key]) {
      if (name == null || name === "") return `${key === "tools" ? "--tool" : key === "stacks" ? "--stack" : "--specialist"} needs a value.`;
      if (!names.includes(name))
        return `Unknown ${key === "tools" ? "tool" : key === "stacks" ? "stack pack" : "specialist"}: ${name}\n${label}: ${names.join(" ")}`;
    }
  }
  return null;
}

// `--dir <folder>` is lifted out like `--harness`; null is a missing value.
function liftDir(argv) {
  const kept = [];
  let dir;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--dir=")) dir = a.slice("--dir=".length);
    else if (a === "--dir") dir = i + 1 < argv.length && !argv[i + 1].startsWith("-") ? argv[++i] : null;
    else kept.push(a);
  }
  return { kept, dir };
}

function parseArgs(rawArgv) {
  const { kept: afterDir, dir } = liftDir(rawArgv);
  const { kept: afterHarness, harness } = liftHarness(afterDir);
  const { kept: argv, selected, present: selectionFlags } = liftProjectSelections(afterHarness);
  const flags = argv.filter((a) => a.startsWith("-"));
  const [command, ...rest] = argv.filter((a) => !a.startsWith("-"));
  return { command, rest, flags, harness, selected, selectionFlags, dir };
}

const pickedTargets = (flags) => TARGETS.filter((t) => flags.includes(`--${t}`));

// Which commands take which option. The order matters: the first row that
// applies decides the one message shown.
const FLAG_SCOPES = [
  [({ command, selectionFlags }) => selectionFlags.size > 0 && command !== "install", "--specialist, --stack and --tool are only valid for: canonkit install"],
  [
    ({ command, rest, flags }) =>
      flags.includes("--project") &&
      !(command === "models" && rest[0] === "setup") &&
      (command !== "uninstall" || rest.length > 0 || flags.some((flag) => !["--project", "--dry-run"].includes(flag))),
    "--project is only valid for: canonkit uninstall --project [--dry-run], canonkit models setup --project",
  ],
  [({ command, rest, flags }) => flags.includes("--json") && !(command === "models" && rest[0] === "show"), "--json is only valid for: canonkit models show"],
  [
    ({ command, rest, flags }) =>
      flags.includes("--with-git-hooks") && (command !== "tool" || rest.length !== 2 || rest[0] !== "add" || rest[1] !== "graphify"),
    "--with-git-hooks is only valid for: canonkit tool add graphify",
  ],
  [
    ({ command, rest, harness }) => Boolean(harness) && !(command === "tool" && rest[0] === "add" && rest.length === 2),
    "--harness is only valid for: canonkit tool add <tool>",
  ],
  [
    ({ command, flags }) => flags.includes("--verbose") && !["install", "doctor"].includes(command),
    "--verbose is only valid for: canonkit install, canonkit doctor",
  ],
  [({ command, flags }) => flags.includes("--wire-hooks") && command !== "install", "--wire-hooks is only valid for: canonkit install"],
  [({ command, flags }) => flags.includes("--github") && command !== "doctor", "--github is only valid for: canonkit doctor"],
  [({ command, dir }) => dir !== undefined && command !== "factory", "--dir is only valid for: canonkit factory"],
  [
    ({ command, flags }) => pickedTargets(flags).length > 0 && !["install", "reference", "uninstall", "models"].includes(command),
    "--claude, --codex, --opencode and --copilot are only valid for: canonkit install, canonkit reference, canonkit uninstall, canonkit models",
  ],
];

const flagScopeError = (args) => FLAG_SCOPES.find(([misused]) => misused(args))?.[1] ?? null;

const packageVersion = async () => JSON.parse(await readFile(path.join(PACKAGE_ROOT, "package.json"), "utf8")).version;

/* ----------------------------------------------------------------- install */

/**
 * What this run installs: the harnesses, whether the project is in scope and
 * which of its items. Null when it must stop, the reason already printed.
 */
async function resolveProjectSelection({ flags, selected, selectionFlags }, { interactive, prompt, resolveProjectTarget, catalogReader }) {
  const menu = !pickedTargets(flags).length && interactive;
  if (flags.includes("--no-project") && selectionFlags.size) {
    console.error("--no-project cannot be combined with --tool, --specialist or --stack; no project items were installed");
    return null;
  }
  const checkProjectTarget = interactive || selectionFlags.size > 0;
  const projectTarget = checkProjectTarget ? await resolveProjectTarget() : null;
  if (!projectTarget && selectionFlags.size) {
    console.error("Project selections require a Git project outside canonkit and HOME. Run install from the project that should receive them.");
    return null;
  }
  const catalog = projectTarget ? await catalogReader({ project: projectTarget }) : { tools: [], specialists: [], stacks: [] };
  const invalid = validateProjectSelections(selected, catalog);
  if (invalid) {
    console.error(invalid);
    return null;
  }
  const targets = await chooseTargets(flags, { interactive, prompt });
  if (!targets) return null;
  const projectInScope = await chooseProjectScope(projectTarget, {
    interactive,
    noProject: flags.includes("--no-project"),
    prompt,
  });
  if (projectInScope === null) return null;
  let projectItems = { tools: [], specialists: [], stacks: [], toolHarnesses: {} };
  if (projectTarget && projectInScope) {
    projectItems = await chooseProjectItems(catalog, projectTarget, {
      interactive: menu && selectionFlags.size === 0,
      explicit: selected,
      targets,
      prompt,
    });
    if (!projectItems) return null;
  } else if (menu) {
    console.log(
      wrapText(
        "Project items skipped: from a Git project outside canonkit, run npx canonkit add <specialist-or-stack> or npx canonkit tool add <tool>; see npx canonkit list.",
      ),
    );
  }
  return { menu, projectTarget, targets, projectInScope, projectItems };
}

/** The recommended-setup question. Returns the answer, or null when cancelled. */
async function askRecommendedSetup(preview, modelPlan, security, { projectInScope, prompt }) {
  const inScopeSecurityRows = [...(security?.global?.rows ?? []), ...(projectInScope ? (security?.project?.rows ?? []) : [])];
  const hasSecurityChanges = inScopeSecurityRows.some((row) => row.marker !== "=");
  printRecommendedSetup(preview, modelPlan, security, projectInScope);
  const choices = [
    { title: "Yes, use recommended", value: "recommended" },
    ...(modelPlan.hasExisting || hasSecurityChanges ? [{ title: "No, keep current", value: "keep" }] : []),
    { title: "No, customize", value: "customize" },
  ];
  const answer = await askInstallChoice(prompt, {
    type: "select",
    name: "recommended-setup",
    message: "Use the recommended setup?",
    choices,
    initial: 0,
    hint: "Enter accepts the recommended setup",
  });
  return answer.cancelled ? null : answer.value;
}

/** The model menus, writing nothing yet. `{ cancelled: true }` when abandoned. */
async function customizeModels(preview, harnesses, { interactive, prompt }) {
  try {
    return await setupModels(preview, await readAgents(), {
      harnesses,
      ask: prompt,
      isTTY: interactive,
      fromInstall: true,
      deferWrite: true,
    });
  } catch (err) {
    if (/cancelled; nothing was written/.test(err.message)) {
      console.error("Cancelled: nothing was installed.");
      return { cancelled: true };
    }
    throw err;
  }
}

/** Recommended, keep or customize, and the model choices that go with it. Null when cancelled. */
async function decideSetup(preview, security, run) {
  const { flags, targets, interactive, givenSecurityAnswer, dryRun } = run;
  const modelHarnesses = targets.filter((h) => h === "claude" || h === "codex");
  const recommendedFlag = flags.includes("--recommended");
  const showSetupQuestion = interactive && !recommendedFlag && !givenSecurityAnswer && modelHarnesses.length > 0;
  const modelPlan = modelHarnesses.length && (showSetupQuestion || recommendedFlag) ? await prepareRecommendedModels(modelHarnesses, { dryRun }) : null;
  let customModelPlan = null;
  let setupAnswer = recommendedFlag ? "recommended" : (givenSecurityAnswer ?? "default");
  if (showSetupQuestion) {
    setupAnswer = await askRecommendedSetup(preview, modelPlan, security, run);
    if (setupAnswer === null) return null;
  }
  if (setupAnswer === "customize" && modelHarnesses.length) {
    customModelPlan = await customizeModels(preview, modelHarnesses, run);
    if (customModelPlan?.cancelled) return null;
  }
  return { setupAnswer, modelPlan, customModelPlan };
}

async function decideSecurity(preview, security, setupAnswer, { flags, interactive, prompt, givenSecurityAnswer, dryRun }) {
  if (!security) return { securityAnswer: "default", selectedRows: [] };
  const review = (options) => reviewSecurity(preview, security, { ...options, prompt });
  const yes = interactive && flags.includes("--yes");
  if (setupAnswer === "default") return review({ interactive: interactive && !yes && !dryRun, securityAnswer: givenSecurityAnswer, yes });
  if (setupAnswer === "recommended" || setupAnswer === "keep") return review({ interactive: false, securityAnswer: setupAnswer });
  if (setupAnswer === "customize") return review({ interactive: true, securityAnswer: "customize" });
  return { securityAnswer: setupAnswer, selectedRows: [] };
}

/** The summary and the last question. False when the person does not go on. */
async function confirmInstall(preview, security, setup, securityDecision, { targets, projectItems, projectInScope, prompt }) {
  printInstallSummary(preview, { targets, projectItems, projectInScope, ...setup, security, securityDecision });
  const confirmation = await askInstallChoice(prompt, {
    type: "select",
    name: "install-confirmation",
    message: "Write these changes?",
    choices: [
      { title: "Yes, install", value: true },
      { title: "No, cancel (nothing is written)", value: false },
    ],
    initial: 0,
    hint: "Enter writes the changes listed above.",
  });
  if (confirmation.cancelled || !confirmation.value) {
    if (!confirmation.cancelled) console.log("Cancelled: nothing was installed.");
    return false;
  }
  return true;
}

async function applyInstall(tracked, plan, { setupAnswer, modelPlan, customModelPlan }, securityDecision, { dryRun }) {
  const recommended = modelPlan && setupAnswer === "recommended" ? modelPlan : null;
  if (recommended) {
    for (const row of recommended.rows)
      if (row.marker !== "=") tracked.log(fitMenuLine(`${dryRun ? "would apply" : "Applying"} user model choice: ${rowText(row, { padded: false })}`));
  }
  await plan.apply(securityDecision, {
    userModelChoices: recommended ? recommended.document : customModelPlan?.userChoices,
    userModelCatalog: recommended ? recommended.catalog : customModelPlan?.catalog,
    // A dry run leaves the recommended document unfilled; the real run saves it.
    choicesPlanned: !!recommended?.rows.length,
  });
  if (recommended && !dryRun) await recommended.apply(tracked);
  if (customModelPlan?.apply) await customModelPlan.apply();
}

/** The questions, then the writes. False when the person cancelled: nothing was written. */
async function guidedInstall(preview, tracked, plan, run) {
  const setup = await decideSetup(preview, plan.security, run);
  if (!setup) return false;
  const securityDecision = await decideSecurity(preview, plan.security, setup.setupAnswer, run);
  if (run.interactive && !run.dryRun && !(await confirmInstall(preview, plan.security, setup, securityDecision, run))) return false;
  await applyInstall(tracked, plan, setup, securityDecision, run);
  return true;
}

// The selected specialists, stacks and tools, each on its own: one that fails
// marks the run failed and the next one still runs.
async function installProjectItems(ctx, projectItems, { yes, confirmAction, compactInstall }, outcome) {
  const attempt = async (name, install) => {
    try {
      if (await install()) outcome.failed = true;
    } catch (err) {
      outcome.failed = true;
      ctx.log(`Failed ${name}: ${err.message}`);
    }
  };
  for (const name of [...projectItems.specialists, ...projectItems.stacks]) {
    await attempt(name, () => changeProject(ctx, [name]));
  }
  for (const name of projectItems.tools) {
    const harness = projectItems.toolHarnesses[name] ? [projectItems.toolHarnesses[name].join(",")] : undefined;
    await attempt(name, () => toolAdd(ctx, name, { yes, harness, interactive: false, confirmAction, compactInstall }));
  }
}

/** The project items still not installed, by category. */
async function remainingItems(project, catalogReader) {
  const after = await catalogReader({ project });
  return {
    tools: after.tools.filter((item) => !item.active).map((item) => item.name),
    specialists: after.specialists.filter((item) => item.state !== "installed").map((item) => item.name),
    stacks: after.stacks.filter((item) => item.state !== "installed").map((item) => item.name),
  };
}

// Default output is a short grouped summary, so progress is held back for it;
// --verbose prints every step as it happens. Changes `ctx` in place.
function bufferInstallReport(ctx, verbose) {
  const lines = [];
  const changed = new Set();
  if (!verbose) {
    const tag = ctx.dryRun ? "[dry-run] " : "";
    ctx.log = (m) => {
      lines.push(m ? tag + m : "");
    };
    ctx.onChange = (file) => changed.add(file);
  }
  return { lines, changed };
}

async function printOutcome({ lines, changed }, { failed, remaining, cancelled }, { dryRun, interactive, verbose }) {
  if (!verbose) {
    const version = await packageVersion();
    console.log(renderInstallReport(lines, { dryRun, version, changed, failed, remaining, interactive, cancelled }).join("\n"));
  } else if (interactive) {
    const title = cancelled ? "Installation cancelled" : failed ? "Installation incomplete" : dryRun ? "Dry run" : "Installation complete";
    console.log("");
    console.log(interactiveHeading(title));
  }
}

async function runInstall(ctx, args, io) {
  const selection = await resolveProjectSelection(args, io);
  if (!selection) return 1;
  const { menu, projectTarget, targets, projectInScope, projectItems } = selection;
  const { flags, selectionFlags } = args;
  const { interactive, prompt, givenSecurityAnswer, confirmAction, catalogReader } = io;
  const verbose = flags.includes("--verbose");
  const previewLog = ctx.log;
  const report = bufferInstallReport(ctx, verbose);
  const outcome = { failed: true, cancelled: false, remaining: null };
  const run = { flags, interactive, prompt, givenSecurityAnswer, dryRun: ctx.dryRun, targets, projectItems, projectInScope };
  try {
    await trackedGlobal(ctx, targets, async (tracked) => {
      // Decision previews must be visible before prompts, even when install
      // progress is buffered for the compact report.
      const preview = interactive ? { ...tracked, log: previewLog } : tracked;
      const plan = await planInstall(tracked, {
        reference: !flags.includes("--no-reference"),
        wireHooks: flags.includes("--wire-hooks"),
        targets,
        projectInScope,
        showProjectHint: !menu && selectionFlags.size === 0,
      });
      try {
        outcome.cancelled = !(await guidedInstall(preview, tracked, plan, run));
      } finally {
        await plan.close();
      }
    });
    if (outcome.cancelled) return 1;
    outcome.failed = false;
    await installProjectItems(ctx, projectItems, { yes: flags.includes("--yes"), confirmAction, compactInstall: !verbose }, outcome);
    if (projectTarget) {
      outcome.remaining = await remainingItems(projectTarget, catalogReader);
      if (verbose) for (const line of renderRemainingItems(outcome.remaining)) ctx.log(line);
    }
  } finally {
    await printOutcome(report, outcome, { dryRun: ctx.dryRun, interactive, verbose });
  }
  return outcome.failed ? 1 : 0;
}

/* ---------------------------------------------------------- other commands */

async function runUninstall(ctx, { rest, flags }) {
  if (flags.includes("--project")) return uninstallProject(ctx);
  if (rest.length || flags.some((flag) => !["--dry-run", "--claude", "--codex", "--opencode", "--copilot"].includes(flag)))
    throw new Error("uninstall accepts only --dry-run and harness selection flags");
  return uninstallGlobal(ctx, flags);
}

// No menu here: reference is the re-sync after editing a block, run from
// scripts as often as by hand.
async function runReference(ctx, { flags }) {
  const targets = await chooseTargets(flags, { interactive: false });
  await trackedGlobal(ctx, targets, (tracked) => syncReference(tracked, targets));
  return 0;
}

async function runChangeProject(ctx, { command, rest, flags }) {
  if (!rest.length) {
    console.error(`${command}: name required\n`);
    console.error(usage());
    return 1;
  }
  return changeProject(ctx, rest, { remove: command === "remove" || flags.includes("--remove") });
}

async function runSandboxFiles(ctx, { rest, flags }) {
  if (rest.length || flags.some((flag) => !["--dry-run", "--remove"].includes(flag))) {
    console.error("Usage: canonkit git-ignore-sandbox-files [--remove] [--dry-run]\n");
    return 1;
  }
  return gitIgnoreSandboxFiles(ctx, { remove: flags.includes("--remove") });
}

async function runModels(ctx, { rest, flags }) {
  const [sub, ...extra] = rest;
  const picked = pickedTargets(flags);
  if (!["refresh", "show", "setup"].includes(sub) || extra.length) {
    console.error(`models: expected refresh, show or setup${sub && !extra.length ? `, not '${sub}'` : ""}
`);
    console.error(usage());
    return 1;
  }
  const agents = await readAgents();
  if (sub === "refresh") return refreshModels(ctx, { harnesses: picked.length ? picked : TARGETS });
  if (sub === "show") return showModels(ctx, agents, { json: flags.includes("--json"), harnesses: picked.length ? picked : TARGETS });
  return setupModels(ctx, agents, { project: flags.includes("--project"), harnesses: picked.length ? picked : ["claude"] });
}

// Help, version and an unknown option end the run before any command: the exit
// code, or null to go on.
async function earlyExit({ command, flags }) {
  if (flags.includes("-h") || flags.includes("--help") || (!command && !flags.length)) {
    console.log(usage());
    return 0;
  }
  if (flags.includes("-v") || flags.includes("--version")) {
    console.log(await packageVersion());
    return 0;
  }

  const unknown = flags.filter((f) => !KNOWN_FLAGS.includes(f));
  if (unknown.length) {
    console.error(`Unknown option: ${unknown.join(" ")}\n`);
    console.error(usage());
    return 1;
  }
  return null;
}

async function main(
  rawArgv,
  {
    interactive = !!(process.stdin.isTTY && process.stdout.isTTY),
    prompt,
    securityAnswer: givenSecurityAnswer,
    confirmAction,
    resolveProjectTarget = resolveInstallProjectTarget,
    catalogReader = readInstallCatalog,
  } = {},
) {
  const args = parseArgs(rawArgv);
  const { command, rest, flags, harness } = args;
  const early = await earlyExit(args);
  if (early !== null) return early;

  const ctx = context(flags.includes("--dry-run"));
  const misused = flagScopeError(args);
  if (misused) {
    console.error(misused);
    return 1;
  }

  switch (command) {
    case "install":
      return runInstall(ctx, args, { interactive, prompt, givenSecurityAnswer, confirmAction, resolveProjectTarget, catalogReader });
    case "uninstall":
      return runUninstall(ctx, args);
    case "doctor":
      return doctor({ verbose: flags.includes("--verbose"), github: flags.includes("--github") });
    case "reference":
      return runReference(ctx, args);
    case "add":
    case "remove":
      return runChangeProject(ctx, args);
    case "list":
      await list(ctx);
      return 0;
    case "tool":
      return toolCommand(ctx, rest, flags, { harness, confirmAction });
    case "git-ignore-sandbox-files":
      return runSandboxFiles(ctx, args);
    case "models":
      return runModels(ctx, args);
    case "factory":
      return factoryCommand(ctx, rest, { dir: args.dir, yes: flags.includes("--yes"), interactive, prompt });
    default:
      console.error(`Unknown command: ${command}\n`);
      console.error(usage());
      return 1;
  }
}

// Only run when invoked as the CLI. The tests import applyBlock directly, and
// an unguarded call here would install the team as a side effect of importing.
const invokedDirectly =
  process.argv[1] &&
  (() => {
    // npx and global installs launch through a link or shim: compare real paths,
    // or the CLI exits silently without running.
    const real = (p) => {
      try {
        return realpathSync(p);
      } catch {
        return path.resolve(p);
      }
    };
    return real(process.argv[1]) === real(fileURLToPath(import.meta.url));
  })();

if (invokedDirectly) {
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    });
}

export {
  main,
  unsafeWriteRoot,
  unsafeWriteRootMessage,
  applyBlock,
  chooseTargets,
  readAgents,
  parseAgent,
  summaries,
  codexAgent,
  claudeAgent,
  HONORED_FIELDS,
  HOOK_FILES,
  OPENCODE_PLUGIN,
  renderRoutingBlock,
  opencodeAgent,
  copilotAgent,
  replaceProjectBlock,
  readProjectBlock,
  readTools,
  readInstallCatalog,
  resolveInstallProjectTarget,
  chooseProjectItems,
  printInstallSummary,
  parseTool,
  chooseHarness,
  toolAdd,
  sandboxGit,
  gitHooksPreflight,
  // Exported only for test/e2e/security-cli.test.js: it is not a consumer API.
  applySecurityAnswer,
};
