/**
 * The 0-byte placeholder files the Claude Code sandbox leaves in a project, the
 * `git-ignore-sandbox-files` command that hides them, the doctor's check for an
 * orphaned git config lock, and the safe `git` and binary resolution it shares
 * with the tools.
 */
import { realpathSync } from "node:fs";
import path from "node:path";
import { lstat, readFile } from "node:fs/promises";
import { readWindowsRoots, resolveBin, runBin, windowsOnlyHits } from "./exec.js";
import { plain } from "./paths.js";
import { toLf, replaceProjectBlock } from "./managed-files.js";
import { removeManagedBlock } from "./install-manifest.js";
import { anyNullPlaceholder, isNullDeviceStat } from "./security.js";

// On WSL a Windows program on PATH would run through interop, as Windows code
// with the project open: tool commands resolve from the Linux side only. One
// value per command, spread into every resolve and run so they cannot disagree.
const toolExec = () => ({ windowsRoots: readWindowsRoots() });

/* ------------------------------------------------- git-ignore-sandbox-files */

/**
 * Claude Code's sandbox (bubblewrap) creates 0-byte placeholder files in the
 * project root for the paths it write-protects. They show up as untracked and
 * can be committed by accident. `canonkit git-ignore-sandbox-files` is an opt-in that
 * lists the ones it actually sees, in a managed block of the repository's own
 * .git/info/exclude: never the committed .gitignore, never a Claude setting,
 * never core.excludesFile or a global ignore. It reduces noise in git status;
 * it protects nothing. A name that can become a real directory gets a
 * `!/dir/` pair, so a real directory stays visible.
 */
const SANDBOX_MARKERS = ["# canonkit:sandbox-placeholders:start", "# canonkit:sandbox-placeholders:end"];
const SANDBOX_PLACEHOLDERS = [
  { name: ".bash_profile" },
  { name: ".bashrc" },
  { name: ".gitconfig" },
  { name: ".gitmodules" },
  { name: ".idea", dir: true },
  { name: ".mcp.json" },
  { name: ".profile" },
  { name: ".ripgreprc" },
  { name: ".zprofile" },
  { name: ".zshrc" },
  { name: ".claude/agents", dir: true },
  { name: ".claude/commands", dir: true },
  { name: ".claude/hooks", dir: true },
  { name: ".claude/launch.json" },
  { name: ".claude/loop.md" },
  { name: ".claude/output-styles", dir: true },
  { name: ".claude/routines", dir: true },
  { name: ".claude/scheduled_tasks.json" },
  { name: ".claude/settings.local.json" },
  { name: ".claude/workflows", dir: true },
];

/**
 * git run from the validated root with the safe binary. Every GIT_* variable is
 * dropped (any case: Windows has `Git_Dir`), and a repository-local
 * core.fsmonitor / hooksPath is switched off on every call: ls-files and
 * check-ignore would otherwise run code the repository's own config names.
 * `keepHooksPath` omits only the hooksPath override, for the caller that must
 * read the repository's real core.hooksPath (the graphify hooks preflight);
 * fsmonitor stays off and the environment stays filtered.
 */
function sandboxGit(
  project,
  { keepHooksPath = false, windowsRoots = readWindowsRoots(), resolve = resolveBin, run = runBin, env: sourceEnv = process.env } = {},
) {
  const exec = { windowsRoots };
  const git = resolve("git", { cwd: project, ...exec });
  if (!git) return null;
  const env = Object.fromEntries(Object.entries(sourceEnv).filter(([k]) => !k.toUpperCase().startsWith("GIT_")));
  const config = ["-c", "core.fsmonitor=false", ...(keepHooksPath ? [] : ["-c", "core.hooksPath=/dev/null"])];
  return (args) => run(git, [...config, ...args], { cwd: project, capture: true, timeout: 30 * 1000, env, ...exec });
}

/**
 * Where the exclude file is, or why it cannot be used. `skip` is a reason that
 * is not an error (not the repository root, no repository): nothing is written
 * and the command still succeeds. `refuse` is a path that is not what git
 * reports as a plain file under a plain info/ directory.
 */
async function sandboxExcludeTarget(project, gitRun) {
  const top = gitRun(["rev-parse", "--show-toplevel"]);
  if (top.status !== 0) return { skip: `${plain(project)} is not inside a git work tree (no repository, or a bare one); nothing was written.` };
  const same = process.platform === "win32" ? (a, b) => a.toLowerCase() === b.toLowerCase() : (a, b) => a === b;
  const root = realpathSync.native(path.resolve(top.stdout.trim()));
  if (!same(root, project)) return { skip: `Run this from the repository root (${plain(root)}); nothing was written.` };
  const gp = gitRun(["rev-parse", "--git-path", "info/exclude"]);
  if (gp.status !== 0 || !gp.stdout.trim())
    return { refuse: `git rev-parse --git-path info/exclude failed: ${plain(gp.stderr.trim() || gp.error || "no output")}` };
  const reported = path.resolve(project, gp.stdout.trim());
  if (path.basename(reported) !== "exclude" || path.basename(path.dirname(reported)) !== "info")
    return { refuse: `git reported an unexpected exclude path (${plain(reported)}); nothing was written.` };
  let gitDir;
  try {
    gitDir = realpathSync.native(path.dirname(path.dirname(reported)));
  } catch {
    return { refuse: `The git directory for ${plain(reported)} is not readable; nothing was written.` };
  }
  const info = path.join(gitDir, "info");
  const file = path.join(info, "exclude");
  for (const [p, want] of [
    [info, "directory"],
    [file, "file"],
  ]) {
    let st;
    try {
      st = await lstat(p);
    } catch (err) {
      if (err.code === "ENOENT") continue;
      throw err;
    }
    if (st.isSymbolicLink() || !(want === "directory" ? st.isDirectory() : st.isFile())) {
      return { refuse: `${plain(p)} is a symbolic link or not a regular ${want}; canonkit does not write through it. Nothing was written.` };
    }
  }
  // A linked worktree's git dir differs from the common dir that holds info/exclude;
  // a submodule has a .git file too but its git dir is its own.
  let where = "";
  try {
    if (!(await lstat(path.join(project, ".git"))).isDirectory()) {
      const dirs = gitRun(["rev-parse", "--git-dir", "--git-common-dir"])
        .stdout.split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      const [own, common] = dirs.map((d) => realpathSync.native(path.resolve(project, d)));
      where = dirs.length === 2 && own !== common ? "worktree" : "submodule";
    }
  } catch {
    /* reported by git already */
  }
  return { file, where };
}

/**
 * The candidates present now: a regular file (lstat, so never a symlink or a
 * directory) of size 0, under a real directory, that git does not track.
 * Content never qualifies a name, and neither does "some 0-byte file".
 */
async function observeSandboxPlaceholders(project, gitRun) {
  const found = [];
  for (const c of SANDBOX_PLACEHOLDERS) {
    const parts = c.name.split("/");
    try {
      if (parts.length > 1 && !(await lstat(path.join(project, parts[0]))).isDirectory()) continue;
      const st = await lstat(path.join(project, ...parts));
      if (!st.isFile() || st.size !== 0) continue;
    } catch {
      continue;
    }
    const tracked = gitRun(["ls-files", "--", c.name]);
    if (tracked.status !== 0) throw new Error(`git ls-files failed: ${plain(tracked.stderr.trim() || tracked.error || "")}`);
    if (!tracked.stdout.trim()) found.push(c);
  }
  return found;
}

const sandboxLines = (c) => (c.dir ? [`/${c.name}`, `!/${c.name}/`] : [`/${c.name}`]);

/** Names a line of the file addresses, whatever its form: `x`, `/x`, `!/x`, `/x/`. */
function addressedNames(text) {
  const out = new Set();
  for (const raw of toLf(text).split("\n")) {
    const line = raw.replace(/\s+$/, "");
    if (!line || line.startsWith("#")) continue;
    out.add(line.replace(/^!/, "").replace(/^\//, "").replace(/\/$/, ""));
  }
  return out;
}

/** The file's text with the block, and the block itself, or an error when the markers are not a clean pair. */
function splitSandboxBlock(raw) {
  try {
    const { bytes, block } = removeManagedBlock(Buffer.from(raw ?? ""), SANDBOX_MARKERS);
    return { outside: bytes.toString("utf8"), block: block === null ? null : toLf(block.toString("utf8")) };
  } catch {
    return { broken: true };
  }
}

/** Remove exactly the block, its line ending, and the one blank line appending put before it. */
function dropSandboxBlock(raw) {
  const [start, end] = SANDBOX_MARKERS;
  const s = raw.indexOf(start);
  const e = raw.indexOf(end) + end.length;
  let before = raw.slice(0, s);
  let after = raw.slice(e).replace(/^\r?\n/, "");
  if (!after && /\r?\n\r?\n$/.test(before)) before = before.replace(/\r?\n$/, "");
  return before + after;
}

async function readExclude(file) {
  try {
    return await readFile(file, "utf8");
  } catch (err) {
    if (err.code === "ENOENT") return null;
    throw err;
  }
}

async function gitIgnoreSandboxFiles(ctx, { remove = false } = {}) {
  const project = realpathSync.native(process.cwd());
  const gitRun = sandboxGit(project);
  if (!gitRun) {
    const windows = windowsOnlyHits("git", { cwd: project, ...toolExec() });
    ctx.log(
      `git is not on PATH${windows.length ? " (a Windows copy is available, but is not run through WSL interop)" : " (or only inside the project)"}; nothing was written.`,
    );
    return 0;
  }
  const target = await sandboxExcludeTarget(project, gitRun);
  if (target.skip) {
    ctx.log(target.skip);
    return 0;
  }
  if (target.refuse) {
    console.error(target.refuse);
    return 1;
  }
  const { file, where } = target;
  const raw = await readExclude(file);
  const parts = splitSandboxBlock(raw);
  if (parts.broken) {
    console.error(
      `The canonkit sandbox-placeholders markers in ${plain(file)} are missing one end, duplicated or altered; nothing was changed. Fix or delete those marker lines by hand.`,
    );
    return 1;
  }
  if (!remove && (await anyNullPlaceholder(SANDBOX_PLACEHOLDERS.map((c) => path.join(project, ...c.name.split("/")))))) {
    console.error(
      "Inside the Claude Code sandbox, git-ignore-sandbox-files changed nothing and left any existing block as it is. Run it from your own terminal; --remove still works here.",
    );
    return 0;
  }
  ctx.log(
    `Exclude file: ${plain(file)}${where === "worktree" ? " (shared by the main repository and its worktrees)" : where === "submodule" ? " (this submodule's own exclude file)" : ""}`,
  );

  if (remove) {
    if (parts.block === null) {
      ctx.log("No sandbox-placeholders block there; nothing to remove.");
      return 0;
    }
    await ctx.writeAtomic(file, dropSandboxBlock(raw));
    ctx.log(`${ctx.dryRun ? "Would remove" : "Removed"} the sandbox-placeholders block (only the lines between its markers).`);
    return 0;
  }

  const observed = await observeSandboxPlaceholders(project, gitRun);
  const outside = addressedNames(parts.outside);
  const mine = observed.filter((c) => !outside.has(c.name));
  const skipped = observed.filter((c) => outside.has(c.name)).map((c) => c.name);

  let body = null;
  if (mine.length) {
    body = [
      "# 0-byte placeholders left by the Claude Code sandbox; reduces noise in git status.",
      "# Managed by canonkit git-ignore-sandbox-files (re-run it to reconcile, or use --remove).",
      ...mine.flatMap(sandboxLines),
    ].join("\n");
  }
  let text;
  if (body === null) text = parts.block === null ? (raw ?? "") : dropSandboxBlock(raw);
  else text = replaceProjectBlock(raw ?? "", SANDBOX_MARKERS, body).text;

  if (skipped.length) ctx.log(`Skipped, already addressed by a line outside the block (yours win): ${skipped.join(", ")}`);
  if (mine.length) ctx.log(`Hiding ${mine.length} placeholder${mine.length === 1 ? "" : "s"}: ${mine.map((c) => c.name).join(", ")}`);
  else if (skipped.length)
    ctx.log(
      `All ${skipped.length} placeholder${skipped.length === 1 ? "" : "s"} found ${skipped.length === 1 ? "is" : "are"} already addressed by your own exclude lines; nothing to add.`,
    );
  else ctx.log("No 0-byte untracked sandbox placeholders to hide.");
  if (observed.length)
    ctx.log(
      'The files stay on disk by design: the sandbox recreates them, so deleting them does not stick. To hide them in your editor too, see "Sandbox placeholders, per clone" in canonkit\'s docs/install.md.',
    );
  if (text === (raw ?? "")) ctx.log("already current: exclude file");
  else {
    await ctx.writeAtomic(file, text);
    ctx.log(
      mine.length
        ? `${ctx.dryRun ? "Would write" : "Wrote"} the sandbox-placeholders block.`
        : `${ctx.dryRun ? "Would remove" : "Removed"} the sandbox-placeholders block: nothing left to hide.`,
    );
  }
  ctx.log("Note: this only hides these paths from git status, by path; it reduces noise and protects nothing. Files git already tracks stay tracked.");
  ctx.log(
    "If you later put real content in one of the file names (.mcp.json, .claude/settings.local.json, ...), it stays hidden until you run `canonkit git-ignore-sandbox-files` again (reconcile) or `canonkit git-ignore-sandbox-files --remove`.",
  );
  return 0;
}

/**
 * Doctor, read-only: placeholders present and not excluded, and names the block
 * hides that now hold content. Decided from the disk; nothing found, no row.
 */
async function sandboxPlaceholderDiagnosis() {
  const rows = [];
  try {
    const project = realpathSync.native(process.cwd());
    const gitRun = sandboxGit(project);
    if (!gitRun) return rows;
    const target = await sandboxExcludeTarget(project, gitRun);
    if (!target.file) return rows;
    const observed = await observeSandboxPlaceholders(project, gitRun);
    if (observed.length) {
      const ignored = gitRun(["check-ignore", "--", ...observed.map((c) => c.name)]);
      const hidden = new Set(
        ignored.status === 0
          ? ignored.stdout
              .split("\n")
              .map((l) => l.trim())
              .filter(Boolean)
          : [],
      );
      const open = observed.filter((c) => !hidden.has(c.name)).map((c) => c.name);
      if (open.length)
        rows.push({
          status: "WARN",
          check: "sandbox placeholders",
          detail: `0-byte untracked files the Claude Code sandbox leaves show in git status and can be committed by accident (${open.join(", ")}); to hide them from git status here, run: canonkit git-ignore-sandbox-files`,
          more: [],
          scope: "project",
        });
    }
    const { block } = splitSandboxBlock(await readExclude(target.file));
    if (block) {
      const listed = new Set(addressedNames(block));
      const withContent = [];
      for (const c of SANDBOX_PLACEHOLDERS.filter((x) => listed.has(x.name))) {
        let st;
        try {
          st = await lstat(path.join(project, ...c.name.split("/")));
        } catch {
          continue;
        }
        // Inside the sandbox the file reads as /dev/null (1:3): still a placeholder, not content.
        if (isNullDeviceStat(st)) continue;
        // Still a placeholder only as a 0-byte regular file (or, for the names that can be one, a real directory).
        const placeholder = (st.isFile() && st.size === 0) || (c.dir && st.isDirectory());
        if (st.isSymbolicLink() || !placeholder) withContent.push(c.name);
      }
      if (withContent.length)
        rows.push({
          status: "WARN",
          check: "sandbox placeholders",
          detail: `hidden from git status by canonkit's block in ${plain(target.file)} but now have content or are no longer an empty file: ${withContent.join(", ")}; re-run canonkit git-ignore-sandbox-files to reconcile, or canonkit git-ignore-sandbox-files --remove`,
          more: [],
          scope: "project",
        });
    }
  } catch {
    /* a read-only check never fails doctor */
  }
  return rows;
}

/* --------------------------------------------------- orphaned git config lock */

// Paths under .git that Claude Code's sandbox write-protects (observed in 2.1.322).
// A session that does not exit cleanly leaves the empty read-only file behind, and
// git then treats it as a held lock. An exclude rule cannot help with that.
const GIT_CONFIG_LOCKS = ["config.lock", "config.worktree.lock"];

/** A POSIX shell word: the path in the message is meant to be copied into one. */
const shellWord = (text) => `'${text.replaceAll("'", "'\\''")}'`;

/**
 * Doctor, read-only: an empty config lock without owner write permission, in the
 * git dir or the common dir. A lock git is writing is writable, and inside a live
 * sandbox the path is a character device; neither is reported.
 */
async function gitConfigLockDiagnosis({ cwd = process.cwd(), lstat: stat = lstat } = {}) {
  const rows = [];
  try {
    const project = realpathSync.native(cwd);
    const gitRun = sandboxGit(project);
    if (!gitRun) return rows;
    const found = gitRun(["rev-parse", "--absolute-git-dir", "--git-common-dir"]);
    if (found.status !== 0) return rows;
    const dirs = new Set(
      found.stdout
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .map((d) => realpathSync.native(path.resolve(project, d))),
    );
    for (const file of [...dirs].flatMap((d) => GIT_CONFIG_LOCKS.map((name) => path.join(d, name)))) {
      let st;
      try {
        st = await stat(file);
      } catch {
        continue;
      }
      if (!st.isFile() || st.size !== 0 || st.mode & 0o200) continue;
      rows.push({
        status: "WARN",
        check: "git config lock",
        detail: `${plain(file)} is an empty read-only file, probably left by the Claude Code sandbox; git cannot change this repository's config while it exists. Close the Claude Code sessions open in this repository, then delete it from your own terminal: rm ${shellWord(plain(file))}`,
        more: [],
        scope: "project",
      });
    }
  } catch {
    /* a read-only check never fails doctor */
  }
  return rows;
}

export { toolExec, sandboxGit, gitIgnoreSandboxFiles, sandboxPlaceholderDiagnosis, gitConfigLockDiagnosis };
