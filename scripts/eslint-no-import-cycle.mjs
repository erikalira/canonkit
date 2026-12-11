/**
 * ESLint rule: a file must not import, through any chain, itself.
 *
 * Local because ESLint core has no such rule and the usual plugin brings a
 * native resolver with an install script. It follows relative specifiers in
 * `import`, `export ... from` and `require()` that run when the module loads; a
 * `require()` inside a function and a dynamic `import()` are deliberate ways to
 * defer a load and are not followed.
 */
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { Linter } from "eslint";

const linter = new Linter();
const parsed = new Map(); // file -> { mtime, targets }; the mtime keeps an editor session current.

function loadTimeSpecifiers(node, found = []) {
  if (node.type.includes("Function")) return found;
  if (/^(ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration)$/.test(node.type) && node.source) found.push(node.source);
  if (node.type === "CallExpression" && node.callee.name === "require" && node.arguments[0]?.type === "Literal") found.push(node.arguments[0]);
  for (const [key, value] of Object.entries(node)) {
    if (key === "parent") continue;
    for (const child of [value].flat()) if (typeof child?.type === "string") loadTimeSpecifiers(child, found);
  }
  return found;
}

const isFile = (file) => statSync(file, { throwIfNoEntry: false })?.isFile() ?? false;

function resolveRelative(from, specifier) {
  if (typeof specifier !== "string" || !/^\.\.?(\/|$)/.test(specifier)) return null;
  const base = path.resolve(path.dirname(from), specifier);
  const file = [base, `${base}.js`, path.join(base, "index.js")].find(isFile);
  return file && /\.[cm]?js$/.test(file) ? file : null;
}

function targetsOf(file) {
  const mtime = statSync(file).mtimeMs;
  if (parsed.get(file)?.mtime !== mtime) {
    linter.verify(readFileSync(file, "utf8"), { languageOptions: { sourceType: file.endsWith(".cjs") ? "commonjs" : "module" } });
    // A file that does not parse has no source code here; linting it reports the error.
    const ast = linter.getSourceCode()?.ast;
    const targets = ast ? loadTimeSpecifiers(ast).map((source) => resolveRelative(file, source.value)) : [];
    parsed.set(file, { mtime, targets: targets.filter(Boolean) });
  }
  return parsed.get(file).targets;
}

/** The chain of files from `start` back to `goal`, or null. */
function chainTo(start, goal, seen = new Set()) {
  if (start === goal) return [start];
  if (seen.has(start)) return null;
  seen.add(start);
  for (const next of targetsOf(start)) {
    const rest = chainTo(next, goal, seen);
    if (rest) return [start, ...rest];
  }
  return null;
}

export default {
  meta: { type: "problem", schema: [], messages: { cycle: "Import cycle: {{chain}}" } },
  create(context) {
    const file = context.filename;
    return {
      Program(program) {
        for (const source of loadTimeSpecifiers(program)) {
          const target = resolveRelative(file, source.value);
          const chain = target && chainTo(target, file);
          if (chain)
            context.report({ node: source, messageId: "cycle", data: { chain: [file, ...chain].map((f) => path.relative(context.cwd, f)).join(" -> ") } });
        }
      },
    };
  },
};
