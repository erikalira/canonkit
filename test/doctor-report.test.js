import { test } from "node:test";
import assert from "node:assert/strict";
import { renderDoctorReport } from "../bin/doctor-report.js";

const rows = [
  { status: "OK", check: "agents", detail: "10 core agents in ~/.claude/agents", more: [] },
  { status: "OK", check: "models", detail: "match", more: [] },
  { status: "WARN", check: "agents leftovers", detail: "~/.agents has core-named copies: a, b", more: [] },
  { status: "OK", check: "security environment", detail: "detected win32, WSL none; sandbox unavailable", more: [] },
  { status: "WARN", check: "security claude shell", detail: "unavailable: native Windows shell has no containment", more: [] },
  { status: "WARN", check: "security codex", detail: "unknown: unsupported TOML", more: [] },
  { status: "WARN", check: "security remediation", detail: "partial: a very long paragraph", more: [] },
];

test("groups passes, keeps every warning by name, and counts failures", () => {
  const { lines, failed } = renderDoctorReport(rows);
  const out = lines.join("\n");
  assert.equal(failed, 0);
  assert.match(out, /✓ 2 checks passed/);
  assert.match(out, /! agents leftovers/);
  assert.match(out, /shell unavailable/);
  assert.match(out, /codex +! policy unknown/);
  assert.doesNotMatch(out, /very long paragraph|native Windows shell has no containment/);
  assert.match(out, /No check failed\. 4 warnings/);
  assert.ok(lines.length < 20);
});

test("runtime read coverage rows are named in the grouped security summary", () => {
  const { lines } = renderDoctorReport([
    { status: "OK", check: "security environment", detail: "detected linux, WSL none; sandbox available-unverified", more: [] },
    {
      status: "WARN",
      check: "security claude runtime-reads",
      detail: "partial: ~/.nvm (node (nvm)) is not covered by sandbox.filesystem.allowRead in user settings",
      more: [],
    },
    {
      status: "WARN",
      check: "security claude runtime-reads",
      detail: "partial: a sandbox.filesystem.allowRead entry (~) covers the whole home directory",
      more: [],
    },
  ]);
  const out = lines.join("\n");
  // The renderer joins a mark and its name with a non-breaking space, hence \s.
  assert.match(out, /claude\s+!\sruntime-reads\spartial\s·\s!\sruntime-reads\spartial/);
  assert.match(out, /No check failed\. 2 warnings/);
});

test("the telemetry-read row is informational: a pass, never a warning or failure", () => {
  const { lines, failed } = renderDoctorReport([
    { status: "OK", check: "security environment", detail: "detected linux, WSL none; sandbox available-unverified", more: [] },
    {
      status: "OK",
      check: "security claude telemetry-read",
      detail: "~/.claude/canonkit-activity is closed to sandboxed commands (opt-in, by choice)",
      more: [],
    },
  ]);
  const out = lines.join("\n");
  assert.equal(failed, 0);
  assert.match(out, /Security +2 ok · 0 to review/);
  assert.match(out, /claude\s+✓\stelemetry-read/);
  assert.match(out, /No check failed\.$/);
});

test("a covered runtime read row is a pass, not a warning", () => {
  const { lines } = renderDoctorReport([
    { status: "OK", check: "security claude runtime-reads", detail: "configured: ~/.nvm covered by sandbox.filesystem.allowRead in user settings", more: [] },
  ]);
  assert.match(lines.join("\n"), /claude\s+✓\sruntime-reads\sconfigured/);
  assert.match(lines.join("\n"), /No check failed\.$/);
});

test("security gaps distinguish absent strict keys from projects not configured by install", () => {
  const { lines, failed } = renderDoctorReport([
    {
      status: "WARN",
      check: "security claude desired-controls",
      detail: "partial: sandbox.enabled is not set in effective project settings; shell runs in a sandbox",
      more: ["sandbox.enabled is not set; apply with canonkit install --recommended"],
    },
    {
      status: "WARN",
      check: "security project",
      detail: "not configured for this project; user settings do not cover it (/work/repo). Run canonkit install --claude from this project to set it up",
      more: [],
    },
  ]);
  const out = lines.join("\n");
  assert.equal(failed, 0);
  assert.match(out, /desired-controls partial/);
  assert.match(out, /project\s+!\s+policy not configured for this project\s*(?:✓|!|✗|$)/m);
  assert.doesNotMatch(out, /\/work\/repo/);
  assert.match(out, /2 warnings/);
});

const scoped = [
  { status: "OK", check: "agents", detail: "ok", more: [] },
  { status: "WARN", check: "agents leftovers", detail: "user leftovers", more: [] },
  { status: "OK", check: "config", detail: "file none", more: [], scope: "project" },
  { status: "FAIL", check: "forwarder", detail: "project settings run it", more: ["fix it"], scope: "project" },
];

test("general rows split into a user level and a project section", () => {
  const { lines, failed } = renderDoctorReport(scoped);
  const out = lines.join("\n");
  const user = lines.indexOf("  User level");
  const project = lines.indexOf("  This project");
  assert.ok(user >= 0 && project > user);
  const userPart = lines.slice(user, project).join("\n");
  const projectPart = lines.slice(project).join("\n");
  assert.match(userPart, /✓ 1 check passed\n\s+agents/);
  assert.match(userPart, /! agents leftovers/);
  assert.doesNotMatch(userPart, /config|forwarder/);
  assert.match(projectPart, /✓ 1 check passed\n\s+config/);
  assert.match(projectPart, /✗ forwarder +project settings run it/);
  assert.doesNotMatch(projectPart, /agents leftovers/);
  assert.equal(failed, 1);
  assert.match(out, /1 check failed\. 1 warning;/);
});

test("a project-only report shows only the project section", () => {
  const { lines } = renderDoctorReport([{ status: "OK", check: "config", detail: "x", more: [], scope: "project" }]);
  assert.ok(lines.includes("  This project"));
  assert.ok(!lines.includes("  User level"));
});

test("rows without a scope default to user level", () => {
  const { lines } = renderDoctorReport([{ status: "OK", check: "agents", detail: "ok", more: [] }]);
  assert.ok(lines.includes("  User level"));
  assert.ok(!lines.includes("  This project"));
});

test("a FAIL is marked and counted", () => {
  const { lines, failed } = renderDoctorReport([{ status: "FAIL", check: "agents", detail: "missing", more: ["fix it"] }]);
  assert.equal(failed, 1);
  assert.match(lines.join("\n"), /✗ agents +missing/);
  assert.match(lines.join("\n"), /1 check failed\./);
});
