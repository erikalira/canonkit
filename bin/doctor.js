/**
 * `canonkit doctor`: read-only checks of the install and of the security posture
 * of this machine and project.
 */
import path from "node:path";
import os from "node:os";
import { existsSync, lstatSync, statSync, accessSync, realpathSync, constants as fsc } from "node:fs";
import { spawnSync } from "node:child_process";
import {
  settingsPath,
  claudeHome,
  plain,
  codexHome,
  opencodeDir,
  tilde,
  ROSTER,
  ROUTING,
  HOOK,
  HOOKS_DIR,
  CODEX,
  opencodeAgentsDir,
  OPENCODE,
  requireHook,
  slash,
  copilotAgentsDir,
} from "./paths.js";
import {
  isSandboxNullPlaceholder,
  safePath,
  parseSecuritySettings,
  trustedOwnedAllowRead,
  assessClaude,
  compileSecurity,
  withModelsRead,
  detectRuntimeRoots,
  compileRuntimeReads,
  MODELS_READ_ITEM,
  compileTelemetryRead,
  telemetryReadSymlink,
  TELEMETRY_READ_ITEM,
  TELEMETRY_EXPOSURE,
  isInstructionFilesKey,
  MAX_SECURITY_BYTES,
  readSecurityBytes,
  inspectCodex,
  inspectOpencode,
  repositoryRoot,
  collectEnvironment,
} from "./security.js";
import { optionalBytes, securityDigest, toLf, readRegularSync, readOwned } from "./managed-files.js";
import { InstallManifest } from "./install-manifest.js";
import { installCatalog, scopedSecurityManifest } from "./install-catalog.js";
import { readAgents, core, claudeAgent, choiceFor, opencodeAgent, copilotAgent } from "./agents.js";
import { readWindowsRoots } from "./exec.js";
import { isObject, opencodeConfigPath, checkClaudeWiring, checkCodexHook, checkOpencodeHook, checkForwarder } from "./hook-wiring.js";
import { isCanonicalClaudeHook } from "./claude-hooks.js";
import { readChoices, userConfigPath, inspectChoicesCopy } from "./model-config.js";
import { modelDiagnosis } from "./models-command.js";
import { renderDoctorReport } from "./doctor-report.js";
import { sandboxPlaceholderDiagnosis, gitConfigLockDiagnosis } from "./sandbox-files.js";
import { branchProtectionRow } from "./branch-protection.js";
import { formerAgents, installedFor } from "./upgrade.js";
import { diagnoseRoster, readManagedInstructionFiles } from "./roster-check.js";

/* ---------------------------------------------------------------- security */

/** The Claude Code settings files in sight, each as { label, data } or { label, error }. */
async function readClaudeSources(root, add) {
  const sources = [];
  for (const [label, file] of [
    ["user", settingsPath()],
    ["user-local", path.join(claudeHome(), "settings.local.json")],
    ...(root
      ? [
          ["project", path.join(root, ".claude", "settings.json")],
          ["project-local", path.join(root, ".claude", "settings.local.json")],
        ]
      : []),
  ]) {
    try {
      // Doctor only: inside the sandbox the placeholder is /dev/null (char device 1:3) over the real 0-byte file.
      const devNull = label === "project-local" && (await isSandboxNullPlaceholder(file));
      if (!devNull) await safePath(file);
      const bytes = devNull ? Buffer.alloc(0) : await optionalBytes(file);
      // Doctor only: the sandbox's 0-byte placeholder for settings.local.json is not a broken config.
      if (label === "project-local" && bytes !== null && bytes.length === 0) {
        add("OK", "security claude placeholder", `${label}: empty file, probably a sandbox placeholder; ignored`);
        sources.push({ label, data: null });
        continue;
      }
      sources.push({ label, data: bytes === null ? null : parseSecuritySettings(bytes, label) });
    } catch {
      sources.push({ label, error: true });
    }
  }
  return sources;
}

/** Only "it is not there" is absence; a permission error or an oversized file propagates and reads as unknown. */
const absentFile = (err) => ["ENOENT", "ENOTDIR", "ENOTREG"].includes(err.code);

function readMemoryText(file) {
  try {
    if (statSync(file).size > MAX_SECURITY_BYTES) throw new Error(`${file} exceeds the size limit`);
    return readRegularSync(file).toString("utf8");
  } catch (err) {
    if (absentFile(err)) return null;
    throw err;
  }
}

const isFile = (file) => {
  try {
    return statSync(file).isFile();
  } catch (err) {
    if (absentFile(err)) return false;
    throw err;
  }
};

const resolvedHome = () => {
  try {
    return realpathSync(os.homedir());
  } catch {
    return os.homedir();
  }
};

// roster: does Claude Code load ~/AGENTS.md here? Computed from files, no session is started.
async function checkRoster({ add, evidence, sources }) {
  const rows = diagnoseRoster({
    // process.cwd() is already resolved, so home must be too for "is this project under home" to hold.
    home: resolvedHome(),
    cwd: process.cwd(),
    claudeDir: claudeHome(),
    managed: await readManagedInstructionFiles(),
    user: sources.find((source) => source.label === "user") ?? null,
    claudeVersion: evidence.claudeVersion,
    readText: readMemoryText,
    exists: isFile,
  });
  for (const row of rows) add(row.status, "security claude roster", row.detail);
}

function checkClaudeVersion({ add, evidence }) {
  add(
    "WARN",
    "security claude version",
    evidence.versionEvidence === "windows-binary-ignored"
      ? `unknown; a Windows copy at ${plain(evidence.ignoredWindowsBinary)} was ignored (it reads Windows settings, not these); no authenticated session or boundary test was started`
      : `${evidence.claudeVersion ?? "unknown"}; ${evidence.versionEvidence}; no authenticated session or boundary test was started`,
  );
}

const userReceipt = async () => new InstallManifest({ home: os.homedir(), ...(await installCatalog(await readAgents())), targets: ["claude"], dryRun: true });

// allowRead items canonkit appended (per the user receipt) are not review-worthy exceptions.
async function ownedAllowReadItems() {
  try {
    const receipt = await userReceipt();
    if (await receipt.load())
      return trustedOwnedAllowRead(receipt.data.entries["claude:json:settings.json"]?.securityChanges?.["sandbox.filesystem.allowRead"]?.appendedItems);
  } catch {
    /* an unreadable receipt is reported by the tracked-policy check below */
  }
  return [];
}

async function checkClaudeControls({ add, evidence, sources }) {
  const ownedAllowRead = await ownedAllowReadItems();
  for (const detail of assessClaude(sources, evidence, { ownedAllowRead }))
    add(detail.status, `security claude ${detail.control}`, `${detail.coverage}: ${detail.detail}`);
  const profile =
    evidence.platform === "win32"
      ? "native-windows-partial"
      : evidence.sandboxCapability === "available-unverified"
        ? "sandbox-configured-runtime-unverified"
        : "available-file-controls-partial";
  add("WARN", "security claude desired-profile", `partial: ${profile}; configured keys do not establish effective session containment`);
}

function checkDesiredProjectControls({ add, evidence, sources, root }) {
  const user = sources.find((source) => source.label === "user");
  const project = sources.find((source) => source.label === "project");
  if (!root || project?.error || user?.error) return;
  const projectLocal = sources.find((source) => source.label === "project-local");
  const desired = compileSecurity(project?.data ?? {}, evidence, {
    userSettings: user?.data ?? {},
    projectLocalSettings: projectLocal?.data ?? {},
    projectLocalSettingsKnown: !projectLocal?.error,
  });
  for (const row of desired.rows.filter((item) => item.current === null && item.marker === "+")) {
    add(
      "WARN",
      "security claude desired-controls",
      `partial: ${row.path} is not set in effective project settings; ${row.reason}. Apply with canonkit install --recommended`,
    );
  }
  if (desired.changes.length)
    add(
      "WARN",
      "security claude desired-controls",
      `partial: supported project controls pending: ${desired.changes.join(", ")}; run canonkit install --claude from this project`,
    );
  if (desired.gaps.includes("sandbox-autoapproval-disabled-under-strict-profile")) recommendAutoApproval(add, project, projectLocal);
}

function recommendAutoApproval(add, project, projectLocal) {
  const target =
    projectLocal?.data?.sandbox?.autoAllowBashIfSandboxed === false
      ? "this project's .claude/settings.local.json"
      : project?.data?.sandbox?.autoAllowBashIfSandboxed === false
        ? "this project's .claude/settings.json"
        : "user Claude settings";
  add(
    "WARN",
    "security claude approval-recommendation",
    `partial: sandbox.autoAllowBashIfSandboxed is explicitly false with the strict sandbox profile; set it to true in ${target} if desired; canonkit install offers this change from a terminal. Doctor did not edit settings`,
  );
}

const sandboxEnabled = (sources) => sources.some((source) => source.data?.sandbox?.enabled === true);

function checkRuntimeReads({ add, evidence, sources, root }, allowRead) {
  const detected =
    evidence.sandboxCapability === "available-unverified"
      ? withModelsRead(detectRuntimeRoots({ cwd: root ?? process.cwd(), windowsRoots: readWindowsRoots() }))
      : undefined;
  const runtime = compileRuntimeReads({ sandbox: { filesystem: { allowRead } } }, evidence, { detected });
  // This warning is a hint when any loaded scope enables sandboxing; settings precedence is left to the install flow.
  if (runtime.proposed.some((entry) => entry.item === MODELS_READ_ITEM) && sandboxEnabled(sources))
    add(
      "WARN",
      "security claude models-file",
      `partial: ${MODELS_READ_ITEM} is not in sandbox.filesystem.allowRead of user settings; sandboxed canonkit models show would report "inherit" for every agent instead of your choices. Re-run canonkit install from a terminal. Doctor did not edit settings`,
    );
  const uncovered = runtime.proposed.filter((entry) => entry.item !== MODELS_READ_ITEM);
  for (const item of uncovered)
    add(
      "WARN",
      "security claude runtime-reads",
      `partial: ${item.item} (${item.label}) is not covered by sandbox.filesystem.allowRead in user settings; sandboxed commands may not find it. Add it, e.g. "sandbox": { "filesystem": { "allowRead": ["${item.item}"] } }, or run canonkit install from a terminal. Doctor did not edit settings`,
    );
  for (const entry of runtime.broad)
    add(
      "WARN",
      "security claude runtime-reads",
      `partial: a sandbox.filesystem.allowRead entry (${entry}) covers the whole home directory, so shell reads of home are reopened and shell read coverage stays partial; replace it with the specific runtime folders`,
    );
  if (runtime.covered.length && !uncovered.length && !runtime.broad.length)
    add(
      "OK",
      "security claude runtime-reads",
      `configured: ${runtime.covered.map((item) => item.item).join(", ")} covered by sandbox.filesystem.allowRead in user settings`,
    );
}

// Informational and always OK: leaving the folder closed is a valid choice. Silent unless the sandbox is on and canonkit is installed for Claude.
async function checkTelemetryRead({ add, evidence, sources }, userSources, allowRead) {
  const claudeInstalled =
    existsSync(path.join(claudeHome(), "canonkit-dashboard")) ||
    userSources.some((source) =>
      Object.values(isObject(source.data?.hooks) ? source.data.hooks : {})
        .flat()
        .some((group) => Array.isArray(group?.hooks) && group.hooks.some((hook) => isCanonicalClaudeHook(hook, claudeHome()))),
    );
  if (!claudeInstalled || !sandboxEnabled(sources)) return;
  const telemetry = compileTelemetryRead({ sandbox: { filesystem: { allowRead } } }, evidence, {
    claudeInstalled,
    symlinked: await telemetryReadSymlink(),
  });
  if (telemetry.covered)
    add(
      "OK",
      "security claude telemetry-read",
      `${TELEMETRY_READ_ITEM} is readable by sandboxed commands. The history holds session IDs, project names, agent names, usage metadata (tool names, models, token and size counts, timestamps) and the paths of files that gates flagged (see docs/telemetry.md)`,
    );
  else if (telemetry.proposed)
    add(
      "OK",
      "security claude telemetry-read",
      `${TELEMETRY_READ_ITEM} is closed to sandboxed commands (opt-in, by choice). ${TELEMETRY_EXPOSURE} The customize review of canonkit install offers it; doctor did not edit settings`,
    );
}

async function checkUserReadExceptions(security) {
  const userSources = security.sources.filter((source) => ["user", "user-local"].includes(source.label));
  if (!userSources.length || userSources.some((source) => source.error)) return;
  // A non-array value stays raw so compileRuntimeReads flags it ambiguous (flatMap would wrap a string into a valid-looking entry).
  const rawReads = userSources.map((source) => source.data?.sandbox?.filesystem?.allowRead).filter((value) => value != null);
  const allowRead = rawReads.find((value) => !Array.isArray(value)) ?? rawReads.flat();
  checkRuntimeReads(security, allowRead);
  await checkTelemetryRead(security, userSources, allowRead);
}

function checkContainment({ add, evidence }) {
  if (evidence.container === "indicated")
    add(
      "WARN",
      "security container",
      "unknown: exposed mounts, privilege, host sockets and egress have not been verified; a container marker is not containment evidence",
    );
  add(
    "WARN",
    "security remediation",
    "partial: reapply supported native controls with canonkit install --claude from the project; update Claude for newer controls. Optional WSL2 or a validated container can provide a stronger shell boundary after separate preparation and verification; no provisioning or direct-launch interception is performed",
  );
}

/** Whether the settings still hold what the receipt says canonkit set. */
async function checkTracked({ add, sources }, receipt, id, label) {
  try {
    if (!(await receipt.load())) return;
    const entry = receipt.data.entries[id];
    if (!entry?.afterSnapshot || !entry.securityChanges) return;
    receipt.target(entry);
    const bytes = await readSecurityBytes(path.join(receipt.dir, "backups", entry.afterSnapshot));
    if (!bytes || securityDigest(bytes) !== entry.hash) throw new Error("Private snapshot evidence does not match");
    const installed = parseSecuritySettings(bytes);
    const source = sources.find((item) => item.label === label);
    if (source?.error) return; // The malformed/inaccessible source already fails assessment.
    const get = (data, keys) => keys.reduce((value, key) => value?.[key], data);
    for (const [key, record] of Object.entries(entry.securityChanges)) {
      const keys = key.split(".");
      if (Object.hasOwn(record, "appendedItems")) {
        // Appended read exceptions: the install snapshot must hold them. A later removal is the user's
        // choice (it narrows access); the runtime-reads check reports a missing one.
        const list = get(installed, keys);
        if (!Array.isArray(list) || record.appendedItems.some((item) => !list.includes(item))) throw new Error("Ownership evidence does not match");
        continue;
      }
      if (get(installed, keys) !== record.afterValue) throw new Error("Ownership evidence does not match");
      // Project instructions is the user's to change; the roster row reports what the current value does.
      if (isInstructionFilesKey(key)) continue;
      if (get(source?.data, keys) !== record.afterValue)
        add(
          "FAIL",
          "security claude tracked-policy",
          `partial: tracked ${label} setting ${key} is missing or changed; re-run canonkit install${label === "project" ? " from this project" : ""}`,
        );
    }
  } catch {
    add("FAIL", "security receipt", `unknown: ${label} receipt or private evidence cannot be validated; no repair performed`);
  }
}

async function checkReceipts(security) {
  const { add, root } = security;
  await checkTracked(security, await userReceipt(), "claude:json:settings.json", "user");
  if (!root) {
    add(
      "WARN",
      "security project",
      "unavailable: not inside a project (Git repository); run canonkit install from the project you want to set up. User settings are checked separately",
    );
    return;
  }
  // Read provenance without starting/recovering a store or creating locks.
  const receipt = scopedSecurityManifest({ dryRun: true, log: () => {} }, root);
  const hasReceipt = await receipt.load();
  if (!hasReceipt || !receipt.data?.entries["project:json:.claude/settings.json"]) {
    add(
      "WARN",
      "security project",
      `not configured for this project; user settings do not cover it (${root}). Run canonkit install --claude from this project to set it up`,
    );
  }
  await checkTracked(security, receipt, "project:json:.claude/settings.json", "project");
}

async function checkOtherHarnessConfigs({ add }) {
  const readConfig = async (file) => {
    try {
      await safePath(file);
      const bytes = await optionalBytes(file);
      return bytes?.toString("utf8") ?? null;
    } catch {
      return undefined;
    }
  };
  const inaccessible = { coverage: "unknown", detail: "configuration inaccessible; no enforcement changed" };
  const codex = await readConfig(path.join(codexHome(), "config.toml"));
  const codexSummary = codex === undefined ? inaccessible : inspectCodex(codex);
  add("WARN", "security codex", `${codexSummary.coverage}: ${codexSummary.detail}`);
  const ocJsonc = path.join(opencodeDir(), "opencode.jsonc");
  const isJsonc = existsSync(ocJsonc),
    opencode = await readConfig(isJsonc ? ocJsonc : opencodeConfigPath());
  const ocSummary = opencode === undefined ? inaccessible : inspectOpencode(opencode, isJsonc);
  add("WARN", "security opencode", `${ocSummary.coverage}: ${ocSummary.detail}`);
}

async function securityDiagnosis() {
  const rows = [],
    add = (status, check, detail) => rows.push({ status, check, detail, more: [] });
  let root = null;
  try {
    root = await repositoryRoot();
  } catch {
    add("FAIL", "security project", "unknown: unsafe or invalid project root");
  }
  const evidence = await collectEnvironment({ cwd: root ?? process.cwd(), windowsRoots: readWindowsRoots() });
  add(
    "OK",
    "security environment",
    `detected ${evidence.platform}, WSL ${evidence.wsl}, container ${evidence.container}; sandbox capability ${evidence.sandboxCapability}; runtime unknown`,
  );
  const sources = await readClaudeSources(root, add);
  const security = { add, root, evidence, sources };
  checkClaudeVersion(security);
  await checkRoster(security);
  await checkClaudeControls(security);
  checkDesiredProjectControls(security);
  await checkUserReadExceptions(security);
  checkContainment(security);
  await checkReceipts(security);
  await checkOtherHarnessConfigs(security);
  return rows;
}

/* ----------------------------------------------------------------- install */

/** What every install check reads from, and where its rows go. */
async function doctorEnvironment() {
  const results = [];
  return {
    home: os.homedir(),
    claudeDir: claudeHome(),
    results,
    // `scope: "project"` marks a row about the current project; no scope means user level.
    add: (status, check, detail, more = [], scope) => results.push({ status, check, detail, more, ...(scope ? { scope } : {}) }),
    text: (p) => {
      try {
        return toLf(readRegularSync(p).toString("utf8"));
      } catch {
        return null;
      }
    },
    agents: core(await readAgents()),
  };
}

// agents: every core agent in ~/.claude/agents, matching what install would
// write now (this package's agent plus the user's model choices). A choices
// file doctor cannot read is reported by the models check.
async function checkClaudeAgents({ home, claudeDir, agents, add, text }) {
  let userChoices;
  try {
    userChoices = await readChoices(userConfigPath(home));
  } catch {
    userChoices = undefined;
  }
  const missing = [],
    stale = [];
  for (const a of agents) {
    const x = text(path.join(claudeDir, "agents", `${a.name}.md`));
    if (x === null) missing.push(a.name);
    else if (x !== claudeAgent(a, choiceFor(a, "claude", { user: userChoices }))) stale.push(a.name);
  }
  if (missing.length) {
    add("FAIL", "agents", `missing from ~/.claude/agents: ${missing.join(", ")} — run npx canonkit install`);
  } else if (stale.length) {
    add("WARN", "agents", `differ from this package's: ${stale.join(", ")} — run npx canonkit install`);
  } else {
    add("OK", "agents", `${agents.length} core agents in ~/.claude/agents`);
  }
}

// Leftovers from installs before 2.1: ~/.agents/<old>.md is read by no harness,
// and nothing records it, so it is only reported.
function checkAgentLeftovers({ home, agents, add, text }) {
  const leftovers = formerAgents(agents)
    .filter(({ old }) => text(path.join(home, ".agents", `${old}.md`)) !== null)
    .map(({ old, name }) => `${old} (now ${name})`);
  if (leftovers.length) {
    add("WARN", "agents leftovers", `~/.agents has copies under old agent names: ${leftovers.join(", ")} — not read by any harness; delete them by hand`);
  }
}

// Old-named files an upgrade kept, and role names held by a file of the person's.
async function checkRenamed({ add }) {
  const kept = [];
  const unowned = [];
  try {
    const receipt = await userReceipt();
    const installed = await receipt.load();
    for (const spec of receipt.catalog.values()) {
      if (!spec.replacedBy && !(installed && spec.relative.startsWith("agents/") && !receipt.data.entries[spec.id])) continue;
      const file = receipt.target(spec);
      if (!lstatSync(file, { throwIfNoEntry: false })) continue; // a link counts: existsSync would follow it
      if (spec.replacedBy) kept.push(`${tilde(file)} (now ${path.basename(receipt.catalog.get(spec.replacedBy).relative)})`);
      else unowned.push(tilde(file));
    }
  } catch {
    return; // an unreadable receipt is reported by the tracked-policy check
  }
  if (unowned.length)
    add("WARN", "agent names", `not CanonKit's agent: ${unowned.join(", ")} — your file is kept, so CanonKit's agent for that role is not installed there`);
  if (kept.length)
    add(
      "WARN",
      "renamed agents",
      `old-named files: ${kept.join(", ")} — npx canonkit install removes those it wrote and nothing changed; delete the rest by hand`,
    );
}

// An opt-in harness is checked only where it was installed for — any core agent
// in its folder says it was. Compared with what install would generate now,
// since these are not copies of the source.
function checkGeneratedAgents({ agents, add, text }, { harness, dir, suffix, render }) {
  const found = agents.map((a) => [a, text(path.join(dir, `${a.name}${suffix}`))]);
  if (!installedFor(agents, (name) => path.join(dir, `${name}${suffix}`))) return;
  const missing = found.filter(([, t]) => t === null).map(([a]) => a.name);
  const stale = found.filter(([a, t]) => t !== null && t !== render(a)).map(([a]) => a.name);
  const where = tilde(dir);
  const check = `${harness} agents`;
  if (missing.length) add("FAIL", check, `missing from ${where}: ${missing.join(", ")} — run npx canonkit install --${harness}`);
  else if (stale.length) add("WARN", check, `differ from this package's: ${stale.join(", ")} — run npx canonkit install --${harness}`);
  else add("OK", check, `${agents.length} core agents in ${where}, current`);
}

const hasBlock = (text, file, [start, end]) => Boolean(text(file)?.includes(start) && text(file)?.includes(end));

// reference: the managed blocks the team's rules live in.
function checkReference({ home, claudeDir, add, text }) {
  const blocks = [
    [path.join(home, "AGENTS.md"), ROSTER],
    [path.join(claudeDir, "CLAUDE.md"), ROUTING],
  ];
  const noBlock = blocks.filter(([f, markers]) => !hasBlock(text, f, markers)).map(([f]) => tilde(f));
  if (noBlock.length) add("FAIL", "reference", `no managed block in ${noBlock.join(", ")} — run npx canonkit reference`);
  else add("OK", "reference", "managed blocks in ~/AGENTS.md and ~/.claude/CLAUDE.md");
}

// hook file and syntax: on disk, this package's, and parseable — a hook that
// does not parse fails open, which turns every gate off with no sign.
async function checkHookFile({ claudeDir, add, text }) {
  const hookFile = path.join(claudeDir, "hooks", HOOK);
  const hookText = text(hookFile);
  if (hookText === null) {
    add("FAIL", "hook file", `${tilde(hookFile)} is not on disk — run npx canonkit install`);
    add("FAIL", "hook syntax", "nothing to check: the hook is not on disk");
    return;
  }
  if (hookText !== (await readOwned(path.join(HOOKS_DIR, HOOK)))) {
    add("WARN", "hook file", `${tilde(hookFile)} differs from this package's — run npx canonkit install (a local edit is kept as .local.bak)`);
  } else {
    add("OK", "hook file", `${tilde(hookFile)}, same as this package's`);
  }
  const check = spawnSync(process.execPath, ["--check", hookFile], { encoding: "utf8" });
  if (check.status === 0) add("OK", "hook syntax", "node --check passes");
  else
    add(
      "FAIL",
      "hook syntax",
      `node --check fails: ${
        (/^\w*Error\b.*$/m.exec(check.stderr ?? "") ?? [
          String(check.stderr ?? check.error)
            .trim()
            .split("\n")[0],
        ])[0]
      }`,
    );
}

// codex reference: Codex does not read ~/AGENTS.md from a repo below home, so
// its team rules live in its own block. opencode reference: the block says which
// of OpenCode's rules its plugin enforces. Each is checked only where its
// harness was installed for — any core agent in its agents folder says it was.
function checkHarnessReferences({ agents, add, text }) {
  for (const { harness, agentFile, file, markers, consequence } of [
    {
      harness: "codex",
      agentFile: (name) => path.join(codexHome(), "agents", `${name}.toml`),
      file: () => path.join(codexHome(), "AGENTS.md"),
      markers: CODEX,
      consequence: "Codex does not read ~/AGENTS.md from a repo below home, so it does not see the team's rules",
    },
    {
      harness: "opencode",
      agentFile: (name) => path.join(opencodeAgentsDir(), `${name}.md`),
      file: () => path.join(opencodeDir(), "AGENTS.md"),
      markers: OPENCODE,
      consequence: "OpenCode does not see which of its rules a plugin enforces",
    },
  ]) {
    if (!installedFor(agents, agentFile)) continue;
    const block = file();
    if (hasBlock(text, block, markers)) add("OK", `${harness} reference`, `managed block in ${tilde(block)}`);
    else add("WARN", `${harness} reference`, `no managed block in ${tilde(block)}: ${consequence} — run npx canonkit reference --${harness}`);
  }
}

// codex AGENTS.override.md: Codex reads it in place of AGENTS.md in the same
// folder, so the synced codex block is never loaded while it exists.
function checkCodexOverride({ add }) {
  const override = path.join(codexHome(), "AGENTS.override.md");
  if (!existsSync(override)) return;
  add(
    "WARN",
    "codex AGENTS.override.md",
    `${tilde(override)} exists: Codex reads it instead of ${tilde(path.join(codexHome(), "AGENTS.md"))}, so the codex block is not loaded — move its rules into the override or remove the override`,
  );
}

// log: where every gate and dispatch is recorded; the Stop gate reads it. Checked
// without writing: the folder, or the nearest existing parent the hook creates it in.
function checkLog({ claudeDir, add }) {
  const logDir = path.join(claudeDir, "canonkit-activity");
  let probe = logDir;
  while (!existsSync(probe) && path.dirname(probe) !== probe) probe = path.dirname(probe);
  try {
    if (!statSync(probe).isDirectory()) throw new Error("not a folder");
    accessSync(probe, fsc.W_OK);
    add("OK", "log", probe === logDir ? `${tilde(logDir)} is writable` : `${tilde(logDir)} will be created on the first event`);
  } catch (err) {
    add("FAIL", "log", `cannot write ${tilde(probe)} (${err.code ?? err.message}): no gate is recorded, so the Stop gate never fires`);
  }
}

// config: what the gates resolve to from here, by this package's hook module.
function checkProjectConfig({ add }) {
  const { projectConfig } = requireHook();
  const cfg = projectConfig(process.cwd());
  const found = cfg.file && existsSync(cfg.file);
  const parts = [`file ${found ? slash(cfg.file) : "none (defaults)"}`, `root ${slash(cfg.root)}`];
  if (found) parts.push(`${cfg.include.length} include, ${cfg.exclude.length} exclude, ${cfg.perf.length} perfBudgets`);
  if (cfg.project) {
    parts.push(`project ${slash(cfg.project.file)} also applies ${cfg.project.include.length} include, ${cfg.project.perf.length} perfBudgets`);
  }
  const ignored = [
    ...cfg.ignored.map((i) => `ignored ${i.where}: ${i.why}`),
    ...(cfg.project?.ignored ?? []).map((i) => `ignored in the project file ${i.where}: ${i.why}`),
  ];
  add(ignored.length ? "WARN" : "OK", "config", parts.join(", "), ignored, "project");
}

// models: stored choices against the stored discovery; never starts a harness.
async function checkModels({ home, add }) {
  for (const row of await modelDiagnosis(await readAgents(), { home, cwd: process.cwd() })) add(row.status, row.check, row.detail, [], row.scope);
}

const COPY_PROBLEMS = {
  missing: "is missing",
  outdated: "differs from your choices",
  leftover: "is left over: you have no user choices",
  link: "is a link, or sits in a linked folder, and is never written; replace the link",
  "not-a-file": "is not a regular file; move it away",
  unreadable: "or its folder, cannot be read; fix the permissions",
};

// models copy: what Claude Code's Read tool sees of the user choices. Silent
// while the orchestrate skill is not installed or there is nothing to compare.
async function checkChoicesCopy({ home, add }) {
  let found;
  try {
    found = await inspectChoicesCopy(home);
  } catch (err) {
    add("WARN", "models copy", `cannot check the copy of your model choices that Claude Code reads: ${err.message}`);
    return;
  }
  if (!found) return;
  const { file, source, state } = found;
  if (state !== "current") add("WARN", "models copy", `${tilde(file)}, which Claude Code reads, ${COPY_PROBLEMS[state]} — run npx canonkit install --claude`);
  else if (source) add("OK", "models copy", `${tilde(file)} matches your user choices`);
}

// Rows about Claude Code say nothing on a machine installed only for another
// harness, and the optional hook's rows nothing while no hook is wired.
function relevantRows({ claudeDir, agents, results }, claudeHooksActive) {
  const claudeInstalled = installedFor(agents, (name) => path.join(claudeDir, "agents", `${name}.md`));
  const otherInstalled =
    installedFor(agents, (name) => path.join(codexHome(), "agents", `${name}.toml`)) ||
    installedFor(agents, (name) => path.join(opencodeAgentsDir(), `${name}.md`));
  const claudeChecks = new Set(["agents", "reference", "hook file", "hook syntax", "hook wiring", "log", "forwarder", "config"]);
  const optionalChecks = new Set(["hook file", "hook syntax", "log"]);
  return results.filter((row) => (claudeInstalled || !otherInstalled || !claudeChecks.has(row.check)) && (claudeHooksActive || !optionalChecks.has(row.check)));
}

/** Prints the rows and returns the exit code. */
function printReport(report, verbose) {
  if (!verbose) {
    const { lines, failed: bad } = renderDoctorReport(report);
    console.log(lines.join("\n"));
    return bad ? 1 : 0;
  }
  for (const r of report) {
    console.log(`${r.status.padEnd(4)} ${r.check}: ${r.detail}`);
    for (const m of r.more) console.log(`       ${m}`);
  }
  const failed = report.filter((r) => r.status === "FAIL").length;
  console.log("");
  console.log(failed ? `${failed} check${failed === 1 ? "" : "s"} failed.` : "No check failed.");
  return failed ? 1 : 0;
}

/**
 * Is the install doing what the routing block says it does? Every gate fails
 * open by design, so a broken install looks exactly like a quiet one; this is
 * where it shows. One line per check, `OK|WARN|FAIL <check>: <detail>`, for a
 * person to read — the exit code (1 on any FAIL) is the contract.
 *
 * Read-only: it writes nothing, not even a probe file for the log check, and it
 * runs no code from ~/.claude — the config is resolved with this package's own
 * hook module, and the installed hook is only syntax-checked.
 */
async function doctor({ verbose = false, github = false } = {}) {
  const env = await doctorEnvironment();
  // The order of these calls is the order of the rows.
  await checkClaudeAgents(env);
  checkAgentLeftovers(env);
  await checkRenamed(env);
  checkGeneratedAgents(env, { harness: "opencode", dir: opencodeAgentsDir(), suffix: ".md", render: opencodeAgent });
  checkGeneratedAgents(env, { harness: "copilot", dir: copilotAgentsDir(), suffix: ".agent.md", render: copilotAgent });
  checkReference(env);
  await checkHookFile(env);
  const claudeHooksActive = checkClaudeWiring(env);
  checkCodexHook(env);
  checkOpencodeHook(env);
  checkHarnessReferences(env);
  checkCodexOverride(env);
  checkLog(env);
  checkForwarder(env);
  checkProjectConfig(env);
  await checkModels(env);
  await checkChoicesCopy(env);

  const report = relevantRows(env, claudeHooksActive);
  report.push(...(await securityDiagnosis()));
  report.push(...(await sandboxPlaceholderDiagnosis()));
  report.push(...(await gitConfigLockDiagnosis()));
  // Only on --github: it runs gh and uses the network.
  if (github) report.push({ check: "branch protection", scope: "project", ...(await branchProtectionRow()) });
  return printReport(report, verbose);
}

export { doctor };
