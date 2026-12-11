/**
 * A small lint: unused code, undeclared names, import cycles and complexity.
 * Layout belongs to Prettier. TypeScript (dashboard/src/*.tsx) is left to
 * `npm run dashboard:typecheck`.
 *
 * Complexity: the limit applies to all code, and the functions already over it
 * when the lint arrived are recorded in eslint-suppressions.json (ESLint bulk
 * suppressions, counted per file and rule), so nothing had to be rewritten. A
 * new function over the limit raises its file's count and fails. Simplify one
 * and the lint asks for `npm run lint:prune`, so the count only goes down. The
 * limit of the mechanism: an already-suppressed function can grow unnoticed.
 */
import importCycle from "./scripts/eslint-no-import-cycle.mjs";

const globals = (...names) => Object.fromEntries(names.map((name) => [name, "readonly"]));

// Listed here instead of adding a package; a missing name fails loudly.
const node = globals(
  "AbortController",
  "AbortSignal",
  "Buffer",
  "TextDecoder",
  "TextEncoder",
  "URL",
  "URLSearchParams",
  "clearImmediate",
  "clearInterval",
  "clearTimeout",
  "console",
  "fetch",
  "performance",
  "process",
  "queueMicrotask",
  "setImmediate",
  "setInterval",
  "setTimeout",
  "structuredClone",
);

export default [
  {
    ignores: ["dashboard/dist/", "graphify-out/", "out/", "test/fixtures/", ".tmp/", ".worktrees/", ".agents/", ".claude/", ".codex/", ".kilo/", ".opencode/"],
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: node },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    plugins: { local: { rules: { "no-import-cycle": importCycle } } },
    rules: {
      "no-undef": "error",
      "no-unused-vars": ["error", { caughtErrors: "none", ignoreRestSiblings: true }],
      "no-unused-private-class-members": "error",
      "no-unreachable": "error",
      "local/no-import-cycle": "error",
      complexity: ["error", 20],
    },
  },
  // The hooks and the dashboard server are CommonJS (their package.json says so).
  {
    files: ["hooks/*.js", "dashboard/*.js"],
    languageOptions: { sourceType: "commonjs", globals: globals("__dirname", "__filename") },
  },
];
