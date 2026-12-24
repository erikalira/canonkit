import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm, symlink, realpath } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {
  TELEMETRY_READ_ITEM,
  TELEMETRY_EXPOSURE,
  compileTelemetryRead,
  telemetryReadSymlink,
  trustedOwnedAllowRead,
  withModelsRead,
  MODELS_READ_ITEM,
  SECURITY_SETTINGS,
  readSettingsText,
  normalizeReadPath,
  readEntryCovers,
  isBroadReadEntry,
  detectRuntimeRoots,
  compileRuntimeReads,
  applyRuntimeReads,
  classifyEnvironment,
  collectEnvironment,
  compileSecurity,
  compileNetworkSecurity,
  compileInstructionFiles,
  instructionFilesReason,
  parseSecuritySettings,
  parseProjectLocalSandboxSettings,
  undoSecurity,
  undoNetworkSecurity,
  projectSecurityOwnership,
  networkSecurityOwnership,
  assessClaude,
  inspectCodex,
  inspectOpencode,
  repositoryRoot,
  projectStateDir,
  safePath,
  readSecurityBytes,
  MAX_SECURITY_BYTES,
} from "../bin/security.js";

async function fixture(t) {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "canonkit-security-")));
  t.after(async () => {
    assert.equal(path.dirname(root), await realpath(os.tmpdir()));
    await rm(root, { recursive: true, force: true });
  });
  return root;
}
const env = (platform = "win32", claudeVersion = "2.1.314") => ({
  ...classifyEnvironment({ platform, release: "test", env: {}, bwrap: true, socat: true }),
  claudeVersion,
});

test("environment dimensions distinguish native Windows, WSL generations and nested container hints", () => {
  assert.equal(env().sandboxCapability, "unavailable");
  assert.equal(env("darwin").sandboxCapability, "available-unverified");
  assert.equal(classifyEnvironment({ platform: "linux", release: "4.4.0-Microsoft", env: {}, bwrap: true, socat: true }).wsl, "1");
  const nested = classifyEnvironment({ platform: "linux", release: "6.1.0-microsoft-standard-WSL2", env: { DEVCONTAINER: "true" }, bwrap: true, socat: true });
  assert.equal(nested.wsl, "2");
  assert.equal(nested.container, "indicated");
  assert.equal(nested.runtimeCoverage, "unknown");
  assert.equal(
    classifyEnvironment({ platform: "linux", release: "unknown", env: { WSL_DISTRO_NAME: "spoof" }, bwrap: true, socat: true }).sandboxCapability,
    "unavailable",
  );
  assert.equal(classifyEnvironment({ platform: "linux", release: "normal", env: {}, bwrap: true, socat: false }).sandboxCapability, "unavailable");
});

test("collection never probes in dry run and rejects project executables, including directory escapes", async (t) => {
  const root = await fixture(t),
    project = path.join(root, "project"),
    tools = path.join(root, "tools");
  await mkdir(project);
  await mkdir(tools);
  const external = path.join(tools, "claude"),
    inside = path.join(project, "claude");
  await writeFile(external, "fixture");
  await writeFile(inside, "fixture");
  let calls = 0;
  const options = {
    cwd: project,
    env: { NODE_OPTIONS: "untrusted fixture" },
    platform: "win32",
    resolve: () => external,
    version: (_file, probe) => {
      calls++;
      assert.equal(probe.env.NODE_OPTIONS, undefined);
      return "2.1.314";
    },
  };
  assert.equal((await collectEnvironment({ ...options, dryRun: true })).claudeVersion, null);
  assert.equal(calls, 0);
  assert.equal((await collectEnvironment(options)).claudeVersion, "2.1.314");
  assert.equal(calls, 1);
  assert.equal((await collectEnvironment({ ...options, resolve: () => inside })).claudeVersion, null);
  assert.equal(calls, 1);
});

test(
  "windowsRoots reach every resolve and the version probe; a Windows-only claude is reported, never probed",
  { skip: process.platform === "win32" && "POSIX stub" },
  async (t) => {
    const root = await fixture(t),
      project = path.join(root, "project"),
      win = path.join(root, "mnt", "c"),
      npm = path.join(win, "npm");
    await mkdir(project);
    await mkdir(npm, { recursive: true });
    const stub = path.join(npm, "claude");
    await writeFile(stub, "#!/bin/sh\n", { mode: 0o755 });
    const env = { PATH: npm };
    const seen = [];
    let probes = 0;
    const base = {
      cwd: project,
      env,
      platform: "linux",
      read: async () => "",
      exists: () => false,
      version: () => {
        probes++;
        return "9.9.9";
      },
    };
    const fake = (name, options) => {
      seen.push([name, options.windowsRoots]);
      return null;
    };
    const result = await collectEnvironment({ ...base, windowsRoots: [win], resolve: fake });
    assert.deepEqual(seen, [
      ["bwrap", [win]],
      ["socat", [win]],
      ["claude", [win]],
    ]);
    assert.equal(result.versionEvidence, "windows-binary-ignored");
    assert.equal(result.ignoredWindowsBinary, stub);
    assert.equal(result.claudeVersion, null);
    assert.equal(probes, 0);
    // The real resolver with the same roots finds nothing to run.
    assert.equal((await collectEnvironment({ ...base, windowsRoots: [win] })).versionEvidence, "windows-binary-ignored");
    // Dry run keeps its own value.
    assert.equal((await collectEnvironment({ ...base, windowsRoots: [win], dryRun: true })).versionEvidence, "not-probed-dry-run");
    // No roots (non-WSL, Windows, macOS): exactly what it was.
    const plain = await collectEnvironment({ ...base, resolve: () => null });
    assert.equal(plain.versionEvidence, "binary-unavailable");
    assert.equal("ignoredWindowsBinary" in plain, false);
    // A resolved binary is probed with the roots, so the child PATH is filtered.
    const opts = [];
    await writeFile(path.join(root, "claude"), "fixture");
    const ok = await collectEnvironment({
      ...base,
      windowsRoots: [win],
      resolve: (n) => (n === "claude" ? path.join(root, "claude") : null),
      version: (_f, o) => {
        opts.push(o.windowsRoots);
        return "2.1.314";
      },
    });
    assert.deepEqual(opts, [[win]]);
    assert.equal(ok.versionEvidence, "trusted-binary-version");
    // A project-local claude is named as the cause, even with a Windows copy on PATH.
    const local = path.join(project, "claude");
    await writeFile(local, "fixture");
    const before = probes;
    const inProject = await collectEnvironment({ ...base, windowsRoots: [win], resolve: (n) => (n === "claude" ? local : null) });
    assert.equal(inProject.versionEvidence, "project-local-binary-ignored");
    assert.equal("ignoredWindowsBinary" in inProject, false);
    assert.equal(inProject.claudeVersion, null);
    assert.equal(probes, before);
  },
);

test("collectEnvironment accepts an injectable Windows-only detector", async (t) => {
  const root = await fixture(t),
    project = path.join(root, "project");
  await mkdir(project);
  const ignored = path.join(root, "windows", "claude");
  const seen = [];
  const result = await collectEnvironment({
    cwd: project,
    env: {},
    platform: "linux",
    release: "test",
    read: async () => "",
    exists: () => false,
    resolve: () => null,
    windowsOnly: (name, options) => {
      seen.push([name, options.cwd, options.windowsRoots]);
      return [ignored];
    },
    windowsRoots: [path.dirname(ignored)],
  });
  assert.deepEqual(seen, [["claude", project, [path.dirname(ignored)]]]);
  assert.equal(result.versionEvidence, "windows-binary-ignored");
  assert.equal(result.ignoredWindowsBinary, ignored);
});

test("native project controls preserve modes, personal grants, hooks and unsupported version boundaries", () => {
  const personal = {
    autoMode: { custom: "keep" },
    permissions: { defaultMode: "auto", allow: ["fixture"], deny: ["fixture-deny"] },
    hooks: { fixture: [] },
    autoMemoryEnabled: false,
  };
  const old = compileSecurity(personal, env("win32", "2.1.256"));
  assert.deepEqual(old.data, personal);
  const middle = compileSecurity(personal, env("win32", "2.1.302"));
  assert.equal(middle.data.permissions.blockReadsOutsideWorkingDirectories, true);
  assert.equal(middle.data.permissions.blockWritesOutsideWorkingDirectories, undefined);
  const newest = compileSecurity(personal, env());
  assert.equal(newest.data.permissions.blockWritesOutsideWorkingDirectories, true);
  assert.deepEqual(newest.data.permissions.allow, personal.permissions.allow);
  assert.equal(newest.data.permissions.defaultMode, "auto");
  assert.deepEqual(newest.data.hooks, personal.hooks);
  assert.deepEqual(newest.data.autoMode, personal.autoMode);
  assert.equal(newest.data.sandbox, undefined);
  assert.ok(newest.gaps.includes("native-windows-shell-unsandboxed"));
  assert.deepEqual(compileSecurity(newest.data, env()).changes, []);
});

test("each emitted control is gated at its exact documented or conservative version floor", () => {
  for (const [version, reads, writes] of [
    ["2.1.256", false, false],
    ["2.1.257", true, false],
    ["2.1.313", true, false],
    ["2.1.314", true, true],
  ]) {
    const plan = compileSecurity({}, env("win32", version));
    assert.equal(plan.data.permissions?.blockReadsOutsideWorkingDirectories === true, reads);
    assert.equal(plan.data.permissions?.blockWritesOutsideWorkingDirectories === true, writes);
  }
  for (const [version, sandboxed] of [
    ["2.1.301", false],
    ["2.1.302", true],
  ])
    assert.equal(compileSecurity({}, env("linux", version)).data.sandbox?.enabled === true, sandboxed);
  for (const [version, strict] of [
    ["2.1.218", false],
    ["2.1.219", true],
  ])
    assert.equal(compileNetworkSecurity({}, env("linux", version)).data.sandbox?.network?.strictAllowlist === true, strict);
});

test("sandbox configuration uses regular native permissions, no compensating grants, and preserves explicit autoapproval", () => {
  const planned = compileSecurity({}, env("linux"));
  assert.equal(planned.data.sandbox.enabled, true);
  assert.equal(planned.data.sandbox.failIfUnavailable, true);
  assert.equal(planned.data.sandbox.allowUnsandboxedCommands, false);
  assert.equal(planned.data.sandbox.autoAllowBashIfSandboxed, true);
  assert.equal(planned.data.sandbox.filesystem, undefined);
  assert.equal(planned.data.sandbox.network, undefined);
  assert.equal(planned.coverage, "partial");
  const preserved = compileSecurity({ sandbox: { autoAllowBashIfSandboxed: true, excludedCommands: ["fixture"] } }, env("darwin"));
  assert.equal(preserved.data.sandbox.autoAllowBashIfSandboxed, true);
  assert.deepEqual(preserved.data.sandbox.excludedCommands, ["fixture"]);
  assert.ok(preserved.gaps.includes("existing-sandbox-autoapproval-preserved"));
  const explicitTrue = compileSecurity({ sandbox: { autoAllowBashIfSandboxed: true } }, env("linux"));
  assert.equal(explicitTrue.data.sandbox.autoAllowBashIfSandboxed, true);
  assert.deepEqual(
    explicitTrue.changes.filter((key) => key === "sandbox.autoAllowBashIfSandboxed"),
    [],
  );
  const explicitFalse = compileSecurity({ sandbox: { autoAllowBashIfSandboxed: false } }, env("linux"));
  assert.equal(explicitFalse.data.sandbox.autoAllowBashIfSandboxed, false);
  assert.ok(explicitFalse.gaps.includes("sandbox-autoapproval-disabled-under-strict-profile"));
  const localEscape = compileSecurity({}, env("linux"), { projectLocalSettings: { sandbox: { allowUnsandboxedCommands: true } } });
  assert.equal(localEscape.data.sandbox.autoAllowBashIfSandboxed, undefined);
  assert.equal(localEscape.autoApprovalDefaultEligible, false);
  assert.ok(localEscape.gaps.includes("sandbox-autoapproval-default-suppressed-by-project-local-override"));
  const localApproval = compileSecurity({ sandbox: { autoAllowBashIfSandboxed: false } }, env("linux"), {
    projectLocalSettings: { sandbox: { autoAllowBashIfSandboxed: true } },
  });
  assert.equal(localApproval.data.sandbox.autoAllowBashIfSandboxed, false);
  assert.ok(!localApproval.gaps.includes("sandbox-autoapproval-disabled-under-strict-profile"));
  for (const choice of [true, false]) {
    const inherited = compileSecurity({}, env("linux"), { userSettings: { sandbox: { autoAllowBashIfSandboxed: choice } } });
    assert.equal(inherited.data.sandbox.autoAllowBashIfSandboxed, undefined);
    assert.equal(inherited.gaps.includes("existing-sandbox-autoapproval-preserved"), choice);
    assert.equal(inherited.gaps.includes("sandbox-autoapproval-disabled-under-strict-profile"), !choice);
  }
  for (const unsupported of [env("linux", "2.1.301"), env("linux", null), env("win32")]) {
    const result = compileSecurity({}, unsupported);
    assert.equal(result.data.sandbox?.autoAllowBashIfSandboxed, undefined);
  }
});

test("project-local sandbox placeholder is unknown and cannot authorize the default", async (t) => {
  const root = await fixture(t),
    file = path.join(root, "settings.local.json");
  const bytes = Buffer.from(JSON.stringify({ sandbox: { allowUnsandboxedCommands: true } }));
  await writeFile(file, bytes);
  const before = await readFile(file);
  const local = parseProjectLocalSandboxSettings(before, { placeholder: true });
  assert.deepEqual(local, { settings: {}, known: false });
  const plan = compileSecurity({}, env("linux"), { projectLocalSettings: local.settings, projectLocalSettingsKnown: local.known });
  assert.equal(plan.data.sandbox.autoAllowBashIfSandboxed, undefined);
  assert.equal(plan.autoApprovalDefaultEligible, false);
  assert.deepEqual(await readFile(file), before);
});

test("automatic approval warns only when one strict sandbox requirement is missing", () => {
  const strict = { sandbox: { enabled: true, failIfUnavailable: true, allowUnsandboxedCommands: false, autoAllowBashIfSandboxed: true } };
  const warnings = (data) =>
    assessClaude([{ label: "project", data }], env("linux")).filter(
      (row) => row.control === "approval-mode" && row.detail.includes("sandbox automatic approval"),
    );
  assert.deepEqual(warnings(strict), []);
  for (const [key, value] of [
    ["enabled", false],
    ["failIfUnavailable", false],
    ["allowUnsandboxedCommands", true],
  ]) {
    assert.equal(warnings({ sandbox: { ...strict.sandbox, [key]: value } }).length, 1, key);
  }
});

test("global network compiler adds only strictAllowlist without adding domains or changing approval modes", () => {
  const before = {
    permissions: { defaultMode: "plan", allow: ["fixture"] },
    sandbox: { network: { allowedDomains: ["fixture.invalid"], deniedDomains: ["denied.invalid"] } },
    hooks: {},
  };
  const after = compileNetworkSecurity(before, env());
  assert.equal(after.data.sandbox.network.strictAllowlist, true);
  const stripped = structuredClone(after.data);
  delete stripped.sandbox.network.strictAllowlist;
  assert.deepEqual(stripped, before);
  assert.deepEqual(compileNetworkSecurity(after.data, env()).changes, []);
  assert.deepEqual(compileNetworkSecurity(before, env("win32", "2.1.218")).data, before);
  assert.ok(compileNetworkSecurity(before, env("linux", "2.1.284")).gaps.includes("strict-network-repository-lock-requires-2.1.285"));
  assert.deepEqual(compileNetworkSecurity(before, env("linux", "2.1.285")).gaps, []);
});

test("project instructions row: plugin ID follows the detected version and only absent or default values change", () => {
  const NEW = "cc-plugin-agents-md@builtin",
    OLD = "agents-md@builtin";
  const entry = (id, value) => ({ pluginConfigs: { [id]: { options: { instructionFiles: value } } } });
  const key = (id) => `pluginConfigs.${id}.options.instructionFiles`;
  const version = (v) => ({ ...env("linux", v) });
  // Version bands: below the floor and undetected add nothing.
  for (const v of ["2.1.276", null, "unknown"]) {
    const out = compileInstructionFiles({ custom: 1 }, version(v));
    assert.deepEqual(out, { data: { custom: 1 }, changes: [], conditional: false }, String(v));
  }
  for (const [v, id] of [
    ["2.1.277", OLD],
    ["2.1.284", OLD],
    ["2.1.285", NEW],
    ["2.1.314", NEW],
  ]) {
    const out = compileInstructionFiles({ custom: 1 }, version(v));
    assert.deepEqual(out.changes, [key(id)], v);
    assert.deepEqual(out.data, { custom: 1, ...entry(id, "claude-md-and-agents-md") }, v);
    assert.equal(instructionFilesReason(out.changes[0]).length > 0, true);
  }
  // The default value is changed, other options and plugins are kept.
  const withDefault = { pluginConfigs: { [NEW]: { options: { instructionFiles: "claude-md-or-agents-md", other: 1 } }, "x@y": { a: 1 } } };
  const changed = compileInstructionFiles(withDefault, version("2.1.314"));
  assert.deepEqual(changed.data.pluginConfigs[NEW].options, { instructionFiles: "claude-md-and-agents-md", other: 1 });
  assert.deepEqual(changed.data.pluginConfigs["x@y"], { a: 1 });
  assert.equal(withDefault.pluginConfigs[NEW].options.instructionFiles, "claude-md-or-agents-md", "input is not mutated");
  // Already set: nothing to do (idempotent).
  assert.deepEqual(compileInstructionFiles(entry(NEW, "claude-md-and-agents-md"), version("2.1.314")).changes, []);
  // Explicit choices and unknown values under either ID are preserved.
  for (const id of [NEW, OLD])
    for (const value of ["claude-md", "managed-only", "claude-md-and-agents-md", "something-new", 7]) {
      const data = entry(id, value);
      for (const v of ["2.1.280", "2.1.314"]) {
        const out = compileInstructionFiles(data, version(v));
        assert.deepEqual(out.changes, [], `${id} ${value} ${v}`);
        assert.deepEqual(out.data, data);
      }
    }
  // Default under the legacy ID on a newer version is written under the new ID.
  const migrated = compileInstructionFiles(entry(OLD, "claude-md-or-agents-md"), version("2.1.314"));
  assert.deepEqual(migrated.changes, [key(NEW)]);
  // Odd shapes refuse without echoing values.
  for (const data of [{ pluginConfigs: [] }, { pluginConfigs: { [NEW]: "SECRET" } }, { pluginConfigs: { [NEW]: { options: "SECRET" } } }])
    assert.throws(
      () => compileInstructionFiles(data, version("2.1.314")),
      (error) => /Invalid pluginConfigs/.test(error.message) && !/SECRET/.test(error.message),
    );
  assert.equal(instructionFilesReason("sandbox.enabled"), "");
  // A dry run does not probe the version: the row is previewed for the current ID and flagged conditional.
  const dry = compileInstructionFiles({}, { ...version(null), versionEvidence: "not-probed-dry-run" });
  assert.deepEqual(dry.changes, [key(NEW)]);
  assert.equal(dry.conditional, true);
  assert.equal(compileInstructionFiles({}, { ...version(null), versionEvidence: "probe-failed" }).changes.length, 0);
});

test("project instructions receipt: undo restores only what canonkit wrote and rejects anything but the exact constants", () => {
  const NEW = "cc-plugin-agents-md@builtin";
  const key = `pluginConfigs.${NEW}.options.instructionFiles`;
  const bytes = (data) => Buffer.from(JSON.stringify(data));
  const entry = (value, extra = {}) => ({ pluginConfigs: { [NEW]: { options: { instructionFiles: value, ...extra } } } });
  const install = (before) => compileInstructionFiles(before, env("linux", "2.1.314")).data;
  const receipt = (before, after = install(before ?? {})) => networkSecurityOwnership.capture(before === null ? null : bytes(before), bytes(after), {});
  const undo = (before, current, securityChanges = receipt(before)) => {
    const out = undoNetworkSecurity(before === null ? null : bytes(before), null, bytes(current), { securityChanges });
    return out === null ? null : JSON.parse(out.toString("utf8"));
  };
  // Nothing before: the record has no previous value, and the containers canonkit created go.
  assert.deepEqual(receipt({ custom: 1 }), { [key]: { afterValue: "claude-md-and-agents-md", parentPresent: false } });
  assert.deepEqual(undo({ custom: 1 }, install({ custom: 1 })), { custom: 1 });
  assert.equal(undo(null, install({})), null, "a settings file canonkit created goes with it");
  // Other plugins stay, and a previous default is restored.
  const others = { pluginConfigs: { "x@y": { a: 1 } } };
  assert.deepEqual(undo(others, install(others)), others);
  const before = entry("claude-md-or-agents-md", { other: 1 });
  assert.deepEqual(undo(before, install(before)), before);
  // A value the user changed is kept.
  assert.deepEqual(undo({ custom: 1 }, entry("claude-md")), entry("claude-md"));
  // Forged records: another key, another value, another previous value, extra or missing fields.
  const good = receipt({})[key];
  for (const forged of [
    { "pluginConfigs.evil@x.options.instructionFiles": good },
    { "env.PATH": good },
    { [key]: { ...good, afterValue: "managed-only" } },
    { [key]: { ...good, beforeValue: "claude-md" } },
    { [key]: { ...good, beforeValue: { nested: true } } },
    { [key]: { ...good, parentPresent: "no" } },
    { [key]: { ...good, beforePresent: true } },
    { [key]: { afterValue: "claude-md-and-agents-md" } },
  ])
    assert.throws(() => undo({}, install({}), forged), /Invalid security ownership metadata/, JSON.stringify(forged));
});

test("the Project instructions JSON documented in install.md is what the installer writes", async () => {
  const doc = await readFile(new URL("../docs/install.md", import.meta.url), "utf8");
  const section = doc.slice(doc.indexOf("### Project instructions: load AGENTS.md next to CLAUDE.md"));
  // A Windows checkout may hold CRLF.
  const block = /```json\r?\n([\s\S]*?)\r?\n```/.exec(section)?.[1];
  assert.ok(block, "install.md has the JSON block");
  assert.deepEqual(JSON.parse(block), compileInstructionFiles({}, env("linux", "2.1.314")).data);
});

test("invalid owned shapes refuse without echoing private values", () => {
  for (const data of [
    { permissions: [] },
    { sandbox: { network: [] } },
    { permissions: { deny: "SENSITIVE" } },
    { sandbox: { network: { strictAllowlist: "SENSITIVE" } } },
  ]) {
    assert.throws(
      () => parseSecuritySettings(JSON.stringify(data)),
      (error) => !error.message.includes("SENSITIVE"),
    );
  }
});

test("security readers bound oversized configuration without echoing content", async (t) => {
  const root = await fixture(t),
    file = path.join(root, "settings.json");
  await writeFile(file, "SENSITIVE".padEnd(MAX_SECURITY_BYTES + 1, "x"));
  await assert.rejects(readSecurityBytes(file), (error) => /safety limit/.test(error.message) && !error.message.includes("SENSITIVE"));
  assert.throws(() => parseSecuritySettings("x".repeat(MAX_SECURITY_BYTES + 1)), /safety limit/);
});

test("security undo removes only attributable changes and preserves later edits", () => {
  const before = { permissions: { defaultMode: "auto" }, custom: "keep" };
  const installed = compileSecurity(before, env()).data;
  const current = structuredClone(installed);
  current.permissions.blockReadsOutsideWorkingDirectories = false;
  current.permissions.allow = ["later"];
  const owned = { securityChanges: projectSecurityOwnership.capture(Buffer.from(JSON.stringify(before)), Buffer.from(JSON.stringify(installed)), {}) };
  const after = JSON.parse(
    undoSecurity(Buffer.from(JSON.stringify(before)), Buffer.from(JSON.stringify(installed)), Buffer.from(JSON.stringify(current)), owned),
  );
  assert.equal(after.permissions.blockReadsOutsideWorkingDirectories, false);
  assert.equal(after.permissions.blockWritesOutsideWorkingDirectories, undefined);
  assert.deepEqual(after.permissions.allow, ["later"]);
  assert.equal(after.permissions.defaultMode, "auto");
  const network = compileNetworkSecurity({}, env()).data;
  assert.equal(
    undoNetworkSecurity(null, Buffer.from(JSON.stringify(network)), Buffer.from(JSON.stringify(network)), {
      securityChanges: networkSecurityOwnership.capture(null, Buffer.from(JSON.stringify(network)), {}),
    }),
    null,
  );
  assert.deepEqual(JSON.parse(undoNetworkSecurity(null, Buffer.from(JSON.stringify(network)), Buffer.from(JSON.stringify(network)))), network);
});

test("security ownership refuses unknown keys and nonboolean receipt values", () => {
  for (const metadata of [
    { "permissions.allow": { beforePresent: false, afterValue: true } },
    { "sandbox.network.strictAllowlist": { beforePresent: false, afterValue: "SENSITIVE" } },
    { "sandbox.network.strictAllowlist": { beforePresent: true, beforeValue: {}, afterValue: true } },
    { "sandbox.network.strictAllowlist": { beforePresent: false, beforeValue: true, afterValue: true } },
  ])
    assert.throws(
      () => networkSecurityOwnership.validate(metadata),
      (error) => /Invalid security ownership/.test(error.message) && !error.message.includes("SENSITIVE"),
    );
});

test("repository root validation is canonical, worktree-aware and rejects linked destinations", async (t) => {
  const root = await fixture(t),
    project = path.join(root, "project");
  await mkdir(path.join(project, ".git"), { recursive: true });
  await writeFile(path.join(project, ".git", "HEAD"), "ref: refs/heads/main\n");
  await mkdir(path.join(project, "nested"));
  assert.equal(await repositoryRoot(path.join(project, "nested")), project);
  assert.equal(await repositoryRoot(root), null);
  const linked = path.join(project, ".claude");
  await symlink(root, linked, process.platform === "win32" ? "junction" : "dir");
  await assert.rejects(safePath(path.join(linked, "settings.json")), /symbolic link or junction/);
  assert.equal(projectStateDir(root, "C:\\ROOT", "win32"), projectStateDir(root, "c:\\root", "win32"));
});

test("diagnosis separates configuration, native Windows limits and unknown harness inputs without values", () => {
  const reports = assessClaude(
    [
      {
        label: "project",
        data: {
          permissions: { blockReadsOutsideWorkingDirectories: true, allow: ["SENSITIVE"] },
          sandbox: { enabled: true, failIfUnavailable: true, filesystem: { disabled: true } },
        },
      },
    ],
    env(),
  );
  assert.ok(reports.some((x) => x.control === "shell" && x.status === "FAIL"));
  assert.ok(reports.some((x) => x.coverage === "unknown"));
  assert.ok(!JSON.stringify(reports).includes("SENSITIVE"));
  assert.equal(inspectCodex('default_permissions = ":workspace"\n[windows]\nsandbox = "elevated"').coverage, "partial");
  assert.match(inspectCodex("[features]\nprefer_mxc = false").detail, /prefer_mxc false/);
  assert.match(inspectCodex("[features]\nprefer_mxc = true").detail, /prefer_mxc true/);
  assert.match(
    inspectCodex('default_permissions = ":danger-full-access"\napproval_policy = "never"').detail,
    /permission-profile :danger-full-access.*approval-policy never/,
  );
  assert.doesNotMatch(inspectCodex('default_permissions = "SENSITIVE"').detail, /SENSITIVE/);
  assert.equal(inspectCodex('permissions = ["complex"]').coverage, "unknown");
  assert.equal(inspectOpencode('{"permissions":[]}').coverage, "partial");
  assert.equal(inspectOpencode('{"permissions":[]}', true).coverage, "unknown");
});

test("diagnosis merges observed strict requirements across scopes and respects explicit overrides", () => {
  const sources = [
    { label: "user", data: { sandbox: { enabled: true } } },
    { label: "project", data: { sandbox: { failIfUnavailable: true } } },
  ];
  const reports = assessClaude(sources, env());
  assert.ok(reports.some((row) => row.control === "shell" && row.status === "FAIL"));
  const overridden = assessClaude([...sources, { label: "project-local", data: { sandbox: { enabled: false } } }], env());
  assert.ok(overridden.some((row) => row.control === "scope-conflict" && row.status === "WARN"));
  assert.ok(overridden.some((row) => row.control === "shell" && row.status === "WARN"));
  const blocked = assessClaude(
    [
      { label: "user", data: { permissions: { blockReadsOutsideWorkingDirectories: true, blockWritesOutsideWorkingDirectories: true } } },
      { label: "project", data: { permissions: { blockReadsOutsideWorkingDirectories: false, blockWritesOutsideWorkingDirectories: false } } },
    ],
    env(),
  );
  assert.ok(blocked.some((row) => row.control === "file-reads" && row.status === "OK"));
  assert.ok(blocked.some((row) => row.control === "file-writes" && row.status === "OK"));
});

test("Bash allow rules are called redundant only under the strict sandbox with auto-approval", () => {
  const strict = { enabled: true, failIfUnavailable: true, allowUnsandboxedCommands: false, autoAllowBashIfSandboxed: true };
  const allow = ["Bash", "Bash(npm test)", "Bash(git log:*)", "Read(~/x)", "WebFetch(domain:example.com)", "BashOutput"];
  const sources = (sandbox, extra = []) => [
    { label: "user", data: { permissions: { allow } } },
    { label: "project", data: { sandbox, permissions: { allow: ["Bash(make)"] } } },
    ...extra,
  ];
  const redundant = (list, environment = env("linux")) => assessClaude(list, environment).filter((row) => row.control === "redundant-approvals");
  const input = sources(strict),
    before = structuredClone(input);
  const rows = redundant(input);
  assert.deepEqual(input, before, "report only");
  assert.deepEqual(
    rows.map((row) => [row.status, row.detail.split(";")[0]]),
    [
      ["WARN", "user: 3 Bash allow rules"],
      ["WARN", "project: 1 Bash allow rule"],
    ],
  );
  assert.match(rows[0].detail, /add no approval to most sandboxed commands in Manual or acceptEdits mode/);
  assert.match(rows[0].detail, /auto mode, plan mode and commands auto-allow still asks about can still use them/);
  assert.match(rows[0].detail, /No sandbox\.excludedCommands entry/);
  assert.doesNotMatch(rows.map((row) => row.detail).join(), /npm test|git log|make/, "no values displayed");
  const excluded = redundant(sources(strict, [{ label: "project-local", data: { sandbox: { excludedCommands: ["docker *"] } } }]));
  assert.match(excluded[0].detail, /Keep the rules for commands in sandbox\.excludedCommands/);

  for (const key of Object.keys(strict)) {
    assert.deepEqual(redundant(sources({ ...strict, [key]: !strict[key] })), [], `${key} flipped`);
    const missing = { ...strict };
    delete missing[key];
    assert.deepEqual(redundant(sources(missing)), [], `${key} unset`);
  }
  assert.deepEqual(redundant(sources(strict), env("win32")), [], "no OS sandbox");
  assert.deepEqual(redundant(sources(strict, [{ label: "project-local", error: true }])), [], "an unreadable scope");
});

test("an empty settings file reads as an empty object, and malformed JSON still throws", () => {
  for (const empty of [Buffer.alloc(0), Buffer.from("  \n\t"), Buffer.from("\uFEFF"), Buffer.from("\uFEFF \r\n"), ""])
    assert.deepEqual(parseSecuritySettings(empty), {});
  assert.equal(readSettingsText(Buffer.from("\uFEFF")), "{}");
  assert.equal(readSettingsText('\uFEFF{"a":1}'), '{"a":1}');
  assert.throws(() => parseSecuritySettings("{"), /Invalid JSON/);
  assert.throws(() => parseSecuritySettings("\uFEFF{"), /Invalid JSON/);
  assert.throws(() => parseSecuritySettings("[]"), /Invalid object/);
});

test("compileSecurity lists weaker values with their source and still writes the strict profile", () => {
  const weak = {
    permissions: { blockReadsOutsideWorkingDirectories: false, blockWritesOutsideWorkingDirectories: false },
    sandbox: { enabled: false, failIfUnavailable: false, allowUnsandboxedCommands: true, autoAllowBashIfSandboxed: false },
  };
  const plan = compileSecurity(weak, env("linux"));
  assert.deepEqual(plan.weaker.map((row) => `${row.source}:${row.path}`).sort(), [
    "project:permissions.blockReadsOutsideWorkingDirectories",
    "project:permissions.blockWritesOutsideWorkingDirectories",
    "project:sandbox.allowUnsandboxedCommands",
    "project:sandbox.autoAllowBashIfSandboxed",
    "project:sandbox.enabled",
    "project:sandbox.failIfUnavailable",
  ]);
  const row = (key) => plan.weaker.find((item) => item.path === key);
  assert.deepEqual([row("sandbox.enabled").current, row("sandbox.enabled").recommended], [false, true]);
  assert.deepEqual([row("sandbox.allowUnsandboxedCommands").current, row("sandbox.allowUnsandboxedCommands").recommended], [true, false]);
  // The output data is what 3.1.0 produced: strict values, explicit auto-approval preserved.
  assert.equal(plan.data.sandbox.enabled, true);
  assert.equal(plan.data.sandbox.allowUnsandboxedCommands, false);
  assert.equal(plan.data.permissions.blockReadsOutsideWorkingDirectories, true);
  assert.equal(plan.data.sandbox.autoAllowBashIfSandboxed, false);
  assert.ok(plan.changes.includes("sandbox.enabled") && !plan.changes.includes("sandbox.autoAllowBashIfSandboxed"));

  const local = compileSecurity({}, env("linux"), {
    projectLocalSettings: { sandbox: { enabled: false, allowUnsandboxedCommands: true, autoAllowBashIfSandboxed: false } },
  });
  assert.deepEqual(local.weaker.map((item) => `${item.source}:${item.path}`).sort(), ["local:sandbox.allowUnsandboxedCommands", "local:sandbox.enabled"]);
  const localApproval = compileSecurity({}, env("linux"), { projectLocalSettings: { sandbox: { autoAllowBashIfSandboxed: false } } });
  assert.deepEqual(
    localApproval.weaker.map((item) => `${item.source}:${item.path}`),
    ["local:sandbox.autoAllowBashIfSandboxed"],
  );
  const user = compileSecurity({}, env("linux"), { userSettings: { sandbox: { autoAllowBashIfSandboxed: false } } });
  assert.deepEqual(
    user.weaker.map((item) => `${item.source}:${item.path}`),
    ["user:sandbox.autoAllowBashIfSandboxed"],
  );
  assert.equal(user.data.sandbox.autoAllowBashIfSandboxed, undefined);

  // Nothing weaker, nothing listed; unsupported environments do not list sandbox keys.
  assert.deepEqual(compileSecurity(compileSecurity({}, env("linux")).data, env("linux")).weaker, []);
  assert.deepEqual(compileSecurity({ sandbox: { enabled: false } }, env("win32")).weaker, []);
  assert.deepEqual(compileSecurity(weak, env("win32", "2.1.256")).weaker, []);
  assert.deepEqual(
    compileSecurity(weak, env("win32"))
      .weaker.map((item) => item.path)
      .sort(),
    ["permissions.blockReadsOutsideWorkingDirectories", "permissions.blockWritesOutsideWorkingDirectories"],
  );
  assert.equal(compileSecurity({}, env("linux")).autoApprovalDefaulted, true);
  assert.equal(compileSecurity({ sandbox: { autoAllowBashIfSandboxed: true } }, env("linux")).autoApprovalDefaulted, false);
});

test("interactive per-key answers govern absent strict rows and auto-approval requires the full profile", () => {
  const empty = compileSecurity({}, env("linux"));
  for (const key of [
    "permissions.blockReadsOutsideWorkingDirectories",
    "permissions.blockWritesOutsideWorkingDirectories",
    "sandbox.enabled",
    "sandbox.failIfUnavailable",
    "sandbox.allowUnsandboxedCommands",
  ]) {
    assert.equal(empty.rows.find((row) => row.path === key)?.marker, "+", key);
  }
  const keepAbsent = compileSecurity({}, env("linux"), { answers: { "permissions.blockReadsOutsideWorkingDirectories": false } });
  assert.equal(keepAbsent.data.permissions.blockReadsOutsideWorkingDirectories, undefined);
  assert.equal(keepAbsent.data.permissions.blockWritesOutsideWorkingDirectories, true);
  assert.deepEqual(
    keepAbsent.unapplied.map((row) => row.path),
    ["permissions.blockReadsOutsideWorkingDirectories"],
  );

  for (const key of ["sandbox.enabled", "sandbox.failIfUnavailable", "sandbox.allowUnsandboxedCommands"]) {
    const result = compileSecurity({}, env("linux"), { answers: { [key]: false } });
    assert.equal(result.data.sandbox[key], undefined, key);
    assert.equal(result.data.sandbox.autoAllowBashIfSandboxed, undefined, key);
    assert.equal(result.changes.includes("sandbox.autoAllowBashIfSandboxed"), false, key);
    assert.equal(result.autoApprovalDefaulted, false, key);
    assert.ok(
      result.unapplied.some((row) => row.path === key),
      key,
    );
  }

  const full = compileSecurity({}, env("linux"), {
    answers: {
      "sandbox.enabled": true,
      "sandbox.failIfUnavailable": true,
      "sandbox.allowUnsandboxedCommands": true,
      "sandbox.autoAllowBashIfSandboxed": true,
    },
  });
  assert.equal(full.data.sandbox.enabled, true);
  assert.equal(full.data.sandbox.failIfUnavailable, true);
  assert.equal(full.data.sandbox.allowUnsandboxedCommands, false);
  assert.equal(full.data.sandbox.autoAllowBashIfSandboxed, true);
});

test("the recommended-settings table has exactly one row for every key the compilers manage", () => {
  const e = env("linux");
  const managed = [...compileSecurity({}, e).changes, ...compileNetworkSecurity({}, e).changes, "sandbox.filesystem.allowRead"].sort();
  const rows = SECURITY_SETTINGS.map((row) => row.key);
  assert.deepEqual([...rows].sort(), managed);
  assert.equal(new Set(rows).size, rows.length);
  for (const row of SECURITY_SETTINGS) {
    assert.ok(["project", "user"].includes(row.scope), row.key);
    assert.ok(typeof row.reason === "string" && row.reason.length > 10 && !row.reason.includes("\n"), row.key);
  }
  // Each project row carries the value the compiler writes.
  const written = compileSecurity({}, e).data;
  for (const row of SECURITY_SETTINGS.filter((item) => item.scope === "project"))
    assert.equal(
      row.key.split(".").reduce((value, key) => value[key], written),
      row.value,
      row.key,
    );
});

test("read-exception coverage is path based: spellings match, an ancestor covers, home or above is broad", () => {
  const options = { home: "/home/u", platform: "linux" };
  assert.ok(readEntryCovers("~/.nvm", "/home/u/.nvm/", options));
  assert.ok(readEntryCovers("/home/u/.nvm/", "~/.nvm", options));
  assert.ok(readEntryCovers("~/.local", "~/.local/bin", options));
  assert.ok(readEntryCovers("~/.local/bin", "~/.local/bin", options));
  assert.ok(!readEntryCovers("~/.local/bin", "~/.local", options));
  assert.ok(!readEntryCovers("~/.nvm", "~/.nvmx", options));
  assert.ok(!readEntryCovers("~/.nvm", "~/.local/bin", options));
  assert.ok(!readEntryCovers("relative/dir", "~/relative/dir", options));
  for (const broad of ["~", "~/", "/home/u", "/home/u/", "/home", "/"]) assert.ok(isBroadReadEntry(broad, options), broad);
  for (const narrow of ["~/.nvm", "/home/u2", "/homework", "relative"]) assert.ok(!isBroadReadEntry(narrow, options), narrow);
  const windows = { home: "C:\\Users\\U", platform: "win32" };
  assert.ok(readEntryCovers("c:\\users\\u\\.NVM\\", "~/.nvm", windows));
  assert.ok(isBroadReadEntry("C:\\Users", windows));
  assert.equal(normalizeReadPath("~", { home: "/home/u", platform: "linux" }), "/home/u");
});

test(
  "runtime detection maps known roots under home, reports unknown ones and never generalizes",
  { skip: process.platform === "win32" && "POSIX symlinks" },
  async (t) => {
    const root = await fixture(t),
      home = path.join(root, "home");
    const file = async (p, link) => {
      await mkdir(path.dirname(p), { recursive: true });
      if (link) await symlink(link, p);
      else await writeFile(p, "x", { mode: 0o755 });
      return p;
    };
    const find = (map) => (name) => map[name] ?? null;
    const detect = (map, extra = {}) => detectRuntimeRoots({ home, env: {}, platform: "linux", resolve: find(map), ...extra });

    const nvmNode = await file(path.join(home, ".nvm", "versions", "node", "v20.1.0", "bin", "node"));
    assert.deepEqual(detect({ node: nvmNode }), { roots: [{ item: "~/.nvm", label: "node (nvm)" }], unhandled: [] });
    const custom = await file(path.join(home, "tools", "nvm", "versions", "node", "v18", "bin", "node"));
    assert.deepEqual(
      detect({ node: custom }, { env: { NVM_DIR: path.join(home, "tools", "nvm") } }).roots.map((r) => r.item),
      ["~/tools/nvm"],
    );
    // NVM_DIR set to home itself, or to a folder that is not an nvm layout, is never proposed.
    assert.deepEqual(detect({ node: custom }, { env: { NVM_DIR: home } }).roots, []);
    assert.deepEqual(detect({ node: custom }, { env: { NVM_DIR: path.join(home, "tools") } }).roots, []);
    assert.deepEqual(
      detect({ node: custom }, { env: { NVM_DIR: path.join(home, "tools") } }).unhandled.map((u) => u.item),
      ["~/tools/nvm/versions/node/v18/bin/node"],
    );

    for (const layout of [
      [".local", "share", "pipx"],
      [".local", "pipx"],
    ]) {
      const target = await file(path.join(home, ...layout, "venvs", "graphify", "bin", "graphify"));
      const link = await file(path.join(home, ".local", "bin", "graphify"), target);
      const found = detect({ graphify: link });
      assert.deepEqual(
        found.roots.map((r) => r.item),
        ["~/.local/bin", `~/${layout.join("/")}`],
        layout.join("/"),
      );
      assert.deepEqual(found.unhandled, []);
      await rm(path.join(home, ".local"), { recursive: true });
    }

    // An unknown manager under home is reported and nothing is proposed, not even its parent.
    const volta = await file(path.join(home, ".volta", "bin", "node"));
    assert.deepEqual(detect({ node: volta }), { roots: [], unhandled: [{ item: "~/.volta/bin/node", label: "node" }] });
    const uvTarget = await file(path.join(home, ".local", "share", "uv", "tools", "graphify", "bin", "graphify"));
    const uvLink = await file(path.join(home, ".local", "bin", "graphify"), uvTarget);
    const uv = detect({ graphify: uvLink });
    assert.deepEqual(uv.roots, []);
    assert.deepEqual(
      uv.unhandled.map((u) => u.item),
      ["~/.local/share/uv/tools/graphify/bin/graphify"],
    );

    // A system node outside home needs no entry; native Windows detects nothing.
    const system = await file(path.join(root, "usr", "bin", "node"));
    assert.deepEqual(detect({ node: system }), { roots: [], unhandled: [] });
    assert.deepEqual(detect({ node: nvmNode }, { platform: "win32" }), { roots: [], unhandled: [] });
    assert.deepEqual(detect({}), { roots: [], unhandled: [] });
  },
);

test("runtime reads propose only uncovered items, append after existing entries and honor the sandbox gate", () => {
  const e = env("linux"),
    options = { home: "/home/u" };
  const detected = {
    roots: [
      { item: "~/.nvm", label: "node (nvm)" },
      { item: "~/.local/bin", label: "graphify (pipx)" },
      { item: "~/.local/share/pipx", label: "graphify (pipx)" },
    ],
    unhandled: [{ item: "~/.volta/bin/node", label: "node" }],
  };
  const covered = { sandbox: { filesystem: { allowRead: ["/home/u/.nvm/", "~/.local"] } } };
  const everything = compileRuntimeReads(covered, e, { detected, ...options });
  assert.deepEqual(everything.proposed, []);
  assert.equal(everything.covered.length, 3);
  assert.deepEqual(everything.unhandled, detected.unhandled);
  assert.deepEqual(covered, { sandbox: { filesystem: { allowRead: ["/home/u/.nvm/", "~/.local"] } } });

  const partial = { sandbox: { filesystem: { allowRead: ["~/keep", "~/.nvm"] } } };
  const plan = compileRuntimeReads(partial, e, { detected, ...options });
  assert.deepEqual(
    plan.proposed.map((r) => r.item),
    ["~/.local/bin", "~/.local/share/pipx"],
  );
  const applied = applyRuntimeReads(
    partial,
    plan.proposed.map((r) => r.item),
  );
  assert.deepEqual(applied.sandbox.filesystem.allowRead, ["~/keep", "~/.nvm", "~/.local/bin", "~/.local/share/pipx"]);
  assert.deepEqual(partial.sandbox.filesystem.allowRead, ["~/keep", "~/.nvm"]);
  assert.deepEqual(applyRuntimeReads({ custom: 1 }, ["~/.nvm"]), { custom: 1, sandbox: { filesystem: { allowRead: ["~/.nvm"] } } });

  const broad = compileRuntimeReads({ sandbox: { filesystem: { allowRead: ["~"] } } }, e, { detected, ...options });
  assert.deepEqual(broad.broad, ["~"]);
  assert.deepEqual(broad.proposed, []);
  assert.deepEqual(
    applyRuntimeReads(
      { sandbox: { filesystem: { allowRead: ["~"] } } },
      broad.proposed.map((root) => root.item),
    ),
    {
      sandbox: { filesystem: { allowRead: ["~"] } },
    },
  );

  for (const unsupported of [env("win32"), env("linux", "2.1.301"), env("linux", null), { ...env("linux"), sandboxCapability: "unavailable" }]) {
    assert.deepEqual(
      compileRuntimeReads({}, unsupported, { detected, ...options }).proposed,
      [],
      JSON.stringify([unsupported.platform, unsupported.claudeVersion]),
    );
  }
  // A dry run does not probe the version: the preview is kept, marked conditional.
  const dryRun = compileRuntimeReads({}, { ...env("linux", null), versionEvidence: "not-probed-dry-run" }, { detected, ...options });
  assert.equal(dryRun.proposed.length, 3);
  assert.equal(dryRun.conditional, true);
  assert.equal(compileRuntimeReads({}, e, { detected, ...options }).conditional, false);
});

test("allowRead ownership records appended items and undo removes only those", () => {
  const bytes = (value) => Buffer.from(JSON.stringify(value));
  const undo = (before, installed, current, meta) => {
    const result = undoNetworkSecurity(before === null ? null : bytes(before), bytes(installed), bytes(current), { securityChanges: meta });
    return result === null ? null : JSON.parse(result);
  };
  const before = { sandbox: { filesystem: { allowRead: ["~/keep"] } }, custom: 1 };
  const installed = applyRuntimeReads(before, ["~/.nvm", "~/.local/bin"]);
  const meta = networkSecurityOwnership.capture(bytes(before), bytes(installed), {});
  assert.deepEqual(meta["sandbox.filesystem.allowRead"], { beforePresent: true, parentPresent: true, appendedItems: ["~/.nvm", "~/.local/bin"] });
  // User additions, edits and the preexisting entry stay; the order of what is left is kept.
  const current = structuredClone(installed);
  current.sandbox.filesystem.allowRead = ["~/user-added", "~/keep", "~/.nvm", "~/.local/bin-edited"];
  assert.deepEqual(undo(before, installed, current, meta).sandbox.filesystem.allowRead, ["~/user-added", "~/keep", "~/.local/bin-edited"]);
  // An item present twice is not provably ours.
  current.sandbox.filesystem.allowRead = ["~/.nvm", "~/.nvm", "~/.local/bin"];
  assert.deepEqual(undo(before, installed, current, meta).sandbox.filesystem.allowRead, ["~/.nvm", "~/.nvm"]);
  // A preexisting empty array stays.
  const emptyBefore = { sandbox: { filesystem: { allowRead: [] } } };
  const emptyInstalled = applyRuntimeReads(emptyBefore, ["~/.nvm"]);
  assert.deepEqual(
    undo(emptyBefore, emptyInstalled, emptyInstalled, networkSecurityOwnership.capture(bytes(emptyBefore), bytes(emptyInstalled), {})),
    emptyBefore,
  );

  // Created from nothing: the array and parents go, only when empty.
  const created = applyRuntimeReads({}, ["~/.nvm"]);
  const createdMeta = networkSecurityOwnership.capture(null, bytes(created), {});
  assert.deepEqual(createdMeta["sandbox.filesystem.allowRead"], { beforePresent: false, parentPresent: false, appendedItems: ["~/.nvm"] });
  assert.equal(undo(null, created, created, createdMeta), null);
  const kept = structuredClone(created);
  kept.sandbox.filesystem.allowRead.push("~/later");
  kept.sandbox.filesystem.other = true;
  assert.deepEqual(undo(null, created, kept, createdMeta).sandbox.filesystem, { allowRead: ["~/later"], other: true });
  const onlyOther = { sandbox: { filesystem: { other: true } } };
  assert.deepEqual(undo(null, created, onlyOther, createdMeta), onlyOther);
  // A parent that existed before is not removed.
  const parentBefore = { sandbox: { filesystem: {} } };
  const parentInstalled = applyRuntimeReads(parentBefore, ["~/.nvm"]);
  const parentMeta = networkSecurityOwnership.capture(bytes(parentBefore), bytes(parentInstalled), {});
  assert.deepEqual(undo(parentBefore, parentInstalled, parentInstalled, parentMeta), parentBefore);

  // A second install adds to the first record and keeps its baseline; scalar ownership composes.
  const second = applyRuntimeReads(created, ["~/.local/bin"]);
  second.sandbox.network = { strictAllowlist: true };
  const merged = networkSecurityOwnership.capture(bytes(created), bytes(second), createdMeta);
  assert.deepEqual(merged["sandbox.filesystem.allowRead"], { beforePresent: false, parentPresent: false, appendedItems: ["~/.nvm", "~/.local/bin"] });
  assert.equal(merged["sandbox.network.strictAllowlist"].afterValue, true);
  assert.equal(undo(null, second, second, merged), null);
});

test("assessClaude skips allowRead items canonkit appended but warns for user-added ones", () => {
  const warns = (data, owned) =>
    assessClaude([{ label: "user", data }], env("linux"), { ownedAllowRead: owned }).filter((row) => row.control === "filesystem-exceptions");
  const data = { sandbox: { filesystem: { allowRead: ["~/mine", "~/.nvm"] } } };
  assert.equal(warns(data, []).length, 1);
  assert.equal(warns(data, ["~/.nvm"]).length, 1);
  assert.equal(warns({ sandbox: { filesystem: { allowRead: ["~/.nvm"] } } }, ["~/.nvm"]).length, 0);
  assert.equal(warns({ sandbox: { filesystem: { allowRead: ["~/.nvm"] } } }, []).length, 1);
  assert.equal(warns({ sandbox: { filesystem: { allowRead: ["~/.nvm"], allowWrite: ["~/w"] } } }, ["~/.nvm"]).length, 1);
  // Repository entries are never kit-owned.
  assert.equal(
    assessClaude([{ label: "project", data: { sandbox: { filesystem: { allowRead: ["~/.nvm"] } } } }], env("linux"), { ownedAllowRead: ["~/.nvm"] }).filter(
      (row) => row.control === "filesystem-exceptions",
    ).length,
    1,
  );
});

test("owned allowRead from a receipt is trusted only when the runtime table can produce it", () => {
  const options = { home: "/home/u", env: {}, platform: "linux" };
  assert.deepEqual(trustedOwnedAllowRead(["~/.nvm", "~/.local/bin", "~/.local/share/pipx", "~/.local/pipx"], options), [
    "~/.nvm",
    "~/.local/bin",
    "~/.local/share/pipx",
    "~/.local/pipx",
  ]);
  assert.deepEqual(trustedOwnedAllowRead(["~", "/home/u", "~/Documents", "~/.nvm"], options), ["~/.nvm"]);
  assert.deepEqual(trustedOwnedAllowRead(["~/tools/nvm", "~/.nvm"], { ...options, env: { NVM_DIR: "/home/u/tools/nvm" } }), ["~/tools/nvm", "~/.nvm"]);
  assert.deepEqual(trustedOwnedAllowRead(["~/tools/nvm"], { ...options, env: { NVM_DIR: "/home/u" } }), []);
  for (const bad of ["~/.nvm", 42, null, undefined, { a: 1 }, [42], ["~/.nvm", 1]])
    assert.deepEqual(trustedOwnedAllowRead(bad, options), [], JSON.stringify(bad));
});

test("allowRead ownership metadata is validated and refused when malformed", () => {
  const key = "sandbox.filesystem.allowRead",
    good = { beforePresent: false, parentPresent: false, appendedItems: ["~/.nvm"] };
  assert.doesNotThrow(() => networkSecurityOwnership.validate({ [key]: good }));
  for (const bad of [
    { ...good, appendedItems: [] },
    { ...good, appendedItems: "~/.nvm" },
    { ...good, appendedItems: [1] },
    { ...good, appendedItems: ["a", "a"] },
    { ...good, appendedItems: [""] },
    { ...good, beforePresent: "no" },
    { beforePresent: false, appendedItems: ["a"] },
    { ...good, extra: true },
    { ...good, afterValue: true },
    "SENSITIVE",
  ])
    assert.throws(
      () => networkSecurityOwnership.validate({ [key]: bad }),
      (error) => /Invalid security ownership/.test(error.message) && !error.message.includes("SENSITIVE"),
    );
  // The project store has no array ownership.
  assert.throws(() => projectSecurityOwnership.validate({ [key]: good }), /Invalid security ownership/);
  assert.throws(() => networkSecurityOwnership.validate({ "sandbox.filesystem.denyRead": good }), /Invalid security ownership/);
});

test("the models file is always a read root, is owned by the receipt and is removed by undo", () => {
  const options = { home: "/home/u", platform: "linux" };
  const base = { roots: [{ item: "~/.nvm", label: "node (nvm)" }], unhandled: [] };
  assert.equal(withModelsRead(undefined), undefined);
  const detected = withModelsRead(base);
  assert.deepEqual(
    detected.roots.map((r) => r.item),
    ["~/.nvm", "~/.canonkit/models.json"],
  );
  assert.equal(MODELS_READ_ITEM, "~/.canonkit/models.json");
  // Proposed unless the file itself (or a folder above it) is already covered.
  const missing = compileRuntimeReads({}, env("linux"), { detected, ...options });
  assert.deepEqual(
    missing.proposed.map((r) => r.item),
    ["~/.nvm", "~/.canonkit/models.json"],
  );
  const bytes = (value) => Buffer.from(JSON.stringify(value));
  const before = { sandbox: { filesystem: { allowRead: ["~/keep"] } } };
  const installed = applyRuntimeReads(before, ["~/.canonkit/models.json"]);
  const meta = networkSecurityOwnership.capture(bytes(before), bytes(installed), {});
  assert.deepEqual(meta["sandbox.filesystem.allowRead"].appendedItems, ["~/.canonkit/models.json"]);
  assert.deepEqual(JSON.parse(undoNetworkSecurity(bytes(before), bytes(installed), bytes(installed), { securityChanges: meta })).sandbox.filesystem.allowRead, [
    "~/keep",
  ]);
  // The receipt value is trusted for the file only, never its folder, and doctor does not count it as a user exception.
  assert.deepEqual(trustedOwnedAllowRead(["~/.canonkit/models.json", "~/.canonkit", "~/.canonkit/projects"], { home: "/home/u", env: {}, platform: "linux" }), [
    "~/.canonkit/models.json",
  ]);
  assert.equal(
    assessClaude([{ label: "user", data: installed }], env("linux"), { ownedAllowRead: ["~/keep", "~/.canonkit/models.json"] }).filter(
      (row) => row.control === "filesystem-exceptions",
    ).length,
    0,
  );
});

// ---- telemetry read (opt-in; never part of the runtime reads) ----

test("telemetry read is offered only when uncovered, supported and Claude is installed", () => {
  const e = env("linux"),
    options = { home: "/home/u", claudeInstalled: true };
  const allow = (...entries) => ({ sandbox: { filesystem: { allowRead: entries } } });
  assert.equal(TELEMETRY_READ_ITEM, "~/.claude/canonkit-activity");
  assert.deepEqual(compileTelemetryRead({}, e, options), { proposed: true, covered: false, gaps: [], conditional: false });
  assert.equal(compileTelemetryRead(allow("~/keep"), e, options).proposed, true);
  // Covered by an equivalent spelling, the folder, or a folder above it.
  for (const entry of ["~/.claude/canonkit-activity", "/home/u/.claude/canonkit-activity/", "~/.claude", "~/.claude/./canonkit-activity"]) {
    const result = compileTelemetryRead(allow(entry), e, options);
    assert.deepEqual([result.proposed, result.covered], [false, true], entry);
  }
  // Ambiguous settings: nothing is offered.
  for (const bad of [allow(42), allow("relative/path"), { sandbox: { filesystem: { allowRead: "~/x" } } }]) {
    const result = compileTelemetryRead(bad, e, options);
    assert.deepEqual([result.proposed, result.covered, result.gaps], [false, false, ["runtime-reads-user-settings-ambiguous"]], JSON.stringify(bad));
  }
  // Unsupported environments and a missing Claude install.
  for (const unsupported of [env("win32"), env("linux", "2.1.301"), env("linux", null), { ...env("linux"), sandboxCapability: "unavailable" }]) {
    assert.equal(compileTelemetryRead({}, unsupported, options).proposed, false, JSON.stringify([unsupported.platform, unsupported.claudeVersion]));
  }
  assert.equal(compileTelemetryRead({}, e, { ...options, claudeInstalled: false }).proposed, false);
  assert.equal(compileTelemetryRead({}, e, { home: "/home/u" }).proposed, false);
  // A symbolic link is reported, not offered; a covered entry still reads as covered.
  assert.deepEqual(compileTelemetryRead({}, e, { ...options, symlinked: true }), {
    proposed: false,
    covered: false,
    gaps: ["telemetry-read-symlink"],
    conditional: false,
  });
  // The input is never changed.
  const data = allow("~/keep");
  compileTelemetryRead(data, e, options);
  assert.deepEqual(data, allow("~/keep"));
});

test("look-alike paths neither cover the telemetry folder nor count as kit-owned", () => {
  const e = env("linux"),
    options = { home: "/home/u", claudeInstalled: true };
  for (const lookalike of ["~/.claude/canonkit-activity2", "~/.claude/canonkit-activity-evil", "~/.claude/canonkit-activity/../x"]) {
    const result = compileTelemetryRead({ sandbox: { filesystem: { allowRead: [lookalike] } } }, e, options);
    assert.deepEqual([result.proposed, result.covered], [true, false], lookalike);
  }
  const trust = (items) => trustedOwnedAllowRead(items, { home: "/home/u", env: {}, platform: "linux" });
  assert.deepEqual(trust([TELEMETRY_READ_ITEM]), [TELEMETRY_READ_ITEM]);
  assert.deepEqual(
    trust([
      "~/.claude",
      "~/.claude/canonkit-activity/..",
      "~/.claude/canonkit-activity2",
      "~/.claude/canonkit-activity-evil",
      "~/.claude/canonkit-activity/../x",
      "~/.claude/canonkit-activity/",
    ]),
    [],
  );
  // A receipt-owned telemetry item is not a filesystem exception worth reviewing; a user-added one is.
  const data = { sandbox: { filesystem: { allowRead: [TELEMETRY_READ_ITEM] } } };
  const exceptions = (owned) =>
    assessClaude([{ label: "user", data }], env("linux"), { ownedAllowRead: owned }).filter((row) => row.control === "filesystem-exceptions").length;
  assert.equal(exceptions(trust([TELEMETRY_READ_ITEM])), 0);
  assert.equal(exceptions([]), 1);
});

test("telemetry read ownership: appended and removed like the runtime reads, user-added identical entry is not claimed", () => {
  const bytes = (value) => Buffer.from(JSON.stringify(value));
  const before = { sandbox: { filesystem: { allowRead: ["~/keep"] } } },
    installed = applyRuntimeReads(before, [TELEMETRY_READ_ITEM]);
  assert.deepEqual(installed.sandbox.filesystem.allowRead, ["~/keep", TELEMETRY_READ_ITEM]);
  const meta = networkSecurityOwnership.capture(bytes(before), bytes(installed), {});
  assert.deepEqual(meta["sandbox.filesystem.allowRead"].appendedItems, [TELEMETRY_READ_ITEM]);
  assert.deepEqual(JSON.parse(undoNetworkSecurity(bytes(before), bytes(installed), bytes(installed), { securityChanges: meta })).sandbox.filesystem.allowRead, [
    "~/keep",
  ]);
  // The user already had the identical entry: install appends nothing, so nothing is recorded and undo keeps it.
  const own = { sandbox: { filesystem: { allowRead: ["~/keep", TELEMETRY_READ_ITEM] } } };
  assert.deepEqual(networkSecurityOwnership.capture(bytes(own), bytes(applyRuntimeReads(own, [TELEMETRY_READ_ITEM])), {}), {});
  assert.deepEqual(JSON.parse(undoNetworkSecurity(bytes(own), bytes(own), bytes(own), { securityChanges: {} })).sandbox.filesystem.allowRead, [
    "~/keep",
    TELEMETRY_READ_ITEM,
  ]);
});

test("the exposure sentence names project names and flagged file paths, not only session IDs", () => {
  for (const word of [
    "session IDs",
    "project names",
    "agent names",
    "tool names",
    "models",
    "token and size counts",
    "timestamps",
    "paths of files that gates flagged",
    "secret-looking files",
    "first 80 characters",
    "no prompts and no tool output",
  ])
    assert.ok(TELEMETRY_EXPOSURE.includes(word), word);
});

test(
  "telemetryReadSymlink sees a linked ~/.claude or telemetry folder and ignores absent paths",
  { skip: process.platform === "win32" && "POSIX symlinks" },
  async (t) => {
    const root = await fixture(t),
      home = path.join(root, "home"),
      elsewhere = path.join(root, "elsewhere");
    await mkdir(home);
    await mkdir(elsewhere);
    assert.equal(await telemetryReadSymlink(home), false, "nothing exists");
    await mkdir(path.join(home, ".claude", "canonkit-activity"), { recursive: true });
    assert.equal(await telemetryReadSymlink(home), false, "real folders");
    await rm(path.join(home, ".claude", "canonkit-activity"), { recursive: true });
    await symlink(elsewhere, path.join(home, ".claude", "canonkit-activity"));
    assert.equal(await telemetryReadSymlink(home), true, "linked telemetry folder");
    await rm(path.join(home, ".claude"), { recursive: true });
    await symlink(elsewhere, path.join(home, ".claude"));
    assert.equal(await telemetryReadSymlink(home), true, "linked ~/.claude");
  },
);

test("telemetryReadSymlink fails closed on EACCES and on an error without a code", async () => {
  for (const error of [Object.assign(new Error("denied"), { code: "EACCES" }), new Error("no code"), undefined]) {
    const lstat = async () => {
      throw error;
    };
    assert.equal(await telemetryReadSymlink("/home/x", { lstat }), true, String(error?.code ?? error));
  }
  const absent = async () => {
    throw Object.assign(new Error("absent"), { code: "ENOENT" });
  };
  assert.equal(await telemetryReadSymlink("/home/x", { lstat: absent }), false);
});

test("telemetryReadSymlink fails closed on an lstat error other than ENOENT", { skip: process.platform === "win32" && "POSIX ENOTDIR" }, async (t) => {
  const root = await fixture(t),
    home = path.join(root, "home");
  await mkdir(home);
  await writeFile(path.join(home, ".claude"), "not a folder");
  assert.equal(await telemetryReadSymlink(home), true, ".claude is a file: lstat of the telemetry folder gives ENOTDIR");
});
