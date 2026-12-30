# Design

## Context

`doctor` is read-only, offline, and fails only on `FAIL` rows. This check needs `gh`, a login and the network, so it cannot be part of the default run.

## Decisions

1. **Opt-in by flag** `--github`. No stored preference.
2. **Repository** = the `origin` remote of the current project, parsed to `host/owner/repo`. Only `github.com` over HTTPS or SSH. Owner and repo must match `[A-Za-z0-9_.-]+` and not be `.` or `..`. The remote URL is repository-controlled: this check stops it from choosing where the token is sent.
3. **Running `gh`**: argument array (no shell), executable resolved from absolute PATH entries, skipping any entry inside the project or under `node_modules` (`npx` prepends `node_modules/.bin`, where a dependency could ship a `gh`); on Windows only `gh.exe`; a link that resolves into the project or `node_modules` is rejected too, as are Windows mounts under WSL (`exec.js`); `git`, used to read `origin`, is resolved the same way. The `origin` URL may hold a token and is never printed. Also: working directory = home, `GH_PROMPT_DISABLED=1`, 10 s timeout, every call `gh api --method GET --hostname github.com`. Response bodies and stderr are not printed; only a short reason is.
4. **Calls**

   | Call | Used for |
   | --- | --- |
   | `repos/{o}/{r}` | `default_branch` (never assume `main`), `permissions.admin` |
   | `repos/{o}/{r}/rules/branches/{b}?per_page=100` | active rulesets, repository and organization: `pull_request`, `non_fast_forward`, `deletion` |
   | `repos/{o}/{r}/branches/{b}` | `protected` |
   | `repos/{o}/{r}/branches/{b}/protection` | only when `protected` is true: classic `required_pull_request_reviews`, `allow_force_pushes`, `allow_deletions`, `enforce_admins` |

   `{b}` is URL-encoded.
5. **Three states per rule.** *Present* if either source shows it. *Missing* only if both sources were read and neither shows it (`protected: false` counts as classic read and empty). Anything else is *not verified*: no `gh`, not logged in, offline, timeout, 403 (permission, or a plan without the feature: private repository on a free plan), 404, unexpected shape, a full first page of rules with the rule not found. Classic protection that exists but cannot be read (non-admin) gives *not verified*, not missing.
6. **One report row**, naming `owner/repo` and the branch. `OK` only when all three are present **and known not bypassable** by the current login; `WARN` otherwise, with "missing", "bypassable" and "not verified" kept apart. Never `FAIL`. The short report names `OK` rows without their text, so this row is marked `always` and `doctor-report.js` prints it, `OK` included: its caveats qualify the `OK`. A rule that two sources provide counts as not bypassable when either one cannot be bypassed. When one source was not read in full (failed, or a full page of rules) and no provider is known to be unbypassable, the result is "bypass not verified", never "bypassable".
7. **Bypass.** Classic `enforce_admins.enabled: false` or a pull request bypass allowance, and a ruleset whose `current_user_can_bypass` (one more GET, `rulesets/{id}`) is not `never`, mean bypassable. If it cannot be read, "bypass not verified". An admin can also delete the rule, and with 0 approvals any login with write access can merge its own pull request: the row says both, so `OK` never reads as "an agent cannot merge".
7a. **Strict shapes.** A missing or wrong-typed `protected` or `enabled`, or a non-zero exit, is "not verified". Classic force push or deletion is blocked only when `enabled === false`.
8. **Advice**, printed only for missing rules: require a pull request with **0 approvals** (a solo maintainer cannot approve their own PR, so 1 would block every merge), block force pushes, restrict deletion, no bypass. Warning: direct pushes to the default branch, including the user's own hotfixes, will be refused.

## Alternatives rejected

- Network in the default doctor: breaks its offline contract.
- `gh repo view` to pick the repository: its fork and `GH_REPO` resolution can point somewhere else than `origin`.
- An apply command: needs an admin write; the user can do it in the repository settings.

## Open points to confirm while implementing

- The documentation does not say whether `protected` includes rulesets. Reading `false` as "no classic protection" is safe either way.
- The documentation read on 2026-12-29 does not list `ruleset_id` in the rules-for-branch response. If it is absent, ruleset bypass is reported as not checked.

## Rollback

Remove the flag; nothing is stored or written.
