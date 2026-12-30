# Spec Delta

## Purpose

Asks for confirmation before a shell command changes GitHub state through the GitHub CLI, without prompting on reads.

## ADDED Requirements

### Requirement: Confirm high-impact gh commands
Where the hook can ask, it SHALL ask with gate kind `gh` before: `pr merge`; `repo create|sync|delete|edit|archive|unarchive|rename|deploy-key add|delete`; `gist create`; `release create|edit|delete|delete-asset|upload`; `secret|variable set|delete`; `workflow run|enable|disable`; `ssh-key|gpg-key add`; `auth token`, `auth status --show-token`; `alias set|import`; `extension install|upgrade`; and their built-in aliases.

#### Scenario: Aliases and publishing
- **WHEN** the command is `gh secret remove X`, `gh release new v1`, `gh ext install o/x`, `gh repo create --public --source=. --push` or `gh auth token`
- **THEN** the decision is `ask` with kind `gh`

#### Scenario: Braces and quoted substitution
- **WHEN** the command is `gh api repos/${R}/rulesets/1 -X DELETE`, `gh -R ${REPO} pr merge 60`, `out="$(gh pr merge 60 --admin)"`, `gh pr --admin=true merge 60` or `gh pr merge 60 --body --help`
- **THEN** the decision is `ask` with kind `gh`

#### Scenario: Merge
- **WHEN** the command is `gh pr merge 60`, `gh -R a/b pr merge 60` or `gh pr --repo=a/b merge 60`
- **THEN** the decision is `ask` with kind `gh`

#### Scenario: Chained, wrapped and nested
- **WHEN** the command is `npm test && gh pr merge 60`, `env X=1 /usr/bin/gh pr merge 60`, `bash -c 'gh pr merge 60 --admin'` or `bash -lc "true; gh repo delete a/b --yes"`
- **THEN** the decision is `ask` with kind `gh`

### Requirement: Confirm gh api calls that can write
The hook SHALL ask when a non-GraphQL `gh api` call has an effective method other than GET or HEAD, where the method is the last `-X/--method` value, or POST when any field or input flag is present, or GET otherwise.

#### Scenario: Method forms
- **WHEN** the command uses `-X DELETE`, `-XDELETE`, `-X=DELETE`, `--method DELETE`, `--method=delete` or `-iXDELETE`
- **THEN** the decision is `ask`

#### Scenario: Implicit POST
- **WHEN** the command has `-f`, `-F`, `--raw-field`, `--field` or `--input`, separate or pasted, and no method
- **THEN** the decision is `ask`

#### Scenario: Unquoted placeholders
- **WHEN** the command is `gh api repos/{owner}/{repo}/issues -f title=x`
- **THEN** the decision is `ask`

#### Scenario: GET with parameters
- **WHEN** the command is `gh api -X GET search/issues -f q=repo:a/b`
- **THEN** the hook makes no `gh` decision

### Requirement: GraphQL reads pass, everything else asks
For the GraphQL endpoint the hook SHALL allow only a call whose inline query is visibly a read operation, and SHALL ask for a mutation and for any query it cannot read.

#### Scenario: Inline read
- **WHEN** the command is `gh api graphql -f query='query { viewer { login } }'`, or a query with `$` variables inside the document
- **THEN** the hook makes no `gh` decision

#### Scenario: Mutation
- **WHEN** the inline query contains a `mutation` operation, alone or after a query operation
- **THEN** the decision is `ask`

#### Scenario: Unreadable query
- **WHEN** the query comes from `-F query=@q.graphql`, `-f query="$Q"` or `-f query="$(cat q)"`, is missing, holds a backslash or an undeclared `$name`, any `--input` is present, or the endpoint has a `?` query string
- **THEN** the decision is `ask`

#### Scenario: Several query fields
- **WHEN** one `query` field is a read and another is a mutation
- **THEN** the decision is `ask`

### Requirement: Reads never ask
The hook MUST NOT make a `gh` decision for read commands or for text that only mentions a gated command.

#### Scenario: Read commands
- **WHEN** the command is `gh pr view 60`, `gh pr list`, `gh pr checks`, `gh pr diff`, `gh run view 1 --log`, `gh run list`, `gh release view`, `gh secret list`, `gh api repos/a/b` or `gh pr merge --help`
- **THEN** the hook makes no `gh` decision

#### Scenario: Mentions
- **WHEN** the command is `grep -r "gh pr merge" docs` or `echo 'gh repo delete'`
- **THEN** the hook makes no `gh` decision

### Requirement: Harness coverage is stated
Each adapter SHALL declare a mode for kind `gh`: `enforce` for Claude Code, `text` for Codex and OpenCode. The documentation SHALL say Copilot has no hook and that the gate is not a security boundary.

#### Scenario: Codex
- **WHEN** the Codex adapter evaluates `gh pr merge 60`
- **THEN** it writes no output

### Requirement: Existing gates keep precedence
Every existing deny and every other ask SHALL be evaluated before the `gh` ask.

#### Scenario: High-risk write in the same command
- **WHEN** a command writes a migration file and also runs `gh pr merge 1`
- **THEN** the `high-risk-surface` decision is returned and logged

#### Scenario: Deny in the same command
- **WHEN** the command is `git commit --no-verify -m x && gh pr merge 60`
- **THEN** the decision is `deny` with kind `git-bypass`
