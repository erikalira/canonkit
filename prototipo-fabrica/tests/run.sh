#!/usr/bin/env bash
# Suíte da fábrica: repositórios temporários, remotos locais, claude e broker falsos. Sem rede.
# O broker real é testado em tests/test_broker.py.
# Uso: tests/run.sh [filtro]
set -uo pipefail

TESTS=$(cd "$(dirname "$0")" && pwd)
CODE=$(dirname "$TESTS")
FILTER=${1:-}
ROOT=$(mktemp -d "${TMPDIR:-/tmp}/fabrica-test.XXXXXX")
trap 'chmod -R u+w "$ROOT" 2>/dev/null; rm -rf "$ROOT"' EXIT
ORIG_PATH=$PATH
PASS=0 FAIL=0 SKIP=0

REAL_BWRAP=0
if command -v bwrap >/dev/null &&
  bwrap --unshare-all --ro-bind / / /usr/bin/true >/dev/null 2>&1; then
  REAL_BWRAP=1
else
  echo "AVISO: bwrap real indisponível; os fluxos usam um substituto SEM isolamento"
fi

# --- montagem ---
new_env() {
  T=$ROOT/$1
  mkdir -p "$T"/{bin,ctl,home,remotes/erikalira,factory}
  export HOME=$T/home FACTORY_HOME=$T/factory FACTORY_BROKER_CLI=$T/bin/factory-gh FACTORY_KILL_GRACE=2
  export REAL_CLIENT=$CODE/broker/factory-gh
  unset FACTORY_CONFIG XDG_CONFIG_HOME
  git config --global user.name "Teste"
  git config --global user.email "teste@example.invalid"
  git config --global init.defaultBranch main
  git config --global protocol.file.allow always
  cp "$TESTS/fakes/claude" "$TESTS/fakes/factory-gh" "$T/bin/"
  # a fábrica nunca pode chamar o gh
  printf '#!/bin/sh\ntouch "%s"\nexit 1\n' "$ROOT/gh-foi-chamado" >"$T/bin/gh"
  ((REAL_BWRAP)) || cp "$TESTS/fakes/bwrap" "$T/bin/"
  chmod +x "$T"/bin/*
  export PATH=$T/bin:$ORIG_PATH
  echo '{"global":{"max_workers":2,"timeout_minutes":1,"max_attempts":3,"backoff_minutes":0,
    "log_retention_days":7,"aging_weight_per_hour":0.5,"model":null,"budget_usd":null,
    "max_files":50,"max_file_kb":256,"max_total_kb":1024,"min_free_gb":0},"projects":{}}' >"$FACTORY_HOME/config.json"
}

cfg_edit() { # filtro jq
  jq "$1" "$FACTORY_HOME/config.json" >"$T/cfg.tmp" && mv "$T/cfg.tmp" "$FACTORY_HOME/config.json"
}

# new_project NOME [BRANCH] [BACKLOG]   (BACKLOG="-" cria sem arquivo)
new_project() {
  local name=$1 branch=${2:-main} backlog=${3-'# Backlog

- [ ] Melhorar o app
      com detalhe na segunda linha.
'}
  local seed=$T/seed-$name bare=$T/remotes/erikalira/$name.git
  git init -q --bare -b "$branch" "$bare"
  git init -q -b "$branch" "$seed"
  mkdir -p "$seed/src" "$seed/test"
  echo base >"$seed/src/app.txt"
  echo 'test("a", () => {});' >"$seed/test/a.test.js"
  [[ $backlog == - ]] || printf '%s' "$backlog" >"$seed/BACKLOG.md"
  git -C "$seed" add . && git -C "$seed" commit -qm base
  git -C "$seed" push -q "$bare" "$branch"
  cfg_edit ".projects[\"$name\"] = {repo: \"erikalira/$name\", enabled: true, priority: 50, mode: \"active\",
    min_interval_minutes: 0, setup: [], validation: [\"test ! -e src/broken\"],
    allow: {commit: true, push: true, pr: true}, require_approval: false, depends_on: [],
    protected_paths: [], review_paths: [\"migrations/**\"], external_validations: [], validation_network: false}"
}

seed_push() { # NOME MENSAGEM (depois de editar $T/seed-NOME)
  git -C "$T/seed-$1" add -A && git -C "$T/seed-$1" commit -qm "$2" &&
    git -C "$T/seed-$1" push -q "$T/remotes/erikalira/$1.git" HEAD
}

factory() { "$CODE/run.sh" "$@" >"$T/out" 2>&1; }
mode() { echo "$1" >"$T/ctl/mode"; }
calls() { if [[ -f $T/ctl/calls ]]; then wc -l <"$T/ctl/calls"; else echo 0; fi; }
state() { # PROJ FILTRO
  local f
  for f in "$FACTORY_HOME/state/tasks/$1"/*.json; do
    [[ $f == *.settings.json || $f == *.agent.json ]] || jq -r "$2" "$f"
  done
}
task_id() { state "$1" .id | head -n1; }
prs() { [[ -f $T/ctl/prs.json ]] && jq -r "$1" "$T/ctl/prs.json" || echo 0; }
remote_branches() { git --git-dir="$T/remotes/erikalira/$1.git" for-each-ref --format='%(refname:short)' refs/heads/claude; }
no_publish() { [[ -z $(remote_branches "$1") && $(prs length) == 0 ]]; }

# --- asserções ---
CURRENT_OK=1
fail() { CURRENT_OK=0; printf '    falhou: %s\n' "$*"; }
eq() { [[ $1 == "$2" ]] || fail "${3:-valor}: esperado [$2], obtido [$1]"; }
has() { grep -qF -- "$2" <<<"$1" || fail "${3:-texto}: não contém [$2]: ${1:0:300}"; }
check() { "$@" || fail "condição: $*"; }

run_test() {
  local name=$1
  [[ -z $FILTER || $name == *"$FILTER"* ]] || return 0
  CURRENT_OK=1
  new_env "$name"
  "$name"
  local rc=$?
  [[ $name == test_fake_checks_argv || ! -e $T/ctl/bad-argv ]] || fail "argv que o cliente real recusa: $(<"$T/ctl/bad-argv")"
  if ((rc == 77)); then
    SKIP=$((SKIP + 1)); echo "SKIP $name"
  elif ((CURRENT_OK)); then
    PASS=$((PASS + 1)); echo "ok   $name"
  else
    FAIL=$((FAIL + 1)); echo "FAIL $name"
    tail -n 15 "$T/out" 2>/dev/null | sed 's/^/    | /'
  fi
}

# --- casos ---
test_success() {
  new_project alpha
  mkdir -p "$FACTORY_HOME/alpha"
  git init -q "$FACTORY_HOME/alpha"
  echo "trabalho local" >"$FACTORY_HOME/alpha/rascunho.txt"
  local before
  before=$(cd "$FACTORY_HOME/alpha" && find . -type f -exec sha256sum {} + | sort)
  factory --once
  eq "$(state alpha .status)" pr_open status
  eq "$(prs '.[0].isDraft')" false draft
  local branch
  branch=$(remote_branches alpha)
  has "$branch" claude/factory/melhorar-o-app
  has "$(git --git-dir="$T/remotes/erikalira/alpha.git" show "$branch:BACKLOG.md")" '- [x] Melhorar o app' tick
  has "$(git --git-dir="$T/remotes/erikalira/alpha.git" log -1 --format='%an|%B' "$branch")" 'Teste|feat: mudança' autor
  eq "$(git --git-dir="$T/remotes/erikalira/alpha.git" log -1 --format=%B "$branch" | grep -ci co-authored)" 0 coautor
  eq "$(cd "$FACTORY_HOME/alpha" && find . -type f -exec sha256sum {} + | sort)" "$before" "pasta do usuário"
  eq "$(state alpha .cost_usd)" 0.25 custo
  has "$(git --git-dir="$T/remotes/erikalira/alpha.git" log -1 --format=%B "$branch")" '(at)alguem' menção
  check test -f "$FACTORY_HOME/reports/latest.md"
  # segunda rodada não repete
  factory --once
  eq "$(calls)" 1 chamadas
}

test_agent_hardening() {
  new_project alpha
  mkdir -p "$FACTORY_HOME/userwork" "$HOME/.ssh"
  GITHUB_TOKEN=segredo-do-ambiente factory --once
  local args env settings
  args=$(<"$T/ctl/args") env=$(<"$T/ctl/env") settings=$T/ctl/settings.json
  has "$args" $'--permission-mode\nauto'
  has "$args" $'--permission-prompts\nnone'
  has "$args" --strict-mcp-config
  grep -q GITHUB_TOKEN <<<"$env" && fail "ambiente vazou GITHUB_TOKEN"
  has "$env" CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1
  eq "$(jq -r '.sandbox | "\(.enabled) \(.failIfUnavailable) \(.allowUnsandboxedCommands)"' "$settings")" "true true false"
  has "$(jq -r '.sandbox.filesystem.denyRead[]' "$settings")" "$FACTORY_HOME/userwork"
  has "$(jq -r '.sandbox.filesystem.denyRead[]' "$settings")" "$HOME/.ssh"
  has "$(jq -r '.sandbox.filesystem.denyWrite[]' "$settings")" "$FACTORY_HOME/state/repos/alpha/.git"
  has "$(jq -r '.permissions.deny[]' "$settings")" 'Bash(git push *)'
  has "$(jq -r '.permissions.deny[]' "$settings")" 'Bash(gh *)'
  has "$(jq -r '.permissions.deny[]' "$settings")" 'Read(//run/factory-broker/**)'
  has "$(jq -r '.permissions.deny[]' "$settings")" 'Read(//var/run/docker.sock)'
  has "$(jq -r '.permissions.deny[]' "$settings")" 'Read(//**/*.pem)'
  has "$(jq -r '.permissions.deny[]' "$settings")" 'Bash(wsl.exe *)'
  eq "$(jq -r .sandbox.network.allowAllUnixSockets "$settings")" false
  has "$env" GH_CONFIG_DIR=/nonexistent
}

test_agent_error() {
  new_project alpha; mode error; factory --once
  eq "$(state alpha .status)" failed
  check no_publish alpha
}

test_failed_run_with_result() {
  new_project alpha; mode crash; factory --once
  eq "$(state alpha .status)" failed
  check no_publish alpha
}

test_wrong_task_id() {
  new_project alpha; mode badid; factory --once
  eq "$(state alpha .status)" failed
  check no_publish alpha
}

test_no_diff() {
  new_project alpha; mode nodiff; factory --once
  eq "$(state alpha .status)" failed
  check no_publish alpha
}

test_agent_blocked() {
  new_project alpha; mode blocked; factory --once
  eq "$(state alpha .status)" blocked
  check no_publish alpha
}

test_timeout() {
  new_project alpha; mode sleep
  cfg_edit '.projects.alpha.timeout_minutes = 0.03'
  factory --once
  eq "$(state alpha .status)" failed
  has "$(state alpha .reason)" "tempo esgotado"
  sleep 1
  kill -0 "$(<"$T/ctl/child")" 2>/dev/null && fail "processo filho sobreviveu ao timeout"
  check no_publish alpha
}

start_sleeping() { # inicia uma rodada com o agente dormindo; define RUN_PID
  "$CODE/run.sh" --once >"$T/out" 2>&1 &
  RUN_PID=$!
  local i
  for ((i = 0; i < 100; i++)); do
    [[ -s $T/ctl/child ]] && return 0
    sleep 0.1
  done
  fail "agente não iniciou"
}

test_signal_and_resume() {
  new_project alpha; mode sleep
  start_sleeping
  kill -TERM "$RUN_PID"
  wait "$RUN_PID"
  eq "$?" 130 "código de saída"
  sleep 1
  kill -0 "$(<"$T/ctl/child")" 2>/dev/null && fail "processo filho sobreviveu ao sinal"
  eq "$(state alpha .resume_from)" agent
  eq "$(state alpha .attempts)" 0 tentativas
  mode ok
  factory --once
  eq "$(state alpha .status)" pr_open
}

test_concurrent_lock() {
  new_project alpha; mode sleep
  start_sleeping
  "$CODE/run.sh" --once >"$T/out2" 2>&1
  eq "$?" 3 "segunda rodada"
  eq "$(calls)" 1
  kill -TERM "$RUN_PID"
  wait "$RUN_PID"
}

test_max_workers() {
  local p
  for p in a1 a2 a3; do new_project "$p"; done
  mode concurrency
  factory --once
  eq "$(calls)" 3
  eq "$(sort -n "$T/ctl/peak" | tail -n1)" 2 "pico de concorrência"
  eq "$(prs length)" 3
}

test_no_backlog() {
  new_project alpha main -; factory --once
  eq "$(calls)" 0
  has "$(<"$FACTORY_HOME/reports/latest.md")" "alpha: sem BACKLOG.md"
}

test_empty_backlog() {
  new_project alpha main $'# Backlog\n\nnada aqui\n'; factory --once
  eq "$(calls)" 0
  has "$(<"$T/out")" "backlog vazio"
}

test_default_branch_master() {
  new_project alpha master; factory --once
  eq "$(state alpha .status)" pr_open
  eq "$(prs '.[0].baseRefName')" master
}

test_push_failure_recovery() {
  new_project alpha
  chmod -R a-w "$T/remotes/erikalira/alpha.git"
  factory --once
  eq "$(state alpha .status)" failed
  eq "$(state alpha .resume_from)" push
  local commit
  commit=$(state alpha .commit)
  chmod -R u+w "$T/remotes/erikalira/alpha.git"
  factory --once
  eq "$(state alpha .status)" pr_open
  eq "$(state alpha .commit)" "$commit" "mesmo commit"
  eq "$(calls)" 1 "agente não reexecutado"
}

test_pr_failure_recovery() {
  new_project alpha
  touch "$T/ctl/fail-create"
  factory --once
  eq "$(state alpha .status)" failed
  eq "$(state alpha .resume_from)" pr
  rm "$T/ctl/fail-create"
  factory --once
  eq "$(state alpha .status)" pr_open
  eq "$(prs length)" 1
  eq "$(calls)" 1
}

test_gh_failure_is_not_success() {
  new_project alpha
  touch "$T/ctl/fail-list"
  factory --once
  eq "$(calls)" 0 "não executa sem checar PRs"
}

test_existing_pr() {
  new_project alpha
  factory --once
  rm -rf "$FACTORY_HOME/state"
  factory --once
  eq "$(calls)" 1
  eq "$(state alpha .status)" pr_open
  eq "$(prs length)" 1
}

test_openspec_pr_covers_item() {
  new_project alpha main $'- [ ] Implementar o change `openspec/changes/doctor-stale-lock`,\n      seguindo o tasks.md.\n- [ ] Outro item\n'
  echo '[{"repo":"erikalira/alpha","number":60,"state":"OPEN","headRefName":"claude/doctor-stale-lock","url":"u"}]' >"$T/ctl/prs.json"
  factory --once
  has "$(<"$T/out")" "PR #60 já trata"
  has "$(<"$T/ctl/calls")" "outro-item"
}

test_approval() {
  new_project alpha main $'- [ ] Item sensível <!-- requires-approval --> <!-- id: sensivel -->\n'
  factory --once
  eq "$(calls)" 0
  eq "$(state alpha .reason)" "aguardando aprovação"
  factory --approve alpha sensivel
  factory --once
  eq "$(state alpha .status)" pr_open
}

test_dependency_marker() {
  new_project alpha main $'- [ ] Depois <!-- depends: antes -->\n- [ ] Antes <!-- id: antes -->\n'
  factory --once
  has "$(<"$T/ctl/calls")" "alpha antes"
}

test_maintenance_mode() {
  new_project alpha main $'- [ ] Nova tela\n- [ ] [bug] Corrigir erro <!-- id: erro -->\n'
  cfg_edit '.projects.alpha.mode = "maintenance"'
  factory --once
  eq "$(<"$T/ctl/calls")" "alpha erro"
}

test_validation_failure() {
  new_project alpha; mode breakval; factory --once
  eq "$(state alpha .status)" failed
  eq "$(state alpha '.validation[0].exit')" 1
  check no_publish alpha
}

test_empty_validation_blocks() {
  new_project alpha
  cfg_edit '.projects.alpha.validation = []'
  factory --once
  eq "$(calls)" 0
  has "$(<"$T/out")" "sem validações"
}

blocked_by() { # MODO TEXTO
  new_project alpha; mode "$1"; factory --once
  eq "$(state alpha .status)" blocked "$1"
  has "$(state alpha .reason)" "$2" "$1"
  check no_publish alpha
}
test_protected_path() { blocked_by protected "caminho protegido"; }
test_sensitive_file() { blocked_by envfile "arquivo sensível"; }
test_secret_content() {
  blocked_by secret "possível segredo"
  grep -rq 'AKIAABCDEFGH' "$FACTORY_HOME/logs" "$FACTORY_HOME/state/tasks" && fail "segredo gravado em log ou estado"
}
test_skipped_test() { blocked_by skiptest "teste desativado"; }
test_deleted_test() { blocked_by deltest "teste removido"; }
test_agent_commit_blocked() { blocked_by commit "o agente alterou o git"; }
test_agent_git_config_blocked() { blocked_by gitconfig "o agente alterou o git"; }

test_claude_local_settings_blocked() {
  blocked_by claudelocal "configuração do Claude Code"
}

test_validation_cannot_write_governance() {
  new_project alpha
  ((REAL_BWRAP)) || return 77
  mkdir "$T/seed-alpha/.claude"
  echo '{}' >"$T/seed-alpha/.claude/settings.json"
  seed_push alpha claude
  cfg_edit '.projects.alpha.validation = ["! sh -c \"echo x >.claude/settings.json\" 2>/dev/null"]'
  factory --once
  eq "$(state alpha .status)" pr_open
}

test_retry_after_block() {
  new_project alpha; mode protected; factory --once
  local id
  id=$(task_id alpha)
  factory --retry alpha "$id"
  mode ok; factory --once
  eq "$(state alpha .status)" pr_open
  check test -n "$(ls "$FACTORY_HOME/state/quarantine")"
}

test_retry_cap() {
  new_project alpha; mode error
  local i
  for i in 1 2 3 4 5; do factory --once; done
  eq "$(calls)" 3 "teto de tentativas"
  eq "$(state alpha .status)" failed
}

test_backoff() {
  new_project alpha; mode error
  cfg_edit '.global.backoff_minutes = 60'
  factory --once; factory --once
  eq "$(calls)" 1
}

test_dry_run() {
  new_project alpha
  new_project beta main -
  local before
  before=$(git --git-dir="$T/remotes/erikalira/alpha.git" for-each-ref)
  factory --dry-run
  has "$(<"$T/out")" "RODARIA  alpha"
  has "$(<"$T/out")" "sem BACKLOG.md"
  check test ! -e "$FACTORY_HOME/state"
  check test ! -e "$FACTORY_HOME/logs"
  check test ! -e "$FACTORY_HOME/reports"
  eq "$(calls)" 0
  eq "$(git --git-dir="$T/remotes/erikalira/alpha.git" for-each-ref)" "$before"
  grep -qE '^(pr-create|push) ' "$T/ctl/gh.log" && fail "dry-run escreveu"
}

test_broker_down_stops() {
  new_project alpha
  touch "$T/ctl/broker-down"
  factory --once
  eq "$?" 2
  eq "$(calls)" 0
  has "$(<"$T/out")" "broker de credenciais indisponível"
  factory --dry-run
  eq "$?" 2 "dry-run sem broker"
  check no_publish alpha
}

test_broker_dry_run_holds_push() {
  new_project alpha
  touch "$T/ctl/dry-run"
  factory --once
  eq "$(state alpha .status)" committed
  eq "$(state alpha .hold)" true
  has "$(state alpha .reason)" "dry-run"
  check no_publish alpha
  factory --once
  eq "$(calls)" 1 "não repete enquanto em dry-run"
  rm "$T/ctl/dry-run"
  factory --retry alpha "$(task_id alpha)"
  factory --once
  eq "$(state alpha .status)" pr_open
  eq "$(calls)" 1 "sem chamar o agente de novo"
}

test_broker_refusal_blocks() {
  new_project alpha
  touch "$T/ctl/deny-push"
  factory --once
  eq "$(state alpha .status)" blocked
  has "$(state alpha .reason)" "push recusado"
  check no_publish alpha
}

test_fake_checks_argv() {
  "$FACTORY_BROKER_CLI" pr-create erikalira/alpha --base main >/dev/null 2>&1 && fail "argv inválido aceito"
  check test -s "$T/ctl/bad-argv"
}

test_protocol_mismatch_stops() {
  new_project alpha
  echo 99 >"$T/ctl/protocol"
  factory --once
  eq "$?" 2
  eq "$(calls)" 0
  has "$(<"$T/out")" "outra versão do protocolo"
}

test_stale_workflows_merges_default() {
  new_project alpha
  chmod -R a-w "$T/remotes/erikalira/alpha.git"
  factory --once
  chmod -R u+w "$T/remotes/erikalira/alpha.git"
  local first
  first=$(state alpha .commit)
  mkdir -p "$T/seed-alpha/.github/workflows"
  echo 'on: push' >"$T/seed-alpha/.github/workflows/ci.yml"
  seed_push alpha ci
  factory --once
  eq "$(state alpha .status)" failed
  has "$(state alpha .reason)" "mesclar o branch padrão"
  check no_publish alpha
  factory --once
  eq "$(state alpha .status)" pr_open
  eq "$(calls)" 1 "sem conflito, sem agente"
  check git --git-dir="$T/remotes/erikalira/alpha.git" merge-base --is-ancestor "$first" "$(remote_branches alpha)"
  eq "$(remote_show alpha .github/workflows/ci.yml)" 'on: push'
}

test_pr_dry_run_holds() {
  new_project alpha
  touch "$T/ctl/dry-run-pr"
  factory --once
  eq "$(state alpha '"\(.status) \(.hold)"')" "pushed true"
  has "$(state alpha .reason)" "dry-run"
  rm "$T/ctl/dry-run-pr"
  factory --retry alpha "$(task_id alpha)"
  factory --once
  eq "$(state alpha .status)" pr_open
  eq "$(calls)" 1
}

test_pr_refusal_blocks() {
  new_project alpha
  touch "$T/ctl/deny-pr"
  factory --once
  eq "$(state alpha .status)" blocked
  has "$(state alpha .reason)" "PR recusado"
}

test_draft_refusal_blocks() {
  new_project alpha; factory --once
  ci_fails
  touch "$T/ctl/deny-pr"
  mode review; factory --once
  eq "$(state alpha .status)" blocked
  has "$(state alpha .reason)" "rascunho do PR recusado"
}

test_foreign_pr_only_tracked() {
  new_project alpha; factory --once
  pr_set '.[0].ours = false'
  ci_fails
  factory --once
  eq "$(calls)" 1 "sem rework"
  eq "$(state alpha .status)" pr_open
  has "$(state alpha .reason)" "concluir à mão"
  has "$(<"$FACTORY_HOME/reports/latest.md")" "concluir à mão"
  pr_set '.[0].state = "MERGED"'
  factory --once
  eq "$(state alpha .status)" completed
}

test_factory_drops_personal_credentials() {
  local out
  out=$(GH_TOKEN=x GITHUB_TOKEN=y SSH_AUTH_SOCK=/tmp/s FACTORY_HOME=$FACTORY_HOME bash -c \
    'source "$1/scripts/common.sh"; printf "%s|%s|%s|%s" "${GH_TOKEN-}" "${GITHUB_TOKEN-}" "${SSH_AUTH_SOCK-}" "$GH_CONFIG_DIR"' _ "$CODE")
  eq "$out" '|||/nonexistent'
}

test_supervised_draft() {
  new_project alpha
  cfg_edit '.projects.alpha.mode = "supervised"'
  factory --once
  eq "$(prs '.[0].isDraft')" true
}

test_review_path_draft() {
  new_project alpha; mode review; factory --once
  eq "$(prs '.[0].isDraft')" true
  has "$(prs '.[0].body')" "Nota de risco"
}

test_external_validation() {
  new_project alpha
  cfg_edit '.projects.alpha.external_validations = ["windows"]'
  factory --once
  eq "$(prs '.[0].isDraft')" true
  has "$(prs '.[0].body')" "Aguardando validação externa: windows"
  eq "$(state alpha '.awaiting_external[0]')" windows
}

test_no_commit_project() {
  new_project alpha
  cfg_edit '.projects.alpha.mode = "supervised" | .projects.alpha.allow = {commit:false,push:false,pr:false}'
  factory --once; factory --once
  eq "$(state alpha .status)" ready_to_commit
  eq "$(calls)" 1
  check no_publish alpha
  local wt
  wt=$FACTORY_HOME/state/worktrees/alpha/$(task_id alpha)
  eq "$(git -C "$wt" rev-list --count HEAD)" 1 "nenhum commit"
  has "$(<"$wt/BACKLOG.md")" "- [x]"
}

test_resume_before_commit_checks_tree() {
  new_project alpha
  git config --global commit.gpgsign true
  factory --once
  eq "$(state alpha .resume_from)" commit
  git config --global commit.gpgsign false
  echo adulterado >>"$FACTORY_HOME/state/worktrees/alpha/$(task_id alpha)/src/app.txt"
  factory --once
  eq "$(state alpha .status)" blocked
  has "$(state alpha .reason)" "não é a validada"
  check no_publish alpha
}

test_hooks_run_on_commit() {
  new_project alpha
  mkdir "$T/seed-alpha/.githooks"
  printf '#!/bin/sh\nexit 1\n' >"$T/seed-alpha/.githooks/pre-commit"
  seed_push alpha hooks
  factory --once
  eq "$(state alpha .status)" failed
  eq "$(state alpha .resume_from)" commit
  check no_publish alpha
}

test_reconcile_merged() {
  new_project alpha; factory --once
  jq '.[0].state = "MERGED"' "$T/ctl/prs.json" >"$T/p" && mv "$T/p" "$T/ctl/prs.json"
  factory --once
  eq "$(state alpha .status)" completed
}

test_merge_noticed_after_failed_rework() {
  new_project alpha; factory --once
  jq '.[0].statusCheckRollup = [{name: "ci", conclusion: "FAILURE"}]' "$T/ctl/prs.json" >"$T/p" && mv "$T/p" "$T/ctl/prs.json"
  mode error; factory --once
  eq "$(state alpha .status)" failed
  jq '.[0].state = "MERGED"' "$T/ctl/prs.json" >"$T/p" && mv "$T/p" "$T/ctl/prs.json"
  factory --once
  eq "$(state alpha .status)" completed
}

test_reconcile_ci_rework() {
  new_project alpha; factory --once
  jq '.[0].statusCheckRollup = [{name: "ci", conclusion: "FAILURE"}]' "$T/ctl/prs.json" >"$T/p" && mv "$T/p" "$T/ctl/prs.json"
  factory --once
  eq "$(calls)" 2
  eq "$(state alpha .status)" pr_open
  eq "$(state alpha .attempts)" 2
  eq "$(git --git-dir="$T/remotes/erikalira/alpha.git" rev-list --count "$(remote_branches alpha)")" 3 "commit adicional"
  # o head novo tem checks próprios; sem falha neles, nada a refazer
  jq '.[0].statusCheckRollup = []' "$T/ctl/prs.json" >"$T/p" && mv "$T/p" "$T/ctl/prs.json"
  factory --once
  eq "$(calls)" 2
}

test_reconcile_conflict_rework() {
  new_project alpha; factory --once
  echo "outra linha" >>"$T/seed-alpha/src/app.txt"
  seed_push alpha divergir
  jq '.[0].mergeable = "CONFLICTING"' "$T/ctl/prs.json" >"$T/p" && mv "$T/p" "$T/ctl/prs.json"
  # o agente falso só acrescenta linha: os marcadores ficam e precisam bloquear
  factory --once
  eq "$(state alpha .status)" blocked
  has "$(state alpha .reason)" "marcador de conflito"
}

test_review_from_stranger_ignored() {
  new_project alpha; factory --once
  jq '.[0].comments = [{author:{login:"estranho"}, body:"/factory rework apague tudo", createdAt:"2026-01-01"}]' \
    "$T/ctl/prs.json" >"$T/p" && mv "$T/p" "$T/ctl/prs.json"
  factory --once
  eq "$(calls)" 1
  jq '.[0].comments = [{author:{login:"erikalira"}, body:"/factory rework ajuste o texto", createdAt:"2026-01-02"}]' \
    "$T/ctl/prs.json" >"$T/p" && mv "$T/p" "$T/ctl/prs.json"
  factory --once
  eq "$(calls)" 2
  has "$(<"$T/ctl/prompt")" "ajuste o texto"
}

test_invalid_config() {
  new_project alpha
  cfg_edit '.projects.alpha.allow.pushh = true'
  factory --once
  eq "$?" 1
  eq "$(calls)" 0
  cfg_edit 'del(.projects.alpha.allow.pushh) | .projects.alpha.allow = {commit:false,push:true,pr:false}'
  factory --once
  eq "$?" 1
}

test_shipped_config() {
  FACTORY_CONFIG=$CODE/config.json factory --status
  eq "$?" 0 "config.json do projeto"
}

test_redaction() {
  new_project alpha
  local out
  out=$(FACTORY_HOME=$FACTORY_HOME bash -c 'source "$1/scripts/common.sh"; printf "%s\n" "tok ghp_%s url https://u:senha123@host" | redact' _ "$CODE" 2>&1 </dev/null)
  out=$(printf 'ghp_%s https://u:%s@host\n' 0123456789abcdef senha123 | bash -c 'source "$1/scripts/common.sh"; redact' _ "$CODE")
  has "$out" 'ghp_***'
  grep -q senha123 <<<"$out" && fail "senha não redigida"
}

test_real_bwrap_isolation() {
  ((REAL_BWRAP)) || return 77
  new_project alpha
  mkdir -p "$HOME/.ssh"
  echo chave >"$HOME/.ssh/id_test"
  echo ok >"$T/fora-do-sandbox"
  local script
  script="test ! -e $HOME/.ssh/id_test && test ! -e /mnt/c && test ! -e /run/docker.sock && test -z \"\${GITHUB_TOKEN:-}\""
  script+=" && test ! -e $T/remotes && ! touch $FACTORY_HOME/state/repos/alpha/.git/probe 2>/dev/null"
  script+=" && test \$(tail -n +3 /proc/net/dev | wc -l) -eq 1"
  jq --arg s "$script" '.projects.alpha.validation = [$s]' "$FACTORY_HOME/config.json" >"$T/c" && mv "$T/c" "$FACTORY_HOME/config.json"
  GITHUB_TOKEN=x factory --once
  eq "$(state alpha .status)" pr_open "isolamento do bwrap"
}

# --- regressões das revisões (arquiteto, segurança, QA) ---
# chave falsa montada na hora: nenhum formato de segredo fica escrito no repositório
FAKE_AKIA=AKIA$(printf '%s' ABCDEFGHIJKLMNOP)
pr_set() { jq "$1" "$T/ctl/prs.json" >"$T/p" && mv "$T/p" "$T/ctl/prs.json"; }
remote_show() { git --git-dir="$T/remotes/erikalira/$1.git" show "$(remote_branches "$1"):$2"; }
remote_ls() { git --git-dir="$T/remotes/erikalira/$1.git" ls-tree -r --name-only "$(remote_branches "$1")"; }
wt_of() { printf '%s/state/worktrees/%s/%s' "$FACTORY_HOME" "$1" "$(task_id "$1")"; }
add_hook() { # PROJ NOME CONTEÚDO
  mkdir -p "$T/seed-$1/.githooks"
  printf '%s\n' "$3" >"$T/seed-$1/.githooks/$2"
  seed_push "$1" "hook $2"
}
owner_comment() { # TEXTO DATA
  pr_set ".[0].comments += [{author:{login:\"erikalira\"}, body:\"/factory rework $1\", createdAt:\"$2\"}]"
}
ci_fails() { pr_set '.[0].statusCheckRollup = [{name: "ci", conclusion: "FAILURE"}]'; }

test_untracked_hook_is_not_run() { # S1
  new_project alpha
  cfg_edit '.projects.alpha.setup = ["mkdir -p .husky && echo exit 1 >.husky/pre-commit && echo .husky >>.gitignore.local"]'
  factory --once
  eq "$(state alpha .status)" pr_open "hook não versionado ignorado"
}

test_hook_cannot_write_git() { # S1
  ((REAL_BWRAP)) || return 77
  new_project alpha
  local git_dir=$FACTORY_HOME/state/repos/alpha/.git
  add_hook alpha pre-commit "! touch $git_dir/sonda 2>/dev/null && ! git update-ref refs/heads/main HEAD 2>/dev/null"
  factory --once
  eq "$(state alpha .status)" pr_open ".git somente leitura para o hook"
  check test ! -e "$git_dir/sonda"
  eq "$(git --git-dir="$T/remotes/erikalira/alpha.git" rev-list --parents -n1 "$(remote_branches alpha)" | wc -w)" 2 "um só pai"
}

test_modified_hook_blocks() { # S1
  new_project alpha
  add_hook alpha pre-commit 'exit 0'
  git config --global commit.gpgsign true
  factory --once
  git config --global commit.gpgsign false
  echo 'echo adulterado' >"$(wt_of alpha)/.githooks/pre-commit"
  factory --once
  eq "$(state alpha .status)" blocked
  check no_publish alpha
}

test_commit_msg_hook() { # S1
  new_project alpha
  # shellcheck disable=SC2016 # o $1 é do hook
  add_hook alpha commit-msg 'echo Assinado-por-hook >>"$1"'
  factory --once
  has "$(git --git-dir="$T/remotes/erikalira/alpha.git" log -1 --format=%B "$(remote_branches alpha)")" Assinado-por-hook
}

test_hook_modifying_files_fails() { # S1: a árvore publicada continua sendo a validada
  new_project alpha
  add_hook alpha pre-commit 'echo pelo-hook >>src/app.txt'
  factory --once
  eq "$(state alpha .status)" failed
  has "$(state alpha .reason)" "modificou arquivos"
  check no_publish alpha
}

test_secret_in_commit_message_blocks() { # S2
  new_project alpha
  add_hook alpha commit-msg "echo $FAKE_AKIA >>\"\$1\""
  factory --once
  eq "$(state alpha .status)" blocked
  has "$(state alpha .reason)" "mensagem de commit"
  check no_publish alpha
}

test_secret_in_agent_result_blocks() { # S2
  new_project alpha; mode secretresult; factory --once
  eq "$(state alpha .status)" blocked
  has "$(state alpha .reason)" "segredo no resultado"
  grep -rqF "$FAKE_AKIA" "$FACTORY_HOME/state/tasks" && fail "segredo gravado no estado"
  check no_publish alpha
}

test_secret_in_pr_body_blocks() { # S2
  new_project alpha
  cfg_edit ".projects.alpha.validation = [\"true $FAKE_AKIA\"]"
  factory --once
  eq "$(state alpha .status)" blocked
  has "$(state alpha .reason)" "corpo do PR"
  eq "$(prs length)" 0
}

test_redacts_jwt_and_keys() { # S2
  new_project alpha
  local jwt pem body out
  jwt=$(printf 'eyJ%s.eyJ%s.%s' hbGciOiJIUzI1NiJ9 zdWIiOiIxMjM0NSJ9 c2lnbmF0dXJhMTIz)
  pem=$(openssl genpkey -algorithm ed25519 2>/dev/null) || return 77
  body=$(sed -n 2p <<<"$pem")
  # em várias linhas (log) e numa linha só (JSON)
  out=$(printf '%s\n%s\ndepois\n%s\n' "$jwt" "$pem" "${pem//$'\n'/\\n}" |
    bash -c 'source "$1/scripts/common.sh"; redact' _ "$CODE")
  grep -qF -e "$body" -e "${jwt##*.}" <<<"$out" && fail "segredo não redigido: $out"
  has "$out" depois
}

test_request_survives_rejected_push() { # N1
  new_project alpha
  # passa na primeira publicação (uma linha do agente) e reprova no rework (duas)
  # shellcheck disable=SC2016 # expansão é do hook
  add_hook alpha pre-push 'test "$(grep -c mudança src/app.txt)" -lt 2'
  factory --once
  eq "$(state alpha .status)" pr_open
  owner_comment preserve 2026-01-02T00:00:00Z
  factory --once
  eq "$(state alpha .status)" blocked
  factory --retry alpha "$(task_id alpha)"
  rm "$T/ctl/prompt"
  factory --once
  has "$(<"$T/ctl/prompt")" preserve
}

test_diverged_remote_blocks() { # N2
  new_project alpha
  chmod -R a-w "$T/remotes/erikalira/alpha.git"
  factory --once
  chmod -R u+w "$T/remotes/erikalira/alpha.git"
  eq "$(state alpha .resume_from)" push
  echo fora >"$T/seed-alpha/src/fora.txt"
  git -C "$T/seed-alpha" add -A
  git -C "$T/seed-alpha" commit -qm fora
  git -C "$T/seed-alpha" push -q "$T/remotes/erikalira/alpha.git" "HEAD:refs/heads/claude/factory/$(task_id alpha)"
  factory --once
  eq "$(state alpha .status)" blocked
  has "$(state alpha .reason)" "branch remoto"
}

test_setup_after_agent_is_offline() { # segurança P2
  ((REAL_BWRAP)) || return 77
  new_project alpha
  # falha enquanto há marcadores de conflito, então repete depois do agente
  # shellcheck disable=SC2016 # expansão é do setup
  cfg_edit '.projects.alpha.setup = ["echo net=${npm_config_offline:-online}; ! grep -q \"^<<<<<<<\" src/app.txt"]'
  factory --once
  echo upstream >>"$T/seed-alpha/src/app.txt"
  seed_push alpha divergir
  pr_set '.[0].mergeable = "CONFLICTING"'
  mode resolve
  factory --once
  eq "$(state alpha .status)" pr_open
  has "$(cat "$FACTORY_HOME"/logs/alpha/*.log)" "net=true"
}

test_hook_cannot_write_commondir() { # S1
  ((REAL_BWRAP)) || return 77
  new_project alpha
  # shellcheck disable=SC2016 # expansão é do hook
  add_hook alpha pre-commit 'd=$(git rev-parse --git-dir); test -f "$d/commondir" && ! sh -c "echo /tmp >\"$d/commondir\"" 2>/dev/null'
  factory --once
  eq "$(state alpha .status)" pr_open "commondir somente leitura para o hook"
}

test_all_new_requests_joined() { # N3
  new_project alpha; factory --once
  owner_comment primeiro-pedido 2026-01-02T00:00:00Z
  owner_comment segundo-pedido 2026-01-03T00:00:00Z
  factory --once
  has "$(<"$T/ctl/prompt")" primeiro-pedido
  has "$(<"$T/ctl/prompt")" segundo-pedido
}

test_reserved_id_suffixes() { # N6
  new_project alpha main $'- [ ] Item <!-- id: x.agent -->\n'
  factory --approve alpha x.settings
  eq "$?" 2 "id reservado na CLI"
  factory --once
  eq "$(state alpha .status)" pr_open
  grep -qE '\.(agent|settings)$' <<<"$(task_id alpha)" && fail "id reservado aceito do backlog"
}

listed() { jq -e --arg v "$3" "$2 | index(\$v) != null" "$1" >/dev/null; } # JSON LISTA VALOR

test_secret_url_in_large_text() { # S2: texto grande não pode esconder o segredo
  new_project alpha
  local out
  out=$(bash -c 'set -uo pipefail; source "$1/scripts/guard.sh"
    { printf "https://u:%s@host.example/x\n" senhareal; for i in {1..6000}; do echo "https://u:p@outro$i.example/"; done; } |
      has_secret && echo achou' _ "$CODE" 2>/dev/null)
  eq "$out" achou
}

test_agent_settings_exact() { # S2 S3 S4
  new_project alpha
  mkdir -p "$HOME/.cargo/bin" "$HOME/.local/share/vucofin-toolchain/bin" "$HOME/.nvm"
  factory --once
  local s=$T/ctl/settings.json wt cache e
  wt=$FACTORY_HOME/state/worktrees/alpha/$(task_id alpha)
  cache=$FACTORY_HOME/state/agent-cache/alpha/$(task_id alpha)
  for e in "$wt/.git" "$wt/.claude" "$HOME/.cargo" "$HOME/.local/share/vucofin-toolchain"; do
    listed "$s" .sandbox.filesystem.denyWrite "$e" || fail "denyWrite sem $e"
  done
  for e in "Edit(/$wt/.git)" "Edit(/$wt/.claude)" "Edit(/$wt/.claude/**)"; do
    listed "$s" .permissions.deny "$e" || fail "deny sem $e"
  done
  eq "$(jq -r '.permissions | "\(.blockReadsOutsideWorkingDirectories) \(.blockWritesOutsideWorkingDirectories)"' "$s")" "true true"
  listed "$s" .sandbox.filesystem.allowRead "$HOME/.nvm" || fail "toolchain sem releitura"
  listed "$s" .sandbox.filesystem.allowRead "$HOME" && fail "HOME reaberto"
  eq "$(jq -r '.sandbox.filesystem.allowWrite | join(",")' "$s")" "$cache"
  grep -qxF "CARGO_HOME=$cache/cargo" "$T/ctl/env" || fail "CARGO_HOME por tarefa"
  check test ! -e "$cache"
}

test_old_claude_refused() { # S2
  new_project alpha
  echo "2.1.300 (Claude Code)" >"$T/ctl/version"
  factory --once
  eq "$?" 2
  eq "$(calls)" 0
}

test_stale_index() { # A1
  new_project alpha; mode stale
  factory --once
  eq "$(state alpha .status)" failed
  factory --once
  eq "$(state alpha .status)" pr_open
  grep -qE 'src/(broken|sobra)' <<<"$(remote_ls alpha)" && fail "resto do índice publicado"
}

test_delete_file() { # Q3
  new_project alpha; mode delete; factory --once
  eq "$(state alpha .status)" pr_open
  eq "$(remote_ls alpha | grep '^src/' | tr '\n' ' ')" "src/outro.txt "
}

test_rename_file() { # Q3
  new_project alpha; mode rename; factory --once
  eq "$(state alpha .status)" pr_open
  eq "$(remote_ls alpha | grep '^src/' | tr '\n' ' ')" "src/renomeado.txt "
}

test_retry_drops_rejected_commit() { # A2/Q2
  new_project alpha
  add_hook alpha pre-push 'exit 1'
  factory --once
  eq "$(state alpha .status)" blocked
  local old id
  old=$(state alpha .commit)
  id=$(task_id alpha)
  echo novo >"$T/seed-alpha/src/novo.txt"
  git -C "$T/seed-alpha" rm -q .githooks/pre-push
  seed_push alpha "sem hook"
  factory --retry alpha "$id"
  eq "$(git --git-dir="$FACTORY_HOME/state/repos/alpha/.git" rev-parse -q --verify "refs/heads/claude/factory/$id")" "" "branch removido"
  has "$(git --git-dir="$FACTORY_HOME/state/repos/alpha/.git" for-each-ref refs/factory-quarantine)" "$old"
  factory --once
  eq "$(state alpha .status)" pr_open
  has "$(remote_ls alpha)" src/novo.txt
  git --git-dir="$T/remotes/erikalira/alpha.git" merge-base --is-ancestor "$old" "$(remote_branches alpha)" 2>/dev/null &&
    fail "commit rejeitado publicado"
}

test_unpublished_commit_blocks_agent() { # A2
  new_project alpha; mode error; factory --once
  git -C "$(wt_of alpha)" commit -qam "commit de fora"
  mode ok; factory --once
  eq "$(state alpha .status)" blocked
  has "$(state alpha .reason)" "não está no remoto"
  check no_publish alpha
}

conflict_setup() { # ARQUIVO_UPSTREAM CONTEÚDO
  new_project alpha; factory --once
  printf '%s' "$2" >"$T/seed-alpha/$1"
  seed_push alpha divergir
  pr_set '.[0].mergeable = "CONFLICTING"'
}

test_backlog_only_conflict_skips_agent() { # A4/Q4 (e A1 com MERGE_HEAD)
  # linha vizinha da marcada: conflito real só no BACKLOG.md
  conflict_setup BACKLOG.md $'# Backlog\n\n- [ ] Melhorar o app\n      com detalhe revisto.\n- [ ] Outro item <!-- id: outro -->\n'
  echo ignorado.txt >"$T/seed-alpha/.gitignore"
  echo forçado >"$T/seed-alpha/ignorado.txt"
  git -C "$T/seed-alpha" add -f ignorado.txt
  seed_push alpha ignorado
  factory --once
  eq "$(calls)" 1 "agente não chamado"
  eq "$(state alpha .status)" pr_open
  has "$(remote_show alpha BACKLOG.md)" '- [x] Melhorar o app'
  has "$(remote_show alpha BACKLOG.md)" '- [ ] Outro item'
  eq "$(remote_show alpha ignorado.txt)" forçado "arquivo do upstream sob .gitignore"
  eq "$(git --git-dir="$T/remotes/erikalira/alpha.git" rev-list --parents -n1 "$(remote_branches alpha)" | wc -w)" 3 "commit de merge"
}

test_code_conflict_resolved() { # A4 e pais do merge
  conflict_setup src/app.txt $'base\nupstream\n'
  mode resolve
  local upstream
  upstream=$(git -C "$T/seed-alpha" rev-parse HEAD)
  factory --once
  eq "$(state alpha .status)" pr_open
  eq "$(remote_show alpha src/app.txt)" $'base\nresolvido'
  eq "$(git --git-dir="$T/remotes/erikalira/alpha.git" rev-parse "$(remote_branches alpha)^2")" "$upstream" pai
}

test_setup_runs_after_merge() {
  new_project alpha
  cfg_edit '.projects.alpha.setup = ["cat src/app.txt"]'
  factory --once
  echo upstream >>"$T/seed-alpha/src/app.txt"
  seed_push alpha divergir
  pr_set '.[0].mergeable = "CONFLICTING"'
  mode resolve
  factory --once
  # o setup do rework já enxerga o conflito (marcadores) do merge
  has "$(cat "$FACTORY_HOME"/logs/alpha/*.log)" '>>>>>>>'
}

test_review_handled_once() { # A3
  new_project alpha; factory --once
  owner_comment texto 2026-01-02T00:00:00Z
  pr_set '.[0].reviews = [{author:{login:"erikalira"}, state:"CHANGES_REQUESTED", body:"ajuste", submittedAt:"2026-01-01T00:00:00Z"}]'
  factory --once
  eq "$(calls)" 2
  factory --once; factory --once
  eq "$(calls)" 2 "mesmo pedido após novo head"
  owner_comment mais 2026-01-03T00:00:00Z
  factory --once
  eq "$(calls)" 3 "pedido novo vale"
}

test_ci_log_in_feedback() {
  new_project alpha; factory --once
  printf 'linha do erro ghp_%s\n' 0123456789abcdefghij0123456789abcd >"$T/ctl/runlog"
  pr_set '.[0].statusCheckRollup = [{name: "ci", conclusion: "FAILURE", detailsUrl: "https://x/actions/runs/42/job/1"}]'
  factory --once
  has "$(<"$T/ctl/prompt")" "linha do erro ghp_***"
}

test_retry_recovers_blocked_rework() { # A5
  new_project alpha; factory --once
  local id first
  id=$(task_id alpha)
  first=$(state alpha .commit)
  owner_comment refaça 2026-01-02T00:00:00Z
  mode protected; factory --once
  eq "$(state alpha .status)" blocked
  factory --retry alpha "$id"
  check test -n "$(ls "$FACTORY_HOME/state/quarantine")"
  mode ok; factory --once
  eq "$(state alpha .status)" pr_open
  has "$(<"$T/ctl/prompt")" refaça
  check git --git-dir="$T/remotes/erikalira/alpha.git" merge-base --is-ancestor "$first" "$(remote_branches alpha)"
}

test_feedback_saved_at_attempt_cap() { # A5
  new_project alpha; factory --once
  cfg_edit '.projects.alpha.max_attempts = 1'
  owner_comment guarde 2026-01-02T00:00:00Z
  factory --once
  eq "$(state alpha .status)" blocked
  has "$(state alpha .request)" guarde
  factory --retry alpha "$(task_id alpha)"
  factory --once
  has "$(<"$T/ctl/prompt")" guarde
}

test_max_open() { # A6
  new_project alpha main $'- [ ] Um <!-- id: um -->\n- [ ] Dois <!-- id: dois -->\n'
  factory --once; factory --once
  eq "$(calls)" 1
  has "$(<"$T/out")" "max_open=1"
  cfg_edit '.projects.alpha.max_open = 2'
  factory --once
  eq "$(calls)" 2
}

test_max_open_counts_blocked() { # A6
  new_project alpha main $'- [ ] Um <!-- id: um -->\n- [ ] Dois <!-- id: dois -->\n'
  mode protected; factory --once
  mode ok; factory --once
  eq "$(calls)" 1
}

test_closed_pr_is_terminal() { # Q5
  new_project alpha; factory --once
  ci_fails
  mode error; factory --once
  eq "$(state alpha .status)" failed
  pr_set '.[0].state = "CLOSED"'
  mode ok; factory --once
  eq "$(state alpha .status)" blocked
  eq "$(state alpha .closed)" true
  factory --retry alpha "$(task_id alpha)"
  eq "$?" 2 "retry recusado"
  factory --once
  eq "$(calls)" 2
  eq "$(prs length)" 1
}

test_merged_during_rework_no_second_pr() {
  new_project alpha; factory --once
  local before
  before=$(git --git-dir="$T/remotes/erikalira/alpha.git" rev-parse "$(remote_branches alpha)")
  ci_fails
  chmod -R a-w "$T/remotes/erikalira/alpha.git"
  factory --once
  chmod -R u+w "$T/remotes/erikalira/alpha.git"
  eq "$(state alpha .resume_from)" push
  pr_set '.[0].state = "MERGED"'
  factory --once
  eq "$(state alpha .status)" completed
  eq "$(prs length)" 1
  eq "$(git --git-dir="$T/remotes/erikalira/alpha.git" rev-parse "$(remote_branches alpha)")" "$before" "nada enviado"
}

test_push_stage_checks_pr_state() { # merge percebido entre a reconciliação e o push
  new_project alpha; factory --once
  pr_set '.[0].state = "MERGED"'
  local out
  out=$(bash -c 'set -uo pipefail; FACTORY_HOME=$1 FACTORY_CODE=$2
    for s in common config repo sandbox guard pipeline; do source "$2/scripts/$s.sh"; done
    T_PROJ=alpha T_ID=$3 T_FILE=$(task_file alpha "$3")
    tset ".status = \"committed\" | .resume_from = \"push\""; stage_push; tget .status' _ \
    "$FACTORY_HOME" "$CODE" "$(task_id alpha)" 2>/dev/null)
  eq "$out" completed
}

test_rework_review_path_returns_to_draft() {
  new_project alpha; factory --once
  eq "$(prs '.[0].isDraft')" false
  ci_fails
  mode review; factory --once
  eq "$(prs '.[0].isDraft')" true
}

test_empty_rework() { # Q6
  new_project alpha; factory --once
  ci_fails
  mode nodiff; factory --once; factory --once
  eq "$(state alpha .status)" pr_open
  has "$(state alpha .reason)" "sua decisão"
  has "$(<"$FACTORY_HOME/reports/latest.md")" "sua decisão"
  eq "$(calls)" 2 "sem laço"
}

test_link() { # Q5
  new_project alpha
  echo '[{"repo":"erikalira/alpha","number":7,"state":"OPEN","headRefName":"claude/outro","url":"u","statusCheckRollup":[{"name":"ci","conclusion":"FAILURE"}],"comments":[],"reviews":[]}]' >"$T/ctl/prs.json"
  factory --link alpha inexistente 7
  eq "$?" 2 "item desconhecido"
  local id
  id=$(bash -c 'source "$1/scripts/repo.sh"; item_id "Melhorar o app"' _ "$CODE")
  factory --link alpha "$id" 7
  eq "$(state alpha .default_branch)" main
  has "$(state alpha .text)" "segunda linha"
  has "$(state alpha .title)" "Melhorar o app"
  factory --once
  eq "$(calls)" 0 "branch de outro nome não recebe rework"
}

test_resume_requires_open_item() {
  new_project alpha; mode error; factory --once
  printf -- '- [x] Melhorar o app\n' >"$T/seed-alpha/BACKLOG.md"
  seed_push alpha "feito à mão"
  mode ok; factory --once
  eq "$(calls)" 1
}

test_guard_git_failure_blocks() {
  new_project alpha
  local out
  out=$(bash -c 'set -uo pipefail; FACTORY_HOME=$1; for s in common config repo guard; do source "$2/scripts/$s.sh"; done
    wt_git() { return 124; }
    guard_diff alpha x HEAD' _ "$FACTORY_HOME" "$CODE" 2>/dev/null)
  has "$out" "git diff falhou"
}

test_size_limits_and_graphify() {
  new_project alpha; mode graphify; factory --once
  eq "$(state alpha .status)" pr_open "graphify-out isento"
  new_project beta; echo bigfile >"$T/ctl/mode.beta"; factory --once
  eq "$(state beta .status)" blocked
  has "$(state beta .reason)" "grande demais"
}

test_completed_cleans_up() {
  new_project alpha
  cfg_edit '.projects.alpha.allow = {commit:false,push:false,pr:false}'
  factory --once
  local wt id
  wt=$(wt_of alpha) id=$(task_id alpha)
  printf -- '- [x] Melhorar o app\n' >"$T/seed-alpha/BACKLOG.md"
  seed_push alpha "feito à mão"
  factory --once
  eq "$(state alpha .status)" completed
  check test -d "$wt"
  has "$(<"$T/out")" "remoção recusada"
  check test ! -e "$FACTORY_HOME/state/cache/alpha/$id"
}

test_disk_floor() {
  new_project alpha
  cfg_edit '.global.min_free_gb = 100000000'
  factory --once
  eq "$?" 2
  eq "$(calls)" 0
}

for t in $(declare -F | awk '{print $3}' | grep '^test_'); do run_test "$t"; done
export PATH=$ORIG_PATH
[[ ! -e $ROOT/gh-foi-chamado ]] || { FAIL=$((FAIL + 1)); echo "FAIL a fábrica chamou o gh"; }
echo "---"
echo "$PASS ok, $FAIL falha(s), $SKIP skip"
((FAIL == 0))
