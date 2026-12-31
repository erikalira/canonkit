/**
 * `doctor --github` (openspec/changes/doctor-default-branch-protection).
 * Hermetic: the check takes the remote URL and a command runner, fed recorded
 * response shapes. No `gh`, no network; the PATH tests only resolve fake files.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir, readFile, realpath, writeFile, chmod, symlink } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { branchProtectionRow, evaluateProtection, parseRemote, trustedBin } from "../bin/branch-protection.js";
import { renderDoctorReport } from "../bin/doctor-report.js";

const REMOTE = "https://github.com/o/r.git";
const WIN = process.platform === "win32";
const ok = (body) => ({ status: 0, stdout: JSON.stringify(body), stderr: "", error: null });
const http = (code) => ({ status: 1, stdout: "", stderr: `gh: nope (HTTP ${code})`, error: null });
const rule = (type, ruleset_id = 1) => ({ type, ...(ruleset_id === null ? {} : { ruleset_id }) });
const RULES = [rule("pull_request"), rule("non_fast_forward"), rule("deletion")];
const CLASSIC = {
  required_pull_request_reviews: { required_approving_review_count: 0 },
  enforce_admins: { enabled: true },
  allow_force_pushes: { enabled: false },
  allow_deletions: { enabled: false },
};

/** A runner over a fake repository; `calls` records every argument list. */
function fake({
  branch = "main",
  admin = true,
  rules = [],
  isProtected = false,
  protection = http(404),
  ruleset = { current_user_can_bypass: "never" },
  repo,
} = {}) {
  const calls = [];
  const answer = (v) => (v && "status" in v ? v : ok(v));
  const run = (args) => {
    calls.push(args);
    const route = args.at(-1);
    if (route === "repos/o/r") return repo ?? ok({ default_branch: branch, permissions: { admin } });
    if (route.includes("/rules/branches/")) return answer(rules);
    if (route.includes("/rulesets/")) return answer(ruleset);
    if (route.endsWith("/protection")) return answer(protection);
    if (route.includes("/branches/")) return answer({ protected: isProtected });
    throw new Error(`unexpected route ${route}`);
  };
  return { run, calls };
}
const check = (options, remote = REMOTE) => {
  const { run, calls } = fake(options);
  const row = evaluateProtection({ remote, run });
  return { row, calls, text: [row.detail, ...row.more].join("\n") };
};

describe("remote parsing", () => {
  for (const url of [
    "https://github.com/o/r",
    "https://github.com/o/r.git",
    "https://GitHub.com/o/r/",
    "https://user:token@github.com/o/r.git",
    "git@github.com:o/r.git",
    "ssh://git@github.com/o/r.git",
    "ssh://git@github.com:22/o/r",
  ]) {
    test(url, () => assert.deepEqual(parseRemote(url), { owner: "o", repo: "r" }));
  }
  for (const url of [
    "",
    "https://gitlab.com/o/r.git",
    "https://github.example.com/o/r",
    "https://github.com.evil.com/o/r",
    "https://evil.com/github.com/o/r",
    "git@evil.com:github.com/o/r",
    "http://github.com/o/r",
    "git://github.com/o/r",
    "https://github.com/o",
    "https://github.com/o/r/extra",
    "https://github.com/../r",
    "https://github.com/o/..",
    "https://github.com/o/r?x=1",
    "https://github.com/o/r%2F..",
    "https://github.com/o/$(id)",
    "/srv/git/r.git",
  ]) {
    test(`unsupported: ${JSON.stringify(url)}`, () => {
      assert.equal(parseRemote(url), null);
      const { row, calls } = check({}, url);
      assert.deepEqual(calls, []);
      assert.equal(row.status, "WARN");
      assert.match(row.detail, /not verified/);
    });
  }
});

describe("requests", () => {
  test("every call is an api GET to github.com", () => {
    for (const options of [{}, { rules: RULES }, { isProtected: true, protection: CLASSIC }]) {
      for (const args of check(options).calls) {
        assert.deepEqual(args.slice(0, 5), ["api", "--method", "GET", "--hostname", "github.com"]);
        assert.equal(args.length, 6);
      }
    }
  });
  test("the default branch is read, URL-encoded and named", () => {
    const { row, calls } = check({ branch: "release/stable", rules: RULES });
    assert.ok(calls.some((a) => a.at(-1) === "repos/o/r/rules/branches/release%2Fstable?per_page=100"));
    assert.ok(calls.some((a) => a.at(-1) === "repos/o/r/branches/release%2Fstable"));
    assert.match(row.detail, /o\/r release\/stable/);
  });
});

describe("results", () => {
  test("rulesets only, not bypassable: OK", () => {
    const { row, text } = check({ rules: RULES });
    assert.equal(row.status, "OK");
    assert.match(text, /can still remove/);
    assert.match(text, /merge their own/);
  });
  test("mixed sources: OK", () => {
    const protection = { enforce_admins: { enabled: true }, allow_force_pushes: { enabled: false }, allow_deletions: { enabled: false } };
    assert.equal(check({ rules: [rule("pull_request")], isProtected: true, protection }).row.status, "OK");
  });
  test("truly unprotected: the three are missing, with advice", () => {
    const { row, text } = check({});
    assert.equal(row.status, "WARN");
    assert.match(row.detail, /missing: pull request required, force pushes blocked, deletion blocked/);
    assert.doesNotMatch(row.detail, /not verified/);
    assert.match(text, /0 approvals/);
    assert.match(text, /direct pushes.*refused/);
  });
  test("admin bypass of classic protection is said", () => {
    const { row } = check({ isProtected: true, protection: { ...CLASSIC, enforce_admins: { enabled: false } } });
    assert.equal(row.status, "WARN");
    assert.match(row.detail, /bypassable.*administrators/);
  });
  test("a pull request bypass allowance is bypassable", () => {
    const reviews = { bypass_pull_request_allowances: { users: [{ login: "x" }], teams: [], apps: [] } };
    const { row } = check({ isProtected: true, protection: { ...CLASSIC, required_pull_request_reviews: reviews } });
    assert.match(row.detail, /bypassable.*pull request required/);
  });
  test("a ruleset the login can bypass", () => {
    const { row } = check({ rules: RULES, ruleset: { current_user_can_bypass: "always" } });
    assert.equal(row.status, "WARN");
    assert.match(row.detail, /bypassable/);
  });
  for (const [name, options] of [
    ["the ruleset cannot be read", { rules: RULES, ruleset: http(403) }],
    ["current_user_can_bypass is absent", { rules: RULES, ruleset: {} }],
    ["ruleset_id is absent", { rules: RULES.map((r) => ({ type: r.type })) }],
    ["enforce_admins is absent", { isProtected: true, protection: { ...CLASSIC, enforce_admins: undefined } }],
  ]) {
    test(`bypass not verified when ${name}`, () => {
      const { row } = check(options);
      assert.equal(row.status, "WARN");
      assert.match(row.detail, /bypass not verified/);
      assert.doesNotMatch(row.detail, /missing/);
    });
  }
  for (const [name, options] of [
    ["rulesets are unread", { rules: http(403), isProtected: true, protection: { ...CLASSIC, enforce_admins: { enabled: false } } }],
    ["classic protection is unread", { rules: RULES, ruleset: { current_user_can_bypass: "always" }, isProtected: true, protection: http(404) }],
    ["the rules page is full", { rules: Array.from({ length: 34 }, () => RULES).flat(), ruleset: { current_user_can_bypass: "always" } }],
  ]) {
    test(`never "bypassable" while ${name}`, () => {
      const { row } = check(options);
      assert.equal(row.status, "WARN");
      assert.match(row.detail, /bypass not verified: pull request required, force pushes blocked, deletion blocked/);
      assert.doesNotMatch(row.detail, /bypassable/);
    });
  }
  test("a source that cannot be bypassed wins over one that can", () => {
    const protection = { ...CLASSIC, enforce_admins: { enabled: false } };
    assert.equal(check({ rules: RULES, isProtected: true, protection }).row.status, "OK");
  });
});

describe("not verified is never missing", () => {
  const cannot = (name, options) =>
    test(name, () => {
      const { row, text } = check(options);
      assert.equal(row.status, "WARN");
      assert.match(row.detail, /not verified: pull request required, force pushes blocked, deletion blocked/);
      assert.doesNotMatch(text, /missing|unprotected/i);
    });
  cannot("not logged in", { repo: { status: 4, stdout: "", stderr: "", error: null } });
  cannot("403", { repo: http(403) });
  cannot("404", { repo: http(404) });
  cannot("timeout", { repo: { status: null, stdout: "", stderr: "", error: "timed out" } });
  cannot("unexpected body", { repo: { status: 0, stdout: "<html>", stderr: "", error: null } });
  cannot("no default branch", { repo: ok({}) });
  cannot("rules fail, classic empty", { rules: http(403) });
  cannot("rules not a list", { rules: { message: "x" } });
  cannot("protected absent", { isProtected: null });
  cannot("protected wrong type", { isProtected: "false" });
  cannot("classic protection without admin", { admin: false, isProtected: true, protection: http(404) });

  test("enabled of the wrong type is not verified", () => {
    const protection = { ...CLASSIC, allow_force_pushes: {}, allow_deletions: { enabled: "no" } };
    const { row } = check({ isProtected: true, protection });
    assert.match(row.detail, /not verified: force pushes blocked, deletion blocked/);
    assert.doesNotMatch(row.detail, /missing/);
  });
  test("a full first page without the rule is not verified", () => {
    const rules = Array.from({ length: 100 }, () => rule("deletion"));
    const { row } = check({ rules });
    assert.match(row.detail, /not verified: pull request required, force pushes blocked/);
    assert.doesNotMatch(row.detail, /missing/);
  });
  test("a runner that throws", () => {
    const row = evaluateProtection({
      remote: REMOTE,
      run: () => {
        throw new Error("boom secret");
      },
    });
    assert.equal(row.status, "WARN");
    assert.doesNotMatch([row.detail, ...row.more].join(), /boom|missing/);
  });
  test("response bodies and stderr are not printed", () => {
    const { text } = check({ repo: { status: 1, stdout: "BODY-SECRET", stderr: "ERR-SECRET (HTTP 500)", error: null } });
    assert.doesNotMatch(text, /SECRET/);
    assert.match(text, /HTTP 500/);
  });
});

test("the short report shows the row's caveats even when it is OK", () => {
  const { row } = check({ rules: RULES });
  const { lines } = renderDoctorReport([{ check: "branch protection", scope: "project", ...row }]);
  assert.match(lines.join(" ").replace(/\s+/g, " "), /merge their own/);
});

describe("hostile PATH and remote", () => {
  let dir;
  const exe = WIN ? "gh.exe" : "gh";
  const put = async (where) => {
    await mkdir(where, { recursive: true });
    await writeFile(path.join(where, exe), "");
    await chmod(path.join(where, exe), 0o755);
    return path.join(where, exe);
  };
  before(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "canonkit-bp-"));
  });
  after(async () => {
    await rm(dir, { recursive: true, force: true });
  });
  const find = (dirs, root) => trustedBin("gh", { root, env: { PATH: dirs.join(path.delimiter) }, windowsRoots: [] });

  test("skips the project, node_modules and relative entries", async () => {
    const root = path.join(dir, "project");
    await put(path.join(root, "bin"));
    await put(path.join(root, "node_modules", ".bin"));
    await put(path.join(dir, "outside", "node_modules", ".bin"));
    const real = await put(path.join(dir, "tools"));
    const dirs = [".", path.join(root, "bin"), path.join(root, "node_modules", ".bin"), path.join(dir, "outside", "node_modules", ".bin")];
    assert.equal(find(dirs, root), null);
    assert.equal(find([...dirs, path.dirname(real)], root), real);
  });
  test("a link into the project is not run", { skip: WIN }, async () => {
    const root = path.join(dir, "linked");
    const target = await put(path.join(root, "bin"));
    await mkdir(path.join(dir, "links"), { recursive: true });
    await symlink(target, path.join(dir, "links", "gh"));
    assert.equal(find([path.join(dir, "links")], root), null);
  });
  test("a token in the origin URL appears nowhere", () => {
    for (const url of ["https://x:ghp_TOKEN@github.com/o/r.git", "https://x:ghp_TOKEN@gitlab.com/o/r.git"]) {
      const { row, calls } = check({}, url);
      assert.doesNotMatch(JSON.stringify([row, calls]), /TOKEN/);
    }
  });
  test("no repository: nothing is run and the row says why", async () => {
    const row = await branchProtectionRow({ cwd: dir, env: { PATH: "" } });
    assert.equal(row.status, "WARN");
    assert.match(row.detail, /not verified/);
  });
});

// A repository marker and fake `git`/`gh` shell scripts on a PATH set here, so
// nothing installed on this machine decides the result. POSIX only.
describe("wiring", { skip: WIN }, () => {
  let base, root, tools;
  const script = (name, body) => writeFile(path.join(tools, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  before(async () => {
    // Resolved like process.cwd(): on macOS the temp folder is behind a link.
    base = await realpath(await mkdtemp(path.join(os.tmpdir(), "canonkit-bp-wire-")));
    root = path.join(base, "project");
    tools = path.join(base, "tools");
    await mkdir(path.join(root, ".git"), { recursive: true });
    await writeFile(path.join(root, ".git", "HEAD"), "ref: refs/heads/main\n");
    await mkdir(tools);
  });
  after(async () => {
    await rm(base, { recursive: true, force: true });
  });
  const row = (env = {}) => branchProtectionRow({ cwd: root, env: { PATH: tools, ...env } });

  test("no origin remote", async () => {
    await script("git", "exit 2");
    assert.deepEqual((await row()).more, ["not read: this repository has no origin remote"]);
  });
  test("gh absent", async () => {
    await script("git", `echo ${REMOTE}`);
    assert.deepEqual((await row()).more, ["not read: gh (GitHub CLI) not found on PATH outside the project"]);
  });
  test("gh runs without GH_DEBUG and GH_FORCE_TTY, and without prompts", async () => {
    const seen = path.join(base, "gh-env");
    await script("git", `echo ${REMOTE}`);
    await script("gh", `echo "\${GH_DEBUG-unset} \${GH_FORCE_TTY-unset} \${GH_PROMPT_DISABLED-unset}" >> '${seen}'\nexit 4`);
    await row({ GH_DEBUG: "api", GH_FORCE_TTY: "1" });
    assert.equal((await readFile(seen, "utf8")).trim(), "unset unset 1");
  });
});
