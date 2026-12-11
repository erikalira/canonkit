// @ts-check
/**
 * Where things are: the package's own folders, the hook files each runtime
 * receives, the markers of canonkit's managed blocks, each harness's home and
 * settings paths, and how a path is compared or shown.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import os from "node:os";
import { realpathSync } from "node:fs";

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AGENTS_DIR = path.join(PACKAGE_ROOT, "agents");
const REFERENCE_DIR = path.join(PACKAGE_ROOT, "reference");
const HOOKS_DIR = path.join(PACKAGE_ROOT, "hooks");
// What each runtime adapter receives from hooks/, by name. An explicit list, not
// "every .js in the folder": the folder will also hold other adapters' files and
// shared code, and a stray file must not land in a runtime that does not run it.
// The claude list is exactly what 2.0 copied. Another adapter adds its own key.
// codex: the adapter, a byte-identical copy of the core it requires, and the
// {"type":"commonjs"} marker that keeps both CommonJS under a parent package
// that says "module". installCodexHooks copies it to $CODEX_HOME/canonkit/, the
// adapter first: the command wired into hooks.json names HOOK_FILES.codex[0].
// opencode: the same shape as codex, for opencodeDir()/canonkit/, copied there
// by installOpencodeHooks before the plugin that loads them.
const HOOK_FILES = {
  claude: ["canonkit-hook.js"],
  codex: ["canonkit-codex.js", "canonkit-hook.js", "package.json"],
  opencode: ["canonkit-opencode.js", "canonkit-hook.js", "package.json"],
};
// The OpenCode 2 plugin entry: an ESM file that loads ../canonkit/canonkit-opencode.js.
// Kept out of HOOK_FILES because its destination differs (opencodeDir()/plugins/,
// where OpenCode loads every file as a plugin) and it is not CommonJS.
const OPENCODE_PLUGIN = Object.freeze({ from: "opencode-plugin.mjs", to: "plugins/canonkit.js" });
const DASHBOARD_DIR = path.join(PACKAGE_ROOT, "dashboard");
const SKILLS_DIR = path.join(PACKAGE_ROOT, "skills");
const TOOLS_DIR = path.join(PACKAGE_ROOT, "tools");

const HOOK = "canonkit-hook.js";
// This package's own hook, loaded as the CommonJS module it is.
const requireHook = () => createRequire(import.meta.url)(path.join(HOOKS_DIR, HOOK));

// Two runtimes read different files, and forgetting either one is the failure
// these markers exist to prevent. Claude Code reads .claude/agents/ and
// ~/.claude/CLAUDE.md; Codex reads AGENTS.md and never looks at .claude/.
// OpenCode reads ~/.config/opencode/AGENTS.md, and ~/.claude/CLAUDE.md only
// while that file does not exist.
const ROSTER = ["<!-- agent-team-config:start -->", "<!-- agent-team-config:end -->"];
const ROUTING = ["<!-- agent-team-config:routing:start -->", "<!-- agent-team-config:routing:end -->"];
const OPENCODE = ["<!-- agent-team-config:opencode:start -->", "<!-- agent-team-config:opencode:end -->"];
const CODEX = ["<!-- agent-team-config:codex:start -->", "<!-- agent-team-config:codex:end -->"];
const PROJECT_SPECIALISTS = ["<!-- agent-team-config:specialists:start -->", "<!-- agent-team-config:specialists:end -->"];

// Codex's own home: $CODEX_HOME when set, else ~/.codex. Every user-level Codex
// path hangs off it, agents included, so setting it moves them; the
// project-scoped .codex/agents that `add` writes is relative to the project.
const codexHome = () => path.resolve(process.env.CODEX_HOME || path.join(os.homedir(), ".codex"));
const copilotHome = () => path.join(os.homedir(), ".copilot");
const claudeHome = () => {
  const override = process.env.CLAUDE_CONFIG_DIR;
  if (override && !path.isAbsolute(override)) throw new Error("CLAUDE_CONFIG_DIR must be an absolute directory");
  return path.resolve(override || path.join(os.homedir(), ".claude"));
};

// OpenCode's global config folder: $XDG_CONFIG_HOME/opencode, else
// ~/.config/opencode — on Windows too.
const opencodeDir = () => path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"), "opencode");
const opencodeAgentsDir = () => path.join(opencodeDir(), "agents");
const copilotAgentsDir = () => path.join(copilotHome(), "agents");

/** @param {string} p */
function pathKey(p) {
  // One key per file however it is reached: HOME through a symlink (macOS's /var
  // is /private/var) and the realpath'd cwd name the same settings.json, and a
  // dry run's planned bytes must stand in for both. The file may not exist yet,
  // so the nearest existing ancestor is resolved and the rest kept as is.
  let dir = path.resolve(p);
  /** @type {string[]} */
  const rest = [];
  for (;;) {
    try {
      dir = realpathSync.native(dir);
      break;
    } catch {
      const up = path.dirname(dir);
      if (up === dir) break;
      rest.unshift(path.basename(dir));
      dir = up;
    }
  }
  const key = path.join(dir, ...rest);
  return process.platform === "win32" ? key.toLowerCase() : key;
}

const slash = (/** @type {string} */ p) => p.split(path.sep).join("/");
const tilde = (/** @type {string} */ p) => {
  const home = slash(os.homedir());
  const s = slash(p);
  return s.toLowerCase().startsWith(home.toLowerCase() + "/") ? `~${s.slice(home.length)}` : s;
};

const settingsPath = () => path.join(claudeHome(), "settings.json");

const PROJECT_TOOLS = ["<!-- agent-team-config:complements:start -->", "<!-- agent-team-config:complements:end -->"];

// A PATH entry is attacker-influenced text going to a terminal.
const plain = (/** @type {string} */ p) => p.replace(/[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, "?");

export {
  PACKAGE_ROOT,
  AGENTS_DIR,
  REFERENCE_DIR,
  HOOKS_DIR,
  HOOK_FILES,
  OPENCODE_PLUGIN,
  DASHBOARD_DIR,
  SKILLS_DIR,
  TOOLS_DIR,
  HOOK,
  requireHook,
  ROSTER,
  ROUTING,
  OPENCODE,
  CODEX,
  PROJECT_SPECIALISTS,
  codexHome,
  copilotHome,
  claudeHome,
  opencodeDir,
  opencodeAgentsDir,
  copilotAgentsDir,
  pathKey,
  slash,
  tilde,
  settingsPath,
  PROJECT_TOOLS,
  plain,
};
