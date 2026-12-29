# Proposal

## Why

Nothing tells a user that their default branch accepts direct pushes, force pushes or deletion. With agents that run unattended, that server-side rule is the protection the local hooks cannot give.

## What Changes

- `canonkit doctor --github` (opt-in) reads, and only reads, whether the repository's default branch requires a pull request and blocks force pushes and deletion.
- Without the flag, doctor runs no `gh` and uses no network, as today.
- Three results per rule: present, missing, **not verified**. A failure to read is never reported as missing.
- When something is missing, doctor prints what to set, and warns that the rule also applies to the user.
- canonkit never creates or changes a rule. There is no `--fix`.

## Non-goals

- Applying protection, organization rulesets management, required status checks, signed commits.
- Hosts other than github.com (GitHub Enterprise, GitLab, others): reported as not verified.
- Branches other than the default one.

## Capabilities

### New Capabilities
- `default-branch-protection-check`: opt-in, read-only report on the default branch's server-side protection.

### Modified Capabilities

## Impact

- New `bin/branch-protection.js`; `bin/doctor.js` and `bin/cli.js` (flag, usage), `bin/doctor-report.js` (an `OK` row with caveats stays visible).
- Tests with an injected command runner: no `gh`, no network.
- Docs: `README.md` doctor row, `docs/install.md`, release notes.
- Public CLI gains `--github`. Doctor's exit code contract is unchanged.
- Risk: **MEDIUM** (public CLI flag; calls an authenticated tool with repository-controlled input).
