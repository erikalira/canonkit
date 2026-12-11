/**
 * `canonkit doctor`: read-only checks of the install and of the security posture
 * of this machine and project.
 */
import path from "node:path";
import os from "node:os";
import { existsSync, readFileSync, statSync, accessSync, constants as fsc } from "node:fs";
import { spawnSync } from "node:child_process";
import {
  repositoryRoot,
  collectEnvironment,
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
  readSecurityBytes,
  inspectCodex,
  inspectOpencode,
  readSettingsText,
} from "./security.js";
import { readWindowsRoots } from "./exec.js";
import {
  settingsPath,
  claudeHome,
  plain,
  codexHome,
  opencodeDir,
  opencodeAgentsDir,
  tilde,
  copilotAgentsDir,
  ROSTER,
  ROUTING,
  HOOK,
  HOOKS_DIR,
  HOOK_FILES,
  OPENCODE_PLUGIN,
  CODEX,
  OPENCODE,
  slash,
  pathKey,
  requireHook,
} from "./paths.js";
import { optionalBytes, securityDigest, toLf, readRegularSync, readOwned } from "./managed-files.js";
import { InstallManifest } from "./install-manifest.js";
import { installCatalog, scopedSecurityManifest } from "./install-catalog.js";
import { readAgents, core, claudeAgent, choiceFor, opencodeAgent, copilotAgent } from "./agents.js";
import {
  isObject,
  opencodeConfigPath,
  wiringGaps,
  mentionsHook,
  HOOK_EVENTS,
  codexHooksDir,
  codexHooksPath,
  codexCommand,
  CODEX_MATCHER,
  opencodeHooksDir,
  opencodePluginPath,
  OPENCODE_ASKS,
  ruleText,
  asksNotInEffect,
  deniesShell,
  asksByHand,
  LEGACY,
  legacyRunners,
} from "./hook-wiring.js";
import { isCanonicalClaudeHook } from "./claude-hooks.js";
import { readChoices, userConfigPath } from "./model-config.js";
import { modelDiagnosis } from "./models-command.js";
import { sandboxPlaceholderDiagnosis } from "./sandbox-files.js";
import { renderDoctorReport } from "./doctor-report.js";

/* ------------------------------------------------------------------ doctor */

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
  add(
    "WARN",
    "security claude version",
    evidence.versionEvidence === "windows-binary-ignored"
      ? `unknown; a Windows copy at ${plain(evidence.ignoredWindowsBinary)} was ignored (it reads Windows settings, not these); no authenticated session or boundary test was started`
      : `${evidence.claudeVersion ?? "unknown"}; ${evidence.versionEvidence}; no authenticated session or boundary test was started`,
  );
  // allowRead items canonkit appended (per the user receipt) are not review-worthy exceptions.
  let ownedAllowRead = [];
  try {
    const receipt = new InstallManifest({ home: os.homedir(), ...(await installCatalog(await readAgents())), targets: ["claude"], dryRun: true });
    if (await receipt.load())
      ownedAllowRead = trustedOwnedAllowRead(
        receipt.data.entries["claude:json:settings.json"]?.securityChanges?.["sandbox.filesystem.allowRead"]?.appendedItems,
      );
  } catch {
    /* an unreadable receipt is reported by the tracked-policy check below */
  }
  for (const detail of assessClaude(sources, evidence, { ownedAllowRead }))
    add(detail.status, `security claude ${detail.control}`, `${detail.coverage}: ${detail.detail}`);
  const profile =
    evidence.platform === "win32"
      ? "native-windows-partial"
      : evidence.sandboxCapability === "available-unverified"
        ? "sandbox-configured-runtime-unverified"
        : "available-file-controls-partial";
  add("WARN", "security claude desired-profile", `partial: ${profile}; configured keys do not establish effective session containment`);
  const user = sources.find((source) => source.label === "user");
  const project = sources.find((source) => source.label === "project");
  if (root && !project?.error && !user?.error) {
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
    if (desired.gaps.includes("sandbox-autoapproval-disabled-under-strict-profile")) {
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
  }
  const userSources = sources.filter((source) => ["user", "user-local"].includes(source.label));
  if (userSources.length && !userSources.some((source) => source.error)) {
    // A non-array value stays raw so compileRuntimeReads flags it ambiguous (flatMap would wrap a string into a valid-looking entry).
    const rawReads = userSources.map((source) => source.data?.sandbox?.filesystem?.allowRead).filter((value) => value != null);
    const allowRead = rawReads.find((value) => !Array.isArray(value)) ?? rawReads.flat();
    const detected =
      evidence.sandboxCapability === "available-unverified"
        ? withModelsRead(detectRuntimeRoots({ cwd: root ?? process.cwd(), windowsRoots: readWindowsRoots() }))
        : undefined;
    const runtime = compileRuntimeReads({ sandbox: { filesystem: { allowRead } } }, evidence, { detected });
    // This warning is a hint when any loaded scope enables sandboxing; settings precedence is left to the install flow.
    if (runtime.proposed.some((entry) => entry.item === MODELS_READ_ITEM) && sources.some((source) => source.data?.sandbox?.enabled === true))
      add(
        "WARN",
        "security claude models-file",
        `partial: ${MODELS_READ_ITEM} is not in sandbox.filesystem.allowRead of user settings; sandboxed canonkit models show would report "inherit" for every agent instead of your choices. Re-run canonkit install from a terminal. Doctor did not edit settings`,
      );
    for (const item of runtime.proposed.filter((entry) => entry.item !== MODELS_READ_ITEM))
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
    const uncoveredRuntime = runtime.proposed.filter((entry) => entry.item !== MODELS_READ_ITEM);
    if (runtime.covered.length && !uncoveredRuntime.length && !runtime.broad.length)
      add(
        "OK",
        "security claude runtime-reads",
        `configured: ${runtime.covered.map((item) => item.item).join(", ")} covered by sandbox.filesystem.allowRead in user settings`,
      );
    // Informational and always OK: leaving the folder closed is a valid choice. Silent unless the sandbox is on and canonkit is installed for Claude.
    const claudeInstalled =
      existsSync(path.join(claudeHome(), "canonkit-dashboard")) ||
      userSources.some((source) =>
        Object.values(isObject(source.data?.hooks) ? source.data.hooks : {})
          .flat()
          .some((group) => Array.isArray(group?.hooks) && group.hooks.some((hook) => isCanonicalClaudeHook(hook, claudeHome()))),
      );
    if (claudeInstalled && sources.some((source) => source.data?.sandbox?.enabled === true)) {
      const telemetry = compileTelemetryRead({ sandbox: { filesystem: { allowRead } } }, evidence, {
        claudeInstalled,
        symlinked: await telemetryReadSymlink(),
      });
      if (telemetry.covered)
        add(
          "OK",
          "security claude telemetry-read",
          `${TELEMETRY_READ_ITEM} is readable by sandboxed commands. The history holds session IDs, project names, agent names and the paths of files that gates flagged (see docs/telemetry.md)`,
        );
      else if (telemetry.proposed)
        add(
          "OK",
          "security claude telemetry-read",
          `${TELEMETRY_READ_ITEM} is closed to sandboxed commands (opt-in, by choice). ${TELEMETRY_EXPOSURE} The customize review of canonkit install offers it; doctor did not edit settings`,
        );
    }
  }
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
  const checkTracked = async (receipt, id, label) => {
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
  };
  const globalCatalog = await installCatalog(await readAgents());
  await checkTracked(new InstallManifest({ home: os.homedir(), ...globalCatalog, targets: ["claude"], dryRun: true }), "claude:json:settings.json", "user");
  if (!root)
    add(
      "WARN",
      "security project",
      "unavailable: not inside a project (Git repository); run canonkit install from the project you want to set up. User settings are checked separately",
    );
  else {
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
    await checkTracked(receipt, "project:json:.claude/settings.json", "project");
  }
  const readConfig = async (file) => {
    try {
      await safePath(file);
      const bytes = await optionalBytes(file);
      return bytes?.toString("utf8") ?? null;
    } catch {
      return undefined;
    }
  };
  const codex = await readConfig(path.join(codexHome(), "config.toml"));
  const codexSummary = codex === undefined ? { coverage: "unknown", detail: "configuration inaccessible; no enforcement changed" } : inspectCodex(codex);
  add("WARN", "security codex", `${codexSummary.coverage}: ${codexSummary.detail}`);
  const ocJsonc = path.join(opencodeDir(), "opencode.jsonc");
  const isJsonc = existsSync(ocJsonc),
    opencode = await readConfig(isJsonc ? ocJsonc : opencodeConfigPath());
  const ocSummary =
    opencode === undefined ? { coverage: "unknown", detail: "configuration inaccessible; no enforcement changed" } : inspectOpencode(opencode, isJsonc);
  add("WARN", "security opencode", `${ocSummary.coverage}: ${ocSummary.detail}`);
  return rows;
}

async function doctor({ verbose = false } = {}) {
  const home = os.homedir();
  const claudeDir = claudeHome();
  const results = [];
  // `scope: "project"` marks a row about the current project; no scope means user level.
  const add = (status, check, detail, more = [], scope) => results.push({ status, check, detail, more, ...(scope ? { scope } : {}) });
  const text = (p) => {
    try {
      return toLf(readRegularSync(p).toString("utf8"));
    } catch {
      return null;
    }
  };

  // agents: every core agent in ~/.claude/agents, matching what install would
  // write now (this package's agent plus the user's model choices). A choices
  // file doctor cannot read is reported by the models check below.
  const agents = core(await readAgents());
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

  // Leftovers from installs before 2.1: ~/.agents/<core>.md is read by no harness.
  // Install removes the byte-identical ones; doctor reports what is left.
  const leftovers = agents.filter((a) => text(path.join(home, ".agents", `${a.name}.md`)) !== null).map((a) => a.name);
  if (leftovers.length) {
    add(
      "WARN",
      "agents leftovers",
      `~/.agents has core-named copies: ${leftovers.join(", ")} — not read by any harness; npx canonkit install removes the byte-identical ones`,
    );
  }

  // opencode agents: checked only where OpenCode was installed for, which is
  // opt-in — any core agent in its folder says it was. Compared with what
  // install would generate now, since these are not copies of the source.
  const ocDir = opencodeAgentsDir();
  const ocText = agents.map((a) => [a, text(path.join(ocDir, `${a.name}.md`))]);
  if (ocText.some(([, t]) => t !== null)) {
    const ocMissing = ocText.filter(([, t]) => t === null).map(([a]) => a.name);
    const ocStale = ocText.filter(([a, t]) => t !== null && t !== opencodeAgent(a)).map(([a]) => a.name);
    const where = tilde(ocDir);
    if (ocMissing.length) add("FAIL", "opencode agents", `missing from ${where}: ${ocMissing.join(", ")} — run npx canonkit install --opencode`);
    else if (ocStale.length) add("WARN", "opencode agents", `differ from this package's: ${ocStale.join(", ")} — run npx canonkit install --opencode`);
    else add("OK", "opencode agents", `${agents.length} core agents in ${where}, current`);
  }

  const copilotDir = copilotAgentsDir();
  const copilotText = agents.map((a) => [a, text(path.join(copilotDir, `${a.name}.agent.md`))]);
  if (copilotText.some(([, t]) => t !== null)) {
    const copilotMissing = copilotText.filter(([, t]) => t === null).map(([a]) => a.name);
    const copilotStale = copilotText.filter(([a, t]) => t !== null && t !== copilotAgent(a)).map(([a]) => a.name);
    const where = tilde(copilotDir);
    if (copilotMissing.length) add("FAIL", "copilot agents", `missing from ${where}: ${copilotMissing.join(", ")} — run npx canonkit install --copilot`);
    else if (copilotStale.length) add("WARN", "copilot agents", `differ from this package's: ${copilotStale.join(", ")} — run npx canonkit install --copilot`);
    else add("OK", "copilot agents", `${agents.length} core agents in ${where}, current`);
  }

  // reference: the managed blocks the team's rules live in.
  const blocks = [
    [path.join(home, "AGENTS.md"), ROSTER],
    [path.join(claudeDir, "CLAUDE.md"), ROUTING],
  ];
  const noBlock = blocks.filter(([f, [start, end]]) => !(text(f)?.includes(start) && text(f)?.includes(end))).map(([f]) => tilde(f));
  if (noBlock.length) add("FAIL", "reference", `no managed block in ${noBlock.join(", ")} — run npx canonkit reference`);
  else add("OK", "reference", "managed blocks in ~/AGENTS.md and ~/.claude/CLAUDE.md");

  // hook file and syntax: on disk, this package's, and parseable — a hook that
  // does not parse fails open, which turns every gate off with no sign.
  const hookFile = path.join(claudeDir, "hooks", HOOK);
  const hookText = text(hookFile);
  if (hookText === null) {
    add("FAIL", "hook file", `${tilde(hookFile)} is not on disk — run npx canonkit install`);
    add("FAIL", "hook syntax", "nothing to check: the hook is not on disk");
  } else {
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

  // hook wiring: registered per event with its matcher. settings.local.json is
  // read as well: the runtime merges it, so a hook wired there runs.
  const hooks = {};
  const bad = [];
  for (const f of ["settings.json", "settings.local.json"]) {
    const raw = text(path.join(claudeDir, f));
    if (raw === null) continue;
    if (f === "settings.local.json" && raw === "") continue; // empty: a sandbox placeholder, nothing wired
    let parsed;
    try {
      parsed = JSON.parse(readSettingsText(raw));
    } catch {
      bad.push(f);
      continue;
    }
    for (const [event, entries] of Object.entries(isObject(parsed?.hooks) ? parsed.hooks : {})) {
      if (Array.isArray(entries)) hooks[event] = [...(hooks[event] ?? []), ...entries];
    }
  }
  const gaps = wiringGaps(hooks, HOOK);
  const claudeHooksActive = Object.values(hooks)
    .flat()
    .some((group) => Array.isArray(group?.hooks) && group.hooks.some(mentionsHook));
  if (bad.length) {
    add("FAIL", "hook wiring", `${bad.map((f) => `~/.claude/${f}`).join(", ")} is not valid JSON: the runtime cannot read its hooks`);
  } else if (!claudeHooksActive) {
    add("OK", "hook wiring", "optional canonkit hooks inactive; native approval modes remain authoritative");
  } else if (gaps.length) {
    add("FAIL", "hook wiring", `not registered with the required matcher under: ${gaps.map(([e]) => e).join(", ")} — run npx canonkit install --wire-hooks`);
  } else {
    add("OK", "hook wiring", `registered with its matcher under ${Object.keys(HOOK_EVENTS[HOOK]).join(", ")}`);
  }

  // codex hook: checked where it was installed, which only --wire-hooks starts.
  // Required, not a nicety: a Codex hook that cannot load lets every call through
  // and Codex shows nothing (slice 7), so this is the one place it is seen. Bytes,
  // not text: the files are copies, and any difference is not this package's code.
  const codexDir = codexHooksDir();
  if (existsSync(codexDir)) {
    const bytes = (p) => {
      try {
        return readRegularSync(p);
      } catch {
        return null;
      }
    };
    const cxMissing = [],
      cxStale = [];
    for (const f of HOOK_FILES.codex) {
      const b = bytes(path.join(codexDir, f));
      if (b === null) cxMissing.push(f);
      else if (!b.equals(readFileSync(path.join(HOOKS_DIR, f)))) cxStale.push(f);
    }
    const where = tilde(codexDir);
    if (cxMissing.length)
      add("FAIL", "codex hook files", `missing from ${where}: ${cxMissing.join(", ")} — Codex lets every call through; run npx canonkit install --codex`);
    else if (cxStale.length)
      add(
        "FAIL",
        "codex hook files",
        `differ from this package's in ${where}: ${cxStale.join(", ")} — run npx canonkit install --codex (a local edit is kept as .local.bak)`,
      );
    else add("OK", "codex hook files", `${HOOK_FILES.codex.length} files in ${where}, same as this package's`);

    const hooksFile = codexHooksPath();
    const fix = "run npx canonkit install --codex --wire-hooks";
    const raw = text(hooksFile);
    let parsed;
    try {
      parsed = raw === null ? null : JSON.parse(raw.replace(/^﻿/, ""));
    } catch {
      parsed = undefined;
    }
    // Found by the exact command install writes: one naming another copy runs
    // files these rows did not check.
    const own = (Array.isArray(parsed?.hooks?.PreToolUse) ? parsed.hooks.PreToolUse : []).filter(
      (g) => isObject(g) && Array.isArray(g.hooks) && g.hooks.some((h) => isObject(h) && h.type === "command" && h.command === codexCommand()),
    );
    if (raw === null) add("FAIL", "codex hook wiring", `${tilde(hooksFile)} does not exist: Codex never runs the hook — ${fix}`);
    else if (parsed === undefined) add("FAIL", "codex hook wiring", `${tilde(hooksFile)} is not valid JSON: Codex cannot read its hooks`);
    else if (!own.length) add("FAIL", "codex hook wiring", `no PreToolUse group in ${tilde(hooksFile)} runs ${codexCommand()} — ${fix}`);
    else if (!own.some((g) => g.matcher === CODEX_MATCHER))
      add("FAIL", "codex hook wiring", `its PreToolUse matcher is ${JSON.stringify(own[0].matcher ?? null)}, not ${CODEX_MATCHER} — ${fix}`);
    else add("OK", "codex hook wiring", `registered under PreToolUse with matcher ${CODEX_MATCHER} (whether it is trusted is Codex's: /hooks)`);
  }

  // opencode hook: checked where either half was installed. As with Codex, a
  // plugin that cannot load lets every call through, and its one warning shows
  // only under --print-logs (slice 9), so this is where a broken install is seen.
  const ocHooks = opencodeHooksDir();
  const ocPlugin = opencodePluginPath();
  if (existsSync(ocHooks) || existsSync(ocPlugin)) {
    const bytes = (p) => {
      try {
        return readRegularSync(p);
      } catch {
        return null;
      }
    };
    const files = [
      ...HOOK_FILES.opencode.map((f) => [`canonkit/${f}`, path.join(ocHooks, f), path.join(HOOKS_DIR, f)]),
      [OPENCODE_PLUGIN.to, ocPlugin, path.join(HOOKS_DIR, OPENCODE_PLUGIN.from)],
    ];
    const ocMissing = [],
      ocStale = [];
    for (const [name, at, ours] of files) {
      const b = bytes(at);
      if (b === null) ocMissing.push(name);
      else if (!b.equals(readFileSync(ours))) ocStale.push(name);
    }
    const where = tilde(opencodeDir());
    if (ocMissing.length)
      add(
        "FAIL",
        "opencode hook files",
        `missing from ${where}: ${ocMissing.join(", ")} — OpenCode lets every call through; run npx canonkit install --opencode`,
      );
    else if (ocStale.length)
      add(
        "FAIL",
        "opencode hook files",
        `differ from this package's in ${where}: ${ocStale.join(", ")} — run npx canonkit install --opencode (a local edit is kept as .local.bak)`,
      );
    else add("OK", "opencode hook files", `${files.length} files in ${where}, same as this package's (OpenCode 2 only)`);

    // The asks are config, not a gate, so a gap is a WARN.
    const cfg = opencodeConfigPath();
    const jsonc = path.join(opencodeDir(), "opencode.jsonc");
    const fix = "run npx canonkit install --opencode --wire-hooks";
    const raw = text(cfg);
    let parsed;
    try {
      parsed = raw === null ? null : JSON.parse(raw.replace(/^﻿/, ""));
    } catch {
      parsed = undefined;
    }
    const list = isObject(parsed) ? (parsed.permissions ?? []) : null;
    if (existsSync(jsonc))
      add(
        "WARN",
        "opencode permissions",
        `${tilde(jsonc)} exists and doctor does not read it: check that its "permissions" end with ${OPENCODE_ASKS.map(ruleText).join(" and ")}`,
      );
    else if (raw === null) add("WARN", "opencode permissions", `${tilde(cfg)} does not exist: OpenCode does not ask before git commit/git push — ${fix}`);
    else if (!Array.isArray(list))
      add("WARN", "opencode permissions", `${tilde(cfg)} is not a JSON object with a "permissions" list: cannot check the git commit/push asks`);
    else {
      const gaps = asksNotInEffect(list);
      if (gaps.length && deniesShell(parsed))
        add(
          "WARN",
          "opencode permissions",
          `${gaps.map(ruleText).join(" and ")} missing from ${tilde(cfg)} or followed by a rule that allows shell calls, and it denies shell calls, so --wire-hooks leaves them to you: ${asksByHand(gaps)}`,
        );
      else if (gaps.length)
        add(
          "WARN",
          "opencode permissions",
          `${gaps.map(ruleText).join(" and ")} missing from ${tilde(cfg)} or followed by a rule that allows shell calls (the last match wins) — ${fix}`,
        );
      else add("OK", "opencode permissions", `git commit/git push ask, in effect in ${tilde(cfg)} (as typed: pattern-limited)`);
    }
  }

  // codex reference: Codex does not read ~/AGENTS.md from a repo below home, so
  // its team rules live in its own block. Checked only where Codex was
  // installed for — any core agent in its agents folder says it was.
  if (agents.some((a) => existsSync(path.join(codexHome(), "agents", `${a.name}.toml`)))) {
    const codexMd = path.join(codexHome(), "AGENTS.md");
    const [cStart, cEnd] = CODEX;
    if (text(codexMd)?.includes(cStart) && text(codexMd)?.includes(cEnd)) add("OK", "codex reference", `managed block in ${tilde(codexMd)}`);
    else
      add(
        "WARN",
        "codex reference",
        `no managed block in ${tilde(codexMd)}: Codex does not read ~/AGENTS.md from a repo below home, so it does not see the team's rules — run npx canonkit reference --codex`,
      );
  }

  // opencode reference: the block says which of OpenCode's rules its plugin
  // enforces. Checked only where OpenCode was installed for, as above.
  if (agents.some((a) => existsSync(path.join(opencodeAgentsDir(), `${a.name}.md`)))) {
    const ocMd = path.join(opencodeDir(), "AGENTS.md");
    const [oStart, oEnd] = OPENCODE;
    if (text(ocMd)?.includes(oStart) && text(ocMd)?.includes(oEnd)) add("OK", "opencode reference", `managed block in ${tilde(ocMd)}`);
    else
      add(
        "WARN",
        "opencode reference",
        `no managed block in ${tilde(ocMd)}: OpenCode does not see which of its rules a plugin enforces — run npx canonkit reference --opencode`,
      );
  }

  // codex AGENTS.override.md: Codex reads it in place of AGENTS.md in the same
  // folder, so the synced codex block is never loaded while it exists.
  const override = path.join(codexHome(), "AGENTS.override.md");
  if (existsSync(override)) {
    add(
      "WARN",
      "codex AGENTS.override.md",
      `${tilde(override)} exists: Codex reads it instead of ${tilde(path.join(codexHome(), "AGENTS.md"))}, so the codex block is not loaded — move its rules into the override or remove the override`,
    );
  }

  // log: where every gate and dispatch is recorded; the Stop gate reads it. Checked
  // without writing: the folder, or the nearest existing parent the hook creates it in.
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

  // forwarder: the pre-rename file, and any settings in sight still running it.
  const forwarder = path.join(claudeDir, "hooks", LEGACY.hook);
  const { running, unreadable } = legacyRunners(claudeDir);
  const runBy = running.map(slash).join(", ");
  const unread = unreadable.length ? `; could not read ${unreadable.map(slash).join(", ")}` : "";
  // The file in ~/.claude/hooks is user level; a row is project scope only when every
  // settings file it names (running it or unreadable) sits in the project, not in ~/.claude.
  const projectOnly = [...running, ...unreadable].every((f) => pathKey(path.dirname(f)) !== pathKey(claudeDir));
  if (existsSync(forwarder)) {
    add(
      "WARN",
      "forwarder",
      `${tilde(forwarder)} is still on disk${runBy ? `, run by ${runBy}` : ""}${unread}. npx canonkit install --wire-hooks rewires ~/.claude/settings.json; check other projects, then remove the forwarder manually`,
    );
  } else if (running.length) {
    add(
      "FAIL",
      "forwarder",
      `${runBy} still run ${LEGACY.hook}, which is not on disk: every gate there is off. Point it at ${HOOK}${unread}`,
      [],
      projectOnly ? "project" : undefined,
    );
  } else if (unreadable.length) {
    add("WARN", "forwarder", `no ${LEGACY.hook} left${unread}`, [], projectOnly ? "project" : undefined);
  } else {
    add("OK", "forwarder", `no ${LEGACY.hook} left, and no settings in sight run it`);
  }

  // config: what the gates resolve to from here, by this package's hook module.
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

  // models: stored choices against the stored discovery; never starts a harness.
  for (const row of await modelDiagnosis(await readAgents(), { home, cwd: process.cwd() })) add(row.status, row.check, row.detail, [], row.scope);

  const claudeInstalled = agents.some((agent) => existsSync(path.join(claudeDir, "agents", `${agent.name}.md`)));
  const otherInstalled = agents.some(
    (agent) => existsSync(path.join(codexHome(), "agents", `${agent.name}.toml`)) || existsSync(path.join(opencodeAgentsDir(), `${agent.name}.md`)),
  );
  const claudeChecks = new Set(["agents", "reference", "hook file", "hook syntax", "hook wiring", "log", "forwarder", "config"]);
  const optionalChecks = new Set(["hook file", "hook syntax", "log"]);
  const report = results.filter(
    (row) => (claudeInstalled || !otherInstalled || !claudeChecks.has(row.check)) && (claudeHooksActive || !optionalChecks.has(row.check)),
  );
  report.push(...(await securityDiagnosis()));
  report.push(...(await sandboxPlaceholderDiagnosis()));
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

export { doctor };
