/**
 * The `gh` gate (openspec/changes/gate-gh-mutations): which GitHub CLI commands
 * ask before they run. Hermetic: evaluate() is called with the command as data,
 * so `gh` is never started and nothing uses the network.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { evaluate } = createRequire(import.meta.url)(path.join(REPO, "hooks", "canonkit-hook.js"));

const run = (command, tool = "Bash", env = {}) =>
  evaluate({ event: "PreToolUse", tool, toolInput: { command }, cwd: "", session: "GH" }, { logDir: null, home: null, ...env });

const asks = (commands, tool) => {
  for (const command of commands) {
    test(`ask: ${JSON.stringify(command)}`, () => {
      const r = run(command, tool);
      assert.deepEqual([r.decision, r.kind], ["ask", "gh"]);
      assert.deepEqual(
        r.logs.map((l) => [l.record.event, l.record.kind]),
        [["gate", "gh"]],
      );
    });
  }
};
const passes = (commands, tool) => {
  for (const command of commands) {
    test(`pass: ${JSON.stringify(command)}`, () => {
      const r = run(command, tool);
      assert.deepEqual([r.decision, r.kind, r.logs], ["allow", null, []]);
    });
  }
};

describe("high-impact commands", () => {
  asks([
    "gh pr merge 60",
    "gh -R a/b pr merge 60",
    "gh pr --repo=a/b merge 60",
    "gh pr --repo a/b merge 60",
    "gh -Ra/b pr merge 60",
    "gh pr --admin=true merge 60",
    "gh pr merge 60 --body --help",
    "gh pr merge 60 -b --help",
    "gh pr merge 60 --help --help=false",
    "gh pr merge 60 --help=false",
    "gh pr merge -- --help",
    "gh pr merge 60 > --help",
    "2>/dev/null gh pr merge 60",
    "gh repo create --public --source=. --push",
    "gh repo new x",
    "gh repo sync a/b --force",
    "gh repo delete a/b --yes",
    "gh repo edit --visibility public",
    "gh repo archive a/b",
    "gh repo unarchive a/b",
    "gh repo rename y",
    "gh repo deploy-key add key.pub",
    "gh repo deploy-key delete 1",
    "gh gist create f",
    "gh gist new f",
    "gh release create v1",
    "gh release new v1",
    "gh release edit v1 --draft=false",
    "gh release delete v1",
    "gh release delete-asset v1 a",
    "gh release upload v1 a",
    "gh secret set X",
    "gh secret delete X",
    "gh secret remove X",
    "gh variable set X",
    "gh variable remove X",
    "gh workflow run ci.yml",
    "gh workflow enable ci.yml",
    "gh workflow disable ci.yml",
    "gh ssh-key add k.pub",
    "gh gpg-key add k.asc",
    "gh auth token",
    "gh auth status --show-token",
    "gh auth status -t",
    "gh alias set m 'pr merge'",
    "gh alias import a.yml",
    "gh extension install o/x",
    "gh ext install o/x",
    "gh extensions upgrade --all",
  ]);
});

describe("chained, wrapped and nested", () => {
  asks([
    "npm test && gh pr merge 60",
    "env X=1 /usr/bin/gh pr merge 60",
    "X=1 timeout 10 gh pr merge 60",
    "sudo -u bob gh.exe pr merge 60",
    "{ gh pr merge 60; }",
    "if true; then gh pr merge 60; fi",
    "bash -c 'gh pr merge 60 --admin'",
    'bash -lc "true; gh repo delete a/b --yes"',
    "sh -ec 'gh pr merge 1'",
    "zsh -o pipefail -c 'gh pr merge 1'",
    "bash -c -e 'gh pr merge 1'",
    "/bin/bash -c \"sh -c 'gh pr merge 1'\"",
    "eval 'gh pr merge 1'",
    'eval gh pr "merge 1"',
    'pwsh -Command "gh pr merge 1"',
    'out="$(gh pr merge 60 --admin)"',
    'echo "it\'s $(gh pr merge 1)"',
    'echo "`gh pr merge 1`"',
    "echo `gh pr merge 1`",
    'echo "$(echo "$(gh pr merge 1)")"',
    "gh -R ${REPO} pr merge 60",
    "gh -R $(cat repo.txt) pr merge 60",
  ]);
  asks(
    [
      "& gh pr merge 1",
      '& "C:\\Program Files\\GitHub CLI\\gh.exe" pr merge 1',
      "if ($x) {gh repo delete}",
      "if ($x) { 1 } else{gh repo delete a/b}",
      "1 | ForEach-Object{gh pr merge 1}",
      "1..2 | ForEach-Object {gh pr merge $_}",
      '$o = "$(gh pr merge 1)"',
      'powershell -c "gh pr merge 1"',
      "gh api repos/{owner}/{repo}/rulesets/1 -X DELETE",
      "gh api repos/a/b/rulesets/${id} -X DELETE",
      "gh secret remove X",
      "$o = gh pr merge 1",
      "$o=gh pr merge 1",
    ],
    "PowerShell",
  );
  asks(["GH_TOKEN=$(cat t) gh pr merge 1", "env A=$(date) B=1 gh pr merge 1"]);
  test("substitutions nested past the depth bound ask", () => {
    let command = "gh pr view";
    for (let i = 0; i < 8; i++) command = `echo "$(${command})"`;
    assert.equal(run(command).kind, "gh");
  });
});

describe("heredocs: an unquoted delimiter runs the body's substitutions", () => {
  asks([
    "cat <<EOF\n$(gh pr merge 60 --squash)\nEOF",
    "cat <<-EOF\n\t$(gh pr merge 1)\n\tEOF",
    "cat <<EOF\n`gh pr merge 1`\nEOF",
    "cat <<EOF\n'$(gh pr merge 1)'\nEOF",
    'cat <<EOF\n"\n# $(gh pr merge 1)\nEOF',
    "cat <<EOF\n\\\\$(gh pr merge 1)\nEOF",
    "cat <<EOF\r\n$(gh pr merge 1)\r\nEOF\r\n",
    "cat <<EOF\n$(echo ')' && gh pr merge 1)\nEOF",
    "cat <<EOF\n$(cat <<X\n$(gh pr merge 1)\nX\n)\nEOF",
    "cat <<A <<'B'\n$(gh pr merge 1)\nA\nx\nB",
    "cat <<'A' <<B\nx\nA\n$(gh pr merge 1)\nB",
    "cat <<'EOF'\nx\nEOF\ngh pr merge 1",
    'gh pr create --body "$(cat <<EOF\n$(gh pr merge 1)\nEOF\n)"',
    "x=$(cat <<EOF\n$(gh pr merge 1)\nEOF)",
    "x=$(cat <<'EOF'\ny\nEOF) && gh pr merge 1",
    "bash -c 'cat <<EOF\n$(gh pr merge 1)\nEOF'",
    // `<<` that starts no heredoc hides nothing after it
    "echo '<<EOF'\ngh pr merge 1\nEOF",
    'echo "<<EOF"\n$(gh pr merge 1)\nEOF',
    "ls # <<EOF\ngh pr merge 1\nEOF",
    "echo $((1<<n))\ngh pr merge 1\nn",
    "((x <<= n))\ngh pr merge 1\nn",
    "cat <<< EOF\ngh pr merge 1\nEOF",
    'cat <<< "$(gh pr merge 1)"',
    // a body line is not the terminator unless it matches exactly
    "cat <<EOF\n  EOF\n'$(gh pr merge 1)'\nEOF",
    "cat <<EOF\nx \\\nEOF\n'$(gh pr merge 1)'\nEOF",
    "cat <<'EOF'\nx \\\nEOF\ngh pr merge 1",
    // unterminated: bash still expands the body
    "cat <<EOF\n'$(gh pr merge 1)'",
  ]);
  passes([
    "cat <<EOF\ngh pr merge 1\nEOF",
    "cat <<EOF\n\\$(gh pr merge 1) \\`gh pr merge 1\\`\nEOF",
    "cat <<EOF\n$(date) gh pr merge 1\nEOF",
    "cat <<'EOF'\n`gh pr merge 1`\nEOF",
    'cat <<"EOF"\n$(gh pr merge 1)\nEOF',
    "cat <<\\EOF\n$(gh pr merge 1)\nEOF",
    "cat <<-'EOF'\n\t$(gh pr merge 1)\n\tEOF",
    "cat <<'A' <<'B'\n$(gh pr merge 1)\nA\n$(gh pr merge 2)\nB",
    "gh pr create --body \"$(cat <<'EOF'\nfix: run `gh pr merge` and $(gh repo delete) isn't run\ngh pr merge 1\nEOF\n)\"",
    "git log -1 && x=$(cat <<'EOF'\n$(gh pr merge 1)\nEOF)",
  ]);
  test("a commit message in a quoted heredoc asks for git only, not gh", () => {
    const r = run("git commit -m \"$(cat <<'EOF'\ngh pr merge 1 and `gh repo delete`\n$(gh pr merge 2)\nEOF\n)\"");
    assert.equal(r.kind, "git");
    assert.doesNotMatch(r.reason, /GitHub/);
  });
});

describe("gh api method", () => {
  asks([
    "gh api -X DELETE repos/a/b/rulesets/1",
    "gh api repos/a/b -XDELETE",
    "gh api repos/a/b -X=DELETE",
    "gh api repos/a/b --method DELETE",
    "gh api repos/a/b --method=delete",
    "gh api -iXDELETE repos/a/b",
    "gh -XDELETE api repos/a/b",
    "gh api repos/a/b -X GET -X PATCH",
    "gh api repos/a/b -f a=b",
    "gh api repos/a/b -fa=b",
    "gh api repos/a/b -if a=b",
    "gh api repos/a/b -F a=b",
    "gh api repos/a/b --raw-field a=b",
    "gh api repos/a/b --field=a=b",
    "gh api repos/a/b --input body.json",
    "gh api repos/a/b --input=-",
    "gh api repos/{owner}/{repo}/issues -f title=x",
    "gh api repos/${R}/rulesets/1 -X DELETE",
    "xargs -I{} gh api repos/{} -X DELETE",
    "xargs -I {} gh api repos/{} -X DELETE",
    "gh api repos/a/b -H 'Accept: x' -X PUT",
  ]);
  passes([
    "gh api repos/a/b",
    "gh api -X GET search/issues -f q=repo:a/b",
    "gh api repos/a/b -X HEAD",
    "gh api repos/a/b --method=get -F per_page=100",
    "gh api repos/{owner}/{repo}",
    "gh api repos/a/b --jq '.default_branch'",
    "gh api repos/a/b -q -f",
    "gh api repos/a/b -- -XDELETE",
    "gh api repos/a/b --paginate --slurp",
  ]);
});

describe("GraphQL", () => {
  passes([
    "gh api graphql -f query='query { viewer { login } }'",
    "gh api graphql -f query='{ viewer { login } }'",
    "gh api graphql -F owner=a -f query='query($owner: String!) { user(login: $owner) { id } }'",
    "gh api /graphql --raw-field=query='query { viewer { login } }'",
    "gh api https://api.github.com/graphql -fquery='fragment f on User { id } query { viewer { ...f } }'",
    "gh api graphql -f query='query { search(query: \"mutation\", type: ISSUE, first: 1) { issueCount } } # mutation'",
    "gh api graphql -f query='\nquery {\n  viewer { login }\n}'",
    "gh api graphql -f query='{ viewer { login } }' --jq .data",
  ]);
  asks([
    "gh api graphql -f query='mutation { a }'",
    "gh api graphql -f query='query { a } mutation { b }'",
    "gh api graphql -X GET -f query='mutation { a }'",
    "gh api graphql -F query=@q.graphql",
    'gh api graphql -f query="$Q"',
    'gh api graphql -f query="$(cat q)"',
    'gh api graphql -f query="{ viewer } ${Q}"',
    "gh api graphql -f query='{ a(q: \"'\"$X\"'\") }'",
    "gh api graphql -f query='{ a(q: $undeclared) }'",
    "gh api graphql -f query='{ a(q: \"\\u0022\") }'",
    "gh api graphql -f query='{ a(q: \"x) }'",
    "gh api graphql",
    "gh api graphql -f owner=a",
    "gh api graphql --input body.json",
    "gh api graphql -f query='{ a }' --input body.json",
    "gh api graphql -f query='{ a }' -f query='mutation { b }'",
    "gh api graphql -f query='querymutation'",
    "gh api 'graphql?query=mutation{a}' -f query='{ a }'",
    "gh api graphql -f query='# c\rmutation { a }'",
    "gh api graphql -f query='{ a } # x\rmutation { b }'",
  ]);
});

describe("reads and mentions never ask", () => {
  passes([
    "gh pr view 60",
    "gh pr list --search merge",
    "gh pr checks",
    "gh pr diff",
    "gh run view 1 --log",
    "gh run list",
    "gh release view",
    "gh release download v1",
    "gh secret list",
    "gh variable list",
    "gh repo view a/b",
    "gh auth status",
    "gh extension list",
    "gh alias list",
    "gh pr create --title merge --body x",
    "gh issue close 1",
    "gh run rerun 1",
    "gh search issues 'pr merge'",
    "gh pr merge --help",
    "gh help pr merge",
    'grep -r "gh pr merge" docs',
    "echo 'gh repo delete'",
    "echo '$(gh pr merge 1)'",
    "echo \\$\\(gh pr merge 1\\)",
    "ls # $(gh pr merge 1)",
    'git log --grep "gh pr merge"',
    "cat <<'EOF'\n$(gh pr merge 1)\nEOF",
    'bash script.sh -c "gh pr merge 1"',
    "npm run gh:merge",
  ]);
  passes(["Write-Output 'gh repo delete'", 'Write-Output "`$(gh pr merge 1)"'], "PowerShell");
});

// The wrapper list is shared, so each new one must reach every shell gate.
describe("wrappers: setsid, stdbuf, doas, --user", () => {
  const wrappers = ["setsid", "setsid -f", "stdbuf -oL", "doas", "doas -u bob", "sudo --user bob", "sudo --user=bob"];
  asks(wrappers.map((w) => `${w} gh pr merge 1`));
  for (const w of wrappers) {
    test(`${w}: git bypass, shell file access and shell writes`, () => {
      const env = { denyShellFileAccess: true };
      assert.equal(run(`${w} git commit --no-verify -m x`).kind, "git-bypass");
      assert.equal(run(`${w} cat notes.md`, "Bash", env).kind, "shell-file-access");
      assert.equal(run(`${w} cp a.ts src/auth/session.ts`).kind, "high-risk-surface");
      assert.equal(run(`${w} npm test`, "Bash", env).decision, "allow");
    });
  }
  test("the GraphQL ask says to single-quote the query", () => {
    assert.match(run('gh api graphql -f query="$Q"').reason, /single quotes/);
    assert.doesNotMatch(run("gh pr merge 1").reason, /single quotes/);
  });
});

describe("existing gates keep precedence", () => {
  test("a HIGH-risk write in the same command keeps its gate", () => {
    const r = run("echo x > db/migrations/001.sql && gh pr merge 1");
    assert.deepEqual([r.decision, r.kind], ["ask", "high-risk-surface"]);
  });
  test("a deny in the same command wins", () => {
    const r = run("git commit --no-verify -m x && gh pr merge 60");
    assert.deepEqual([r.decision, r.kind], ["deny", "git-bypass"]);
  });
  test("the git ask wins", () => {
    assert.equal(run("gh pr merge 1 && git push").kind, "git");
  });
  test("the shell-file-access deny wins", () => {
    const r = run("cat notes.md && gh pr merge 1", "Bash", { denyShellFileAccess: true });
    assert.deepEqual([r.decision, r.kind], ["deny", "shell-file-access"]);
  });
  test("the reason says it is not a security boundary", () => {
    assert.match(run("gh pr merge 1").reason, /not a security boundary/);
  });
});
