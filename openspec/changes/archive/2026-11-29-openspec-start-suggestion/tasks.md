# Tasks

## 1. Rule

- [x] 1.1 Add the start rule to "OpenSpec change lifecycle" in `skills/orchestrate/SKILL.md` and keep step 1 consistent. Verify by reading the section and grepping for step-number references (none exist).
- [x] 1.2 Point at it from the `tools/openspec.md` body, keeping "orchestrate skill's OpenSpec change lifecycle". Verify with `node --test test/e2e/cli-tools.test.js`.
- [x] 1.3 Add one sentence to the OpenSpec paragraph of `docs/tools.md`.

## 2. Eval

- [x] 2.1 Add the `openspec-start-suggestion` case to `evals/routing-cases.json` and its good/bad pair to `test/eval.test.js`. Verify with `node --test test/eval.test.js`.

## 3. Close

- [x] 3.1 Run `openspec validate openspec-start-suggestion --strict` and `npm run validate`.
- [x] 3.2 Regenerate the repository's `AGENTS.md` Project tools block (lead, at close-out).
