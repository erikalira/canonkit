/**
 * The agent sources (agents/<name>.md): parsing them, and rendering each one in
 * the format every harness loads.
 */
import { readdir } from "node:fs/promises";
import path from "node:path";
import { AGENTS_DIR, REFERENCE_DIR } from "./paths.js";
import { readOwned } from "./managed-files.js";
import { accessProblem, reservedKeyOf, claudeRestriction } from "./agent-access.js";
import { resolve as resolveChoice, HONORED_FIELDS } from "./model-config.js";

/* ------------------------------------------------------------------ agents */

/**
 * Parse the frontmatter of every agent file. `tier` is the source of truth for
 * the core/specialist split; an agent without a valid one is a hard error
 * rather than a silent default, because either default is wrong: treating it as
 * core installs it everywhere, treating it as a specialist hides it.
 */
async function readAgents() {
  const files = (await readdir(AGENTS_DIR)).filter((f) => f.endsWith(".md")).sort();
  const agents = [];

  for (const file of files) {
    agents.push(parseAgent(file, await readOwned(path.join(AGENTS_DIR, file))));
  }

  if (!agents.length) throw new Error(`No agents found in ${AGENTS_DIR}`);
  return agents;
}

const AUTHORITIES = ["veto", "blocks", "none"];
// How demanding an agent's normal work is, in words no vendor owns. The person
// maps each level to a model and effort per harness (`canonkit models setup`).
const NEEDS = ["light", "standard", "deep"];

/**
 * Parse one agent file (already newline-normalized). A specialist must declare
 * `authority` (veto | blocks | none): the project block states it per agent, and
 * a default would be a guess about who can stop a change. Core agents are not
 * required to declare it — theirs lives in the roster table in
 * reference/agents-block.md — but a value, if present, is carried through.
 */
function parseAgent(file, text) {
  const name = path.basename(file, ".md");
  const end = text.indexOf("\n---", 4);
  if (!text.startsWith("---\n") || end === -1) {
    throw new Error(`agents/${file}: no frontmatter`);
  }

  const front = {};
  for (const line of text.slice(4, end).split("\n")) {
    const m = /^([a-z]+):\s*(.*)$/.exec(line);
    if (m) front[m[1]] = m[2].trim().replace(/^"(.*)"$/, "$1");
  }

  if (front.name !== name) {
    throw new Error(`agents/${file}: frontmatter name is '${front.name}' — must match the filename`);
  }
  if (front.tier !== "core" && front.tier !== "specialist") {
    throw new Error(`agents/${file}: tier is '${front.tier ?? "missing"}' — expected core or specialist`);
  }
  if (front.tier === "specialist" && !AUTHORITIES.includes(front.authority)) {
    throw new Error(`agents/${file}: authority is '${front.authority ?? "missing"}' — a specialist must declare ${AUTHORITIES.join(", ")}`);
  }
  // A vendor model label in the source is the coupling `need` replaced: Claude
  // Code acts on a `model:` field itself, so a stale one would pin a model.
  if ("model" in front) {
    throw new Error(`agents/${file}: 'model:' is no longer accepted — replace it with need: ${NEEDS.join(" | ")}`);
  }
  if (!NEEDS.includes(front.need)) {
    throw new Error(`agents/${file}: need is '${front.need ?? "missing"}' — expected ${NEEDS.join(", ")}`);
  }

  const problem = accessProblem(text.slice(4, end).split(/\r?\n/));
  if (problem) throw new Error(`agents/${file}: ${problem}`);

  return {
    name,
    tier: front.tier,
    authority: front.authority,
    need: front.need,
    access: front.access,
    description: front.description ?? "",
    // Everything after the frontmatter is the agent's actual instructions.
    // Claude Code reads the file as-is; Codex needs them as a TOML field.
    body: text.slice(end + 4).replace(/^\n+/, ""),
    // The whole file: Claude Code agents are this text with the person's
    // choices added to the frontmatter, so with none they stay byte-identical.
    source: text,
    file: path.join(AGENTS_DIR, file),
  };
}

const core = (agents) => agents.filter((a) => a.tier === "core");
const specialists = (agents) => agents.filter((a) => a.tier === "specialist");

/**
 * The one-line summary written into a project's AGENTS.md, read out of the
 * roster block rather than kept in a second list here. The trailing "Use when
 * ..." sentence is guidance for choosing an agent, not a description of
 * one, so it stays in the roster and out of the per-project entry.
 */
async function summaries() {
  const block = await readOwned(path.join(REFERENCE_DIR, "agents-block.md"));
  const out = new Map();
  for (const line of block.split("\n")) {
    const m = /^-\s+\*\*([a-z0-9-]+)\*\*\s+—\s+(.*)$/.exec(line.trim());
    if (m) out.set(m[1], m[2].replace(/\s*Use when[^.]*\.\s*$/i, "").trim());
  }
  return out;
}

/**
 * Codex reads standalone TOML files from ~/.codex/agents (personal) and
 * .codex/agents (project-scoped), and identifies an agent by its `name` field
 * rather than the filename. Until it had those, the only thing this repo could
 * tell Codex was the roster prose in AGENTS.md — which describes the team but
 * cannot spawn anyone.
 *
 * Codex model and effort are resolved from the user's and project's version-1
 * models.json choices. Unconfigured agents inherit the session settings.
 */

// CANONKIT_CODEX_MODEL pinned one model for every Codex agent. It is ignored
// now; say so once per run rather than fail an install that used to work.
let codexModelWarned = false;
function warnIgnoredCodexModel(ctx) {
  if (process.env.CANONKIT_CODEX_MODEL === undefined || codexModelWarned) return;
  codexModelWarned = true;
  ctx.log("WARN CANONKIT_CODEX_MODEL is ignored: use canonkit models setup --codex and reinstall");
}

// TOML basic strings escape these two; the multi-line literal string used for
// the body escapes nothing, which is exactly what Markdown needs.
const tomlString = (s) => `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

function codexAgent(agent, choice = {}) {
  // A literal string cannot contain its own delimiter, and there is no escape
  // for it. Failing here beats emitting a file that silently truncates the
  // agent's instructions at the first occurrence.
  if (agent.body.includes("'''")) {
    throw new Error(`agents/${agent.name}.md: body contains ''' and cannot be written as a TOML literal string`);
  }

  return `# Generated by canonkit from agents/${agent.name}.md — do not edit here.
name = ${tomlString(agent.name)}
description = ${tomlString(agent.description)}
${choice.model ? `model = ${tomlString(choice.model)}\n` : ""}${choice.effort ? `model_reasoning_effort = ${tomlString(choice.effort)}\n` : ""}developer_instructions = '''
${agent.body.replace(/\n+$/, "")}
'''
`;
}

function codexChoiceFor(agent, layers, record, ctx) {
  const choice = choiceFor(agent, "codex", layers);
  const model = record?.status === "discovered" ? record.models.find((m) => m.id === choice.model) : null;
  if (model && choice.effort && !model.efforts.includes(choice.effort)) {
    ctx.log(`WARN Codex ${agent.name}: ${choice.model} does not support effort ${choice.effort}; both settings inherit`);
    return {};
  }
  return choice;
}

/* ------------------------------------------------------------------ claude */

/** { model, effort } values (null = inherit) for one agent from the layers given. */
function choiceFor(agent, harness, layers) {
  const r = resolveChoice(agent, harness, layers);
  return { model: r.model.value, effort: r.effort.value };
}

/**
 * A Claude Code agent: the source file, with the resolved choices added to the
 * frontmatter in the fields Claude Code honors. This is the default for a
 * dispatch that passes no model or effort; a planned dispatch passes them as
 * parameters (the orchestrate skill), which is how project choices reach
 * user-level agents. Values are JSON-quoted, which is valid YAML whatever they
 * hold.
 */
function claudeAgent(agent, choice = {}) {
  const end = agent.source.indexOf("\n---", 4);
  // The restriction comes only from translating `access`: drop any harness
  // restriction key a source smuggled past validation.
  const head = agent.source
    .slice(0, end)
    .split("\n")
    .filter((l) => !reservedKeyOf(l))
    .join("\n");
  const r = claudeRestriction(agent.access);
  const restriction = r ? `\n${r.key}: ${r.value}` : "";
  const fields = HONORED_FIELDS.claude
    .filter((f) => choice[f])
    .map((f) => `\n${f}: ${JSON.stringify(choice[f])}`)
    .join("");
  return head + restriction + fields + agent.source.slice(end);
}

/* ---------------------------------------------------------------- opencode */

/**
 * OpenCode reads Markdown agents from ~/.config/opencode/agents (personal) and
 * .opencode/agents (project-scoped), named by the filename. Same format as the
 * source, but not the same frontmatter, so the file is generated rather than
 * copied or linked: a custom agent without `mode` loads as a primary agent,
 * and the source frontmatter (`need`, `tier`) is not OpenCode's.
 *
 * No model and no variant, by decision: OpenCode is run on whatever models
 * the session has, and a subagent without one uses the model of the agent
 * that invoked it. `name`, `tier` and `need` are this repo's bookkeeping.
 * The description is written JSON-quoted, which is a valid YAML string: most
 * descriptions carry a ": ", which a strict YAML parser rejects unquoted.
 */
function opencodeAgent(agent) {
  return `---
# Generated by canonkit from agents/${agent.name}.md — do not edit here.
description: ${JSON.stringify(agent.description)}
mode: subagent
---

${agent.body.replace(/\n+$/, "")}
`;
}

/**
 * Copilot custom agents use Markdown profiles with required descriptions. The
 * source declares a need level, not a Copilot model ID, so let Copilot choose the
 * active session's model instead of pinning an incompatible value.
 */
function copilotAgent(agent) {
  return `---
# Generated by canonkit from agents/${agent.name}.md — do not edit here.
name: ${agent.name}
description: ${JSON.stringify(agent.description)}
---

${agent.body.replace(/\n+$/, "")}
`;
}

export {
  readAgents,
  parseAgent,
  core,
  specialists,
  summaries,
  warnIgnoredCodexModel,
  codexAgent,
  codexChoiceFor,
  choiceFor,
  claudeAgent,
  opencodeAgent,
  copilotAgent,
};
