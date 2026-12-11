/**
 * Reading files safely and editing canonkit's managed parts of them: marked
 * blocks that leave everything outside as it was, line endings kept, and copies
 * that keep a local edit.
 */
import { readFile, readdir } from "node:fs/promises";
import { existsSync, statSync, readFileSync, lstatSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { readSecurityBytes } from "./security.js";

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Files this repo owns, read as text with line endings normalized. A Windows
// checkout with core.autocrlf on hands every one of them back as CRLF, which
// made the agent frontmatter parser reject every agent ("no frontmatter").
// Normalizing at the single read boundary keeps newline handling out of the
// parsing that follows. Files this installer does not own are read raw, so it
// never reformats a user's AGENTS.md as a side effect of editing one block.
const readOwned = async (p) => (await readFile(p, "utf8")).replace(/\r\n/g, "\n");

/**
 * Replace a marked block in a target file, preserving everything outside it.
 *
 * On the first run there are no markers yet and the target may already carry a
 * hand-written copy of the section. What to replace is derived from the block's
 * own first heading rather than from a caller-supplied pattern: the block knows
 * what it is, and a caller-supplied regex is one quoting mistake away from
 * silently appending a duplicate instead of replacing.
 */
function applyBlock(original, blockText, markers) {
  const crlf = usesCrlf(original);
  const result = applyBlockLf(toLf(original), blockText, markers);
  return { ...result, text: toEol(result.text, crlf) };
}

/**
 * Line endings are the file's, not the block's. A Windows checkout (git
 * autocrlf) holds CRLF, while the blocks are LF; edited as-is, the pattern that
 * swallows the newlines around a marker leaves a stray "\r" behind and the next
 * write turns it into one more blank line, on every run. Work on LF, then
 * write back in the file's own ending.
 */
const usesCrlf = (s) => {
  const crlf = (s.match(/\r\n/g) || []).length;
  return crlf > (s.match(/\n/g) || []).length - crlf;
};
const toLf = (s) => s.replace(/\r\n/g, "\n");
const toEol = (s, crlf) => (crlf ? s.replace(/\n/g, "\r\n") : s);

function applyBlockLf(original, blockText, markers) {
  const [start, end] = markers;
  const block = blockText.trim();
  const managed = `${start}\n${block}\n${end}`;
  const marked = new RegExp(`${esc(start)}[\\s\\S]*?${esc(end)}`);

  if (marked.test(original)) {
    return { text: original.replace(marked, () => managed), action: "updated managed block in" };
  }

  let text = original;
  let action = "appended managed block to";

  const heading = /^(#+)\s+(.*)$/.exec(block.split("\n")[0].trim());
  if (heading) {
    const level = heading[1].length;
    const legacy = new RegExp(`^#{1,${level}}\\s+${esc(heading[2])}[\\s\\S]*?(?=^#{1,${level}}\\s|$(?![\\s\\S]))`, "mi");
    if (legacy.test(text)) {
      text = text.replace(legacy, "");
      action = "replaced hand-written section in";
    }
  }

  text = text.replace(/\s+$/, "");
  return { text: (text ? `${text}\n\n` : "") + managed + "\n", action };
}

async function syncBlock(blockPath, targetPath, markers, ctx, plannedText) {
  const blockText = plannedText ?? (await readOwned(blockPath));
  const original = existsSync(targetPath) ? await readFile(targetPath, "utf8") : "";
  const { text, action } = applyBlock(original, blockText, markers);

  if (text === original) {
    await ctx.manifest?.observe(targetPath);
    return ctx.log(`already current: ${targetPath}`);
  }
  await ctx.write(targetPath, text);
  ctx.log(`${action} ${targetPath}`);
}

const securityDigest = (value) => (value === null ? null : createHash("sha256").update(value).digest("hex"));
async function optionalBytes(file) {
  return readSecurityBytes(file);
}

// readFileSync on a FIFO blocks forever: look first (stat follows a symlink to a
// regular file, as readFileSync did) and treat anything else as unreadable.
function readRegularSync(file) {
  if (!statSync(file).isFile()) throw Object.assign(new Error(`${file} is not a regular file`), { code: "ENOTREG" });
  return readFileSync(file);
}

const readRegularText = (file) => readRegularSync(file).toString("utf8");

/**
 * Editing these files in place is the only workflow they ever had, so an
 * install that silently replaced a divergent copy would destroy the very
 * customization that motivated versioning them. Keep it, then overwrite.
 * A file is a name, or { from, to } when it lands under another name.
 */
async function copyKeepingLocal(ctx, fromDir, dest, files) {
  await ctx.mkdir(dest);
  for (const entry of files) {
    const [src, file] = typeof entry === "string" ? [entry, entry] : [entry.from, entry.to];
    const from = path.join(fromDir, src);
    const to = path.join(dest, file);
    await ctx.mkdir(path.dirname(to));
    if (!ctx.manifest && existsSync(to) && (await readOwned(to)) !== (await readOwned(from))) {
      await ctx.copy(to, `${to}.local.bak`);
      ctx.log(`  ${file} differed — previous copy kept as ${file}.local.bak`);
    }
    await ctx.copy(from, to);
  }
}

// Relative paths of every file below dir, sorted.
async function filesUnder(dir, prefix = "") {
  const out = [];
  for (const e of await readdir(path.join(dir, prefix), { withFileTypes: true })) {
    const rel = path.join(prefix, e.name);
    if (e.isDirectory()) out.push(...(await filesUnder(dir, rel)));
    else if (e.isFile()) out.push(rel);
  }
  return out.sort();
}

/**
 * Rewrite, add or drop one managed block in a project file the user owns, and
 * nothing else. Two blocks share a project's AGENTS.md (specialists, tools), so
 * the rules live here once: the block is rewritten where it stands, a new one is
 * appended after a blank line, a null body removes it with the blank lines
 * around it, and the file keeps its own line ending (see usesCrlf). Re-running
 * with the same body must leave the file byte-identical.
 */
function replaceProjectBlock(raw, markers, body) {
  const [start, end] = markers;
  const crlf = usesCrlf(raw);
  const original = toLf(raw);
  const inPlace = new RegExp(`${esc(start)}[\\s\\S]*?${esc(end)}`);
  const had = inPlace.test(original);

  if (body === null) {
    if (!had) return { text: raw, had };
    // What was on each side stays a separate paragraph: the blank line that
    // appending put before the block is the one that goes, not the user's.
    const m = inPlace.exec(original);
    const before = original.slice(0, m.index).replace(/\n+$/, "");
    const after = original.slice(m.index + m[0].length).replace(/^\n+/, "");
    const stripped = (before && after ? `${before}\n\n${after}` : before || after).trim();
    return { text: toEol(stripped ? `${stripped}\n` : "", crlf), had };
  }

  const managed = `${start}\n${body.trim()}\n${end}`;
  const lf = had ? original.replace(inPlace, () => managed) : (original.trim() ? `${original.replace(/\s+$/, "")}\n\n` : "") + managed + "\n";
  return { text: toEol(lf, crlf), had };
}

/** The text between a block's markers, or null when the file has no such block. */
function readProjectBlock(raw, markers) {
  const [start, end] = markers;
  const m = new RegExp(`${esc(start)}([\\s\\S]*?)${esc(end)}`).exec(toLf(raw));
  return m ? m[1] : null;
}

// The project's AGENTS.md, "" when absent. A FIFO or directory there is refused
// (code ENOTREG) rather than read: existsSync is true for both and a read of a
// FIFO blocks forever.
function readProjectAgents(project) {
  try {
    return readRegularText(path.join(project, "AGENTS.md"));
  } catch (err) {
    if (err.code === "ENOENT") {
      // stat follows links: a dangling AGENTS.md symlink also looks absent.
      // Do not let a later atomic rename replace a link the user put there.
      try {
        if (lstatSync(path.join(project, "AGENTS.md")).isSymbolicLink()) {
          throw Object.assign(new Error("AGENTS.md is a dangling symlink; canonkit did not touch it."), { code: "ENOTREG" });
        }
      } catch (linkErr) {
        if (linkErr.code !== "ENOENT") throw linkErr;
      }
      return "";
    }
    const why = err.code === "ENOTREG" ? "AGENTS.md is not a regular file" : `AGENTS.md is not a regular file or cannot be read (${err.code ?? "unknown"})`;
    throw Object.assign(new Error(`${why}; canonkit did not touch it.`), { code: "ENOTREG" });
  }
}

export {
  esc,
  readOwned,
  applyBlock,
  usesCrlf,
  toLf,
  toEol,
  syncBlock,
  securityDigest,
  optionalBytes,
  readRegularSync,
  readRegularText,
  copyKeepingLocal,
  filesUnder,
  replaceProjectBlock,
  readProjectBlock,
  readProjectAgents,
};
