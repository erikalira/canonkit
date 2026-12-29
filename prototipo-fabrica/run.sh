#!/usr/bin/env bash
# Fábrica de software: CLI fina. A lógica está em scripts/.
set -uo pipefail
umask 077

FACTORY_CODE=$(cd -- "$(dirname -- "$(readlink -f -- "${BASH_SOURCE[0]}")")" && pwd)
FACTORY_HOME=${FACTORY_HOME:-$FACTORY_CODE}

# shellcheck source=scripts/common.sh
source "$FACTORY_CODE/scripts/common.sh"
# shellcheck source=scripts/config.sh
source "$FACTORY_CODE/scripts/config.sh"
# shellcheck source=scripts/repo.sh
source "$FACTORY_CODE/scripts/repo.sh"
# shellcheck source=scripts/sandbox.sh
source "$FACTORY_CODE/scripts/sandbox.sh"
# shellcheck source=scripts/guard.sh
source "$FACTORY_CODE/scripts/guard.sh"
# shellcheck source=scripts/pipeline.sh
source "$FACTORY_CODE/scripts/pipeline.sh"
# shellcheck source=scripts/scheduler.sh
source "$FACTORY_CODE/scripts/scheduler.sh"
# shellcheck source=scripts/report.sh
source "$FACTORY_CODE/scripts/report.sh"

usage() {
  cat <<'EOF'
Uso: run.sh [opções]
  (sem opções) | --once   uma rodada, uma tarefa por projeto
  --dry-run               mostra o que rodaria; não altera nada
  --doctor                verifica dependências, config e repositórios
  --project NOME          restringe a rodada a um projeto
  --workers N             tarefas simultâneas nesta rodada
  --status                estado das tarefas
  --report                gera reports/latest.md
  --approve PROJ ID       aprova um item que exige aprovação
  --retry PROJ ID         zera tentativas e libera a tarefa
  --link PROJ ID PR       associa um PR existente à tarefa
EOF
}

main() {
  local action=once only="" workers="" a_proj="" a_id="" a_pr=""
  while (($#)); do
    case $1 in
      --once) action=once ;;
      --dry-run) action=dry-run ;;
      --doctor) action=doctor ;;
      --status) action=status ;;
      --report) action=report ;;
      --project) only=${2:?--project exige um nome}; shift ;;
      --workers) workers=${2:?--workers exige um número}; shift ;;
      --approve | --retry)
        action=${1#--}; a_proj=${2:?informe PROJ}; a_id=${3:?informe ID}; shift 2 ;;
      --link)
        action="link"; a_proj=${2:?informe PROJ}; a_id=${3:?informe ID}; a_pr=${4:?informe PR}; shift 3 ;;
      -h | --help) usage; return 0 ;;
      *) usage >&2; return 2 ;;
    esac
    shift
  done
  [[ -z $workers || $workers =~ ^[1-9][0-9]?$ ]] || die "--workers inválido"

  setup_path
  [[ $action == doctor ]] && { doctor; return; }
  require_tools git jq flock timeout setsid sha1sum sha256sum
  config_load || return 1
  [[ -z $only ]] || project_exists "$only" || die "projeto desconhecido: $only"

  case $action in
    once) scheduler_round "$only" "$workers" ;;
    dry-run) scheduler_dry_run "$only" ;;
    status) show_status ;;
    report) write_report && log "relatório: $FACTORY_HOME/reports/latest.md" ;;
    approve | retry | link)
      project_exists "$a_proj" || die "projeto desconhecido: $a_proj"
      valid_id "$a_id" || die "id inválido: $a_id"
      "cmd_$action" "$a_proj" "$a_id" "$a_pr" ;;
  esac
}

main "$@"
