# shellcheck shell=bash
# shellcheck disable=SC2016 # filtros jq em aspas simples são intencionais
# shellcheck disable=SC2034 # T_PROJ/T_ID/T_FILE são lidas por tset/task_block (pipeline.sh)
# Seleção (prioridade + envelhecimento), reconciliação com o GitHub, workers e comandos manuais.

WORKER_PIDS=()

note_project() { # PROJ NOTA PRÓXIMA
  ((DRY_RUN)) && return 0
  json_update "$(project_file "$1")" '.note = $n | .next = $x | .checked_at = $t' \
    --arg n "$2" --arg x "$3" --arg t "$(stamp)"
}

task_files() { # PROJ
  local f
  for f in "$STATE_DIR/tasks/$1"/*.json; do
    [[ $f == *.agent.json || $f == *.settings.json || ! -f $f ]] || printf '%s\n' "$f"
  done
}

# Fim do log do primeiro check reprovado que seja do GitHub Actions, já redigido.
ci_log_tail() { # PROJ VIEW_JSON
  local run
  run=$(jq -r '[.statusCheckRollup // [] | .[]
    | select((.conclusion // .state // "") | IN("FAILURE","TIMED_OUT","ERROR","STARTUP_FAILURE"))
    | (.detailsUrl // "") | capture("/actions/runs/(?<run>[0-9]+)") | .run][0] // empty' <<<"$2")
  [[ -n $run ]] || return 0
  timeout 60 gh run view "$run" --repo "$(repo_slug "$1")" --log-failed 2>/dev/null 8>&- 9>&- |
    redact | tail -c 4000
}

# PR aberto -> concluído, encerrado ou rework. Falha do gh mantém o estado.
reconcile_project() {
  local p=$1 f view state status owner failing review request head reason feedback id max seen newest log_tail
  owner=$(repo_slug "$p")
  owner=${owner%%/*}
  while IFS= read -r f <&4; do
    status=$(json_get "$f" .status)
    [[ $status != completed && $(json_get "$f" .closed) != true && -n $(json_get "$f" .pr) ]] || continue
    T_PROJ=$p T_FILE=$f id=$(json_get "$f" .id) T_ID=$id
    view=$(pr_view "$p" "$(json_get "$f" .pr)") || { log "[$p/$id] GitHub indisponível; estado mantido"; continue; }
    state=$(jq -r '.state // empty' <<<"$view")
    # merge e fechamento valem em qualquer estado; rework só para PR aguardando
    case $state in
      MERGED) task_complete "PR mergeado"; continue ;;
      CLOSED) task_closed; continue ;;
      OPEN) [[ $status == pr_open ]] || continue ;;
      *) continue ;;
    esac
    [[ $(jq -r '.headRefName // empty' <<<"$view") == "$(task_branch "$id")" ]] || continue
    head=$(jq -r '.headRefOid // empty' <<<"$view")
    failing=$(jq -r '[.statusCheckRollup // [] | .[]
      | select((.conclusion // .state // "") | IN("FAILURE","TIMED_OUT","ERROR","STARTUP_FAILURE"))
      | .name // .context // "check"] | join(", ")' <<<"$view")
    # só o dono do repositório é fonte de retorno, e cada pedido vale uma vez (feedback_seen).
    # O autor do PR não pode pedir mudanças a si mesmo, então "/factory rework" também vale.
    seen=$(json_get "$f" .feedback_seen)
    # todos os pedidos novos entram; uma aprovação posterior descarta os reviews anteriores a ela
    review=$(jq -c --arg o "$owner" --arg seen "$seen" '[.reviews // [] | .[] | select(.author.login == $o and .state != "PENDING")]
      | sort_by(.submittedAt) | .[((map(.state == "APPROVED") | rindex(true)) // -1) + 1:]
      | map(select((.submittedAt // "") > $seen
          and (.state == "CHANGES_REQUESTED" or ((.body // "") | contains("/factory rework"))))
        | {at: .submittedAt, body: (.body // "")})' <<<"$view")
    request=$(jq -c --arg o "$owner" --arg seen "$seen" '[.comments // [] | .[] | select(.author.login == $o
      and ((.body // "") | contains("/factory rework")) and (.createdAt // "") > $seen)
      | {at: .createdAt, body: .body}]' <<<"$view")
    request=$(jq -cs 'add | sort_by(.at)' <<<"$review $request")

    reason="" feedback=""
    if [[ $(jq -r '.mergeable // empty' <<<"$view") == CONFLICTING && $(json_get "$f" .handled_conflict) != "$head" ]]; then
      reason=conflict feedback="O PR tem conflitos com o branch padrão. Resolva os marcadores de conflito."
      tset '.handled_conflict = $h' --arg h "$head"
    elif [[ -n $failing && $(json_get "$f" .handled_ci) != "$head" ]]; then
      log_tail=$(ci_log_tail "$p" "$view")
      reason=ci feedback="CI falhou nos checks: $failing${log_tail:+$'\n'Fim do log:$'\n'$log_tail}"
      tset '.handled_ci = $h' --arg h "$head"
    fi
    if [[ $request != '[]' ]]; then
      reason=${reason:-review}
      feedback+=$'\n'"Pedido do dono do repositório:"$'\n'$(jq -r 'map(.body) | join("\n---\n")' <<<"$request")
      newest=$(jq -r 'map(.at) | max' <<<"$request")
      tset '.feedback_seen = $s' --arg s "$newest"
    fi
    [[ -n $reason ]] || continue
    # o retorno é salvo antes de conferir o teto, para --retry não perdê-lo
    tset '.status = "pending" | .resume_from = "agent" | .rework = $r | .request = $f | .feedback = null | .next_retry = 0' \
      --arg r "$reason" --arg f "$(redact <<<"$feedback")"
    max=$(peff "$p" max_attempts)
    if (($(json_get "$f" .attempts) >= max)); then
      task_block "PR precisa de rework, mas o limite de $max tentativas foi atingido"
      continue
    fi
    log "[$p/$id] rework agendado: $reason"
  done 4< <(task_files "$p")
}

dependency_done() { # PROJ DEP (id | projeto | projeto:id)
  local p=$1 dep=$2 f
  if [[ $dep == *:* ]]; then
    p=${dep%%:*} dep=${dep#*:}
  elif project_exists "$dep" 2>/dev/null; then
    # projeto inteiro: nenhuma tarefa dele em aberto e ao menos uma concluída
    local done_=0
    while IFS= read -r f; do
      case $(json_get "$f" .status) in
        completed) done_=1 ;;
        *) return 1 ;;
      esac
    done < <(task_files "$dep")
    ((done_))
    return
  fi
  valid_id "$dep" || return 1
  [[ $(json_get "$(task_file "$p" "$dep")" .status) == completed ]]
}

deps_ok() { # PROJ TEXTO
  local d
  while IFS= read -r d; do
    [[ -z $d ]] || dependency_done "$1" "$d" || return 1
  done < <(plist "$1" depends_on; item_depends "$2")
}

approval_ok() { # PROJ ID TEXTO
  [[ $(pcfg "$1" require_approval) != true ]] && ! item_needs_approval "$3" && return 0
  [[ $(json_get "$(task_file "$1" "$2")" .approved) == true ]]
}

# Tarefa interrompida, com retry vencido ou rework: tem precedência sobre itens novos.
# Sem PR, o item precisa continuar no backlog e desmarcado.
resumable_task() { # PROJ "ids abertos no backlog"
  local p=$1 open_ids=" $2 " f status attempts max resume retry_at id
  max=$(peff "$p" max_attempts)
  while IFS= read -r f; do
    status=$(json_get "$f" .status)
    attempts=$(json_get "$f" .attempts)
    resume=$(json_get "$f" .resume_from)
    id=$(json_get "$f" .id)
    [[ $(json_get "$f" .hold) == true ]] && continue
    case $status in
      running | validating | ready_to_commit | committed | pushed) ;;
      pending) [[ -n $resume && $resume != none ]] || continue ;;
      failed)
        retry_at=$(json_get "$f" .next_retry)
        (($(now) >= ${retry_at:-0})) || continue ;;
      *) continue ;;
    esac
    [[ -n $(json_get "$f" .pr) || $open_ids == *" $id "* ]] || continue
    if ((${attempts:-0} >= max)); then
      # interrompida já no teto: registra como falha definitiva
      ((DRY_RUN)) || [[ $status == failed ]] ||
        json_update "$f" '.status = "failed" | .reason = "limite de tentativas atingido" | .next_retry = 0'
      continue
    fi
    approval_ok "$p" "$id" "$(json_get "$f" .text)" || continue
    printf '%s\n' "$id"
    return 0
  done < <(task_files "$p")
  return 1
}

# Trabalho que ainda espera por uma pessoa ou por nova tentativa.
open_count() { # PROJ
  local p=$1 f n=0
  while IFS= read -r f; do
    [[ $(json_get "$f" .closed) != true ]] || continue
    case $(json_get "$f" .status) in
      completed) ;;
      pr_open) n=$((n + 1)) ;;
      *)
        if [[ $(json_get "$f" .hold) == true ]]; then
          n=$((n + 1))
        elif [[ $(json_get "$f" .status) == @(blocked|failed) && -d $(worktree_dir "$p" "$(json_get "$f" .id)") ]]; then
          n=$((n + 1))
        fi ;;
    esac
  done < <(task_files "$p")
  echo "$n"
}

# Decide o que fazer no projeto. Define PLAN_ID, PLAN_ITEM (JSON|null), PLAN_REASON e PLAN_SKIPS.
plan_project() { # PROJ
  local p=$1 last interval branch tmp items='[]' rc i n=0 text id f status remote prs open name hit max_open unsaved=0
  local -a ids=()
  local open_ids=""
  PLAN_ID="" PLAN_ITEM=null PLAN_REASON="" PLAN_SKIPS=()
  [[ $(pcfg "$p" enabled) == true ]] || { PLAN_REASON="desabilitado"; return 1; }
  [[ $(pcfg "$p" mode) != paused ]] || { PLAN_REASON="pausado"; return 1; }
  [[ -n $(plist "$p" validation) ]] || { PLAN_REASON="sem validações configuradas (publicação bloqueada)"; return 1; }
  last=$(json_get "$(project_file "$p")" .last_run)
  interval=$(pcfg "$p" min_interval_minutes)
  # intervalo 0 não compara horários: o relógio do WSL pode voltar um segundo
  if [[ -n $last && $interval != 0 ]] && jq -n -e --argjson l "$last" --argjson i "$interval" --argjson t "$(now)" '$t < $l + $i * 60' >/dev/null; then
    PLAN_REASON="intervalo mínimo de ${interval} min"
    return 1
  fi

  branch=$(default_branch "$p") || { PLAN_REASON="não foi possível consultar o remoto"; return 1; }
  if ! ((DRY_RUN)); then
    ensure_clone "$p" || { PLAN_REASON="clone/fetch falhou"; return 1; }
    reconcile_project "$p"
  fi

  tmp=$(mktemp)
  read_backlog "$p" "$branch" "$tmp"
  rc=$?
  if ((rc == 0)); then
    items=$(parse_backlog "$tmp")
    n=$(jq length <<<"$items")
  fi
  rm -f "$tmp"

  # itens marcados no branch padrão encerram a tarefa antes de contar o que está em aberto
  for ((i = 0; i < n; i++)); do
    id=$(item_id "$(jq -r ".[$i].text" <<<"$items")")
    ids+=("$id")
    if [[ $(jq -r ".[$i].checked" <<<"$items") != true ]]; then
      open_ids+=" $id"
      continue
    fi
    f=$(task_file "$p" "$id")
    status=$(json_get "$f" .status)
    if ! ((DRY_RUN)) && [[ $status == pr_open || $status == ready_to_commit ]]; then
      T_PROJ=$p T_ID=$id T_FILE=$f
      task_complete "item marcado no branch padrão"
    fi
  done

  if PLAN_ID=$(resumable_task "$p" "$open_ids"); then
    PLAN_REASON="retomada/rework no estágio $(json_get "$(task_file "$p" "$PLAN_ID")" .resume_from)"
    return 0
  fi
  PLAN_ID=""
  ((rc != 2)) || { PLAN_REASON="sem BACKLOG.md em origin/$branch"; return 1; }
  ((rc == 0)) || { PLAN_REASON="falha ao ler o BACKLOG.md"; return 1; }
  ((n > 0)) || { PLAN_REASON="backlog vazio"; return 1; }
  max_open=$(pcfg "$p" max_open)
  if (($(open_count "$p") >= ${max_open:-1})); then
    PLAN_REASON="limite de tarefas em aberto (max_open=${max_open:-1})"
    return 1
  fi

  open=""
  local -A seen=()
  for ((i = 0; i < n; i++)); do
    [[ $(jq -r ".[$i].checked" <<<"$items") != true ]] || continue
    text=$(jq -r ".[$i].text" <<<"$items")
    id=${ids[i]}
    f=$(task_file "$p" "$id")
    status=$(json_get "$f" .status)
    [[ -z ${seen[$id]:-} ]] || { PLAN_SKIPS+=("$id: item duplicado"); continue; }
    seen[$id]=1
    if [[ -n $status && ! ($status == pending && $(json_get "$f" .attempts) == "") ]]; then
      PLAN_SKIPS+=("$id: já em $status ($(json_get "$f" .reason))")
      continue
    fi
    if [[ $(pcfg "$p" mode) == maintenance ]] && ! item_is_maintenance "$text"; then
      PLAN_SKIPS+=("$id: fora do modo manutenção")
      continue
    fi
    if ! approval_ok "$p" "$id" "$text"; then
      PLAN_SKIPS+=("$id: aguardando aprovação")
      if ! ((DRY_RUN)); then
        json_update "$f" '.project = $p | .id = $i | .status = "pending" | .title = $t | .reason = "aguardando aprovação"' \
          --arg p "$p" --arg i "$id" --arg t "${text%%$'\n'*}"
      fi
      continue
    fi
    deps_ok "$p" "$text" || { PLAN_SKIPS+=("$id: dependência pendente"); continue; }

    # duplicidade no remoto e nos PRs; qualquer falha de consulta para o projeto
    remote=$(remote_head "$p" "$(task_branch "$id")") || { PLAN_REASON="falha ao consultar branches"; return 1; }
    prs=$(pr_by_head "$p" "$(task_branch "$id")") || { PLAN_REASON="falha ao consultar PRs (gh)"; return 1; }
    if [[ $(jq length <<<"$prs") != 0 ]]; then
      PLAN_SKIPS+=("$id: já existe PR #$(jq -r '.[0].number' <<<"$prs")")
      if ! ((DRY_RUN)); then
        adopt_pr "$p" "$id" "$text" "$branch" "$prs"
      elif [[ $(jq 'any(.[]; .state == "OPEN")' <<<"$prs") == true ]]; then
        unsaved=$((unsaved + 1)) # o dry-run não grava estado, mas o PR conta no limite
      fi
      continue
    fi
    if [[ -n $remote ]]; then
      PLAN_SKIPS+=("$id: branch remoto já existe sem PR (use --link ou apague o branch)")
      continue
    fi
    hit=""
    while IFS= read -r name; do
      [[ -n $name ]] || continue
      [[ -n $open ]] || open=$(open_prs "$p") || { PLAN_REASON="falha ao consultar PRs (gh)"; return 1; }
      hit=$(jq -r --arg n "$name" '[.[] | select(.headRefName | contains($n))][0].number // empty' <<<"$open")
      [[ -z $hit ]] || break
    done < <(item_openspec_names "$text")
    [[ -z $hit ]] || { PLAN_SKIPS+=("$id: PR #$hit já trata o change OpenSpec"); continue; }

    # PRs adotados neste laço também ocupam o limite
    if (($(open_count "$p") + unsaved >= ${max_open:-1})); then
      PLAN_REASON="limite de tarefas em aberto (max_open=${max_open:-1})"
      return 1
    fi
    PLAN_ID=$id
    PLAN_ITEM=$(jq -c --arg b "$branch" ".[$i] + {default_branch: \$b}" <<<"$items")
    PLAN_REASON=$(jq -r ".[$i].title" <<<"$items" | cut -c1-90)
    return 0
  done
  PLAN_REASON="nenhum item elegível"
  return 1
}

adopt_pr() { # PROJ ID TEXTO BRANCH_PADRÃO PRS
  local status
  status=$(jq -r 'if any(.[]; .state == "OPEN") then "pr_open" elif any(.[]; .state == "MERGED") then "completed" else "blocked" end' <<<"$5")
  json_update "$(task_file "$1" "$2")" '.project = $p | .id = $i | .status = $s | .title = $t | .text = $x
    | .default_branch = $d | .branch = $b | .pr = $prs[0].number | .pr_url = $prs[0].url | .resume_from = "none"
    | .closed = ($s == "blocked") | .attempts = 0 | .reason = "PR preexistente"' \
    --arg p "$1" --arg i "$2" --arg s "$status" --arg t "${3%%$'\n'*}" --arg x "$3" --arg d "$4" \
    --arg b "$(task_branch "$2")" --argjson prs "$5"
}

# prioridade + peso * horas sem rodar (teto de uma semana)
ordered_projects() { # [APENAS]
  local p last
  if [[ -n ${1:-} ]]; then printf '%s\n' "$1"; return; fi
  while IFS= read -r p; do
    last=$(json_get "$(project_file "$p")" .last_run)
    jq -rn --arg p "$p" --argjson pr "$(pcfg "$p" priority)" --argjson w "$(cfg '.global.aging_weight_per_hour')" \
      --argjson l "${last:-0}" --argjson t "$(now)" \
      '"\($pr + $w * ([($t - $l) / 3600, 168] | min)) \($p)"'
  done < <(projects_all) | sort -k1,1gr -k2,2 | cut -d' ' -f2
}

scheduler_dry_run() {
  local p s
  DRY_RUN=1
  while IFS= read -r p <&5; do
    if plan_project "$p"; then
      printf 'RODARIA  %-13s %s  %s\n' "$p" "$PLAN_ID" "$PLAN_REASON"
    else
      printf 'PULADO   %-13s %s\n' "$p" "$PLAN_REASON"
    fi
    for s in "${PLAN_SKIPS[@]}"; do printf '           - %s\n' "$s"; done
  done 5< <(ordered_projects "$1")
}

on_scheduler_signal() {
  trap '' INT TERM
  log "sinal recebido: encerrando workers"
  ((${#WORKER_PIDS[@]})) && kill -TERM "${WORKER_PIDS[@]}" 2>/dev/null
  kill_child
  wait
  exit 130
}

scheduler_round() { # [APENAS] [WORKERS]
  local only=$1 max=${2:-} p s pid running
  require_tools gh claude bwrap
  bwrap_usable || die "bwrap não funciona: nada será executado"
  claude_version_ok || die "claude anterior a $CLAUDE_MIN_VERSION: nada será executado"
  disk_ok || die "disco livre abaixo de $(min_free_gb) GiB: nada será executado"
  [[ -n $max ]] || max=$(cfg '.global.max_workers')
  mkdir -p "$STATE_DIR/locks" "$LOG_DIR" "$REPORT_DIR"
  exec 9>"$STATE_DIR/locks/scheduler.lock"
  flock -n 9 || { log "outra rodada em andamento; saindo"; return 3; }
  trap on_scheduler_signal INT TERM
  rotate_logs
  log "rodada iniciada (workers=$max)"

  while IFS= read -r p <&5; do
    while :; do
      running=()
      for pid in "${WORKER_PIDS[@]}"; do kill -0 "$pid" 2>/dev/null && running+=("$pid"); done
      WORKER_PIDS=("${running[@]}")
      ((${#WORKER_PIDS[@]} < max)) && break
      wait -n
    done
    # o planejamento usa o lock do projeto para não disputar com outra execução
    exec 8>"$STATE_DIR/locks/$p.lock"
    if ! flock -n 8; then
      log "[$p] ocupado; pulado"
      exec 8>&-
      continue
    fi
    if plan_project "$p"; then
      for s in "${PLAN_SKIPS[@]}"; do log "[$p]   - $s"; done
      note_project "$p" "" "$PLAN_ID"
      exec 8>&- # o worker readquire e mantém o lock
      (run_task "$p" "$PLAN_ID" "$PLAN_ITEM") 5<&- &
      WORKER_PIDS+=("$!")
    else
      log "[$p] pulado: $PLAN_REASON"
      for s in "${PLAN_SKIPS[@]}"; do log "[$p]   - $s"; done
      note_project "$p" "$PLAN_REASON" ""
      exec 8>&-
    fi
  done 5< <(ordered_projects "$only")
  wait
  write_report
  log "rodada concluída"
}

with_project_lock() { # PROJ
  mkdir -p "$STATE_DIR/locks"
  exec 8>"$STATE_DIR/locks/$1.lock"
  flock -n 8 || die "há uma execução ativa em $1"
}

cmd_approve() { # PROJ ID
  with_project_lock "$1"
  json_update "$(task_file "$1" "$2")" '.project = $p | .id = $i | .approved = true | .status //= "pending"
    | if .reason == "aguardando aprovação" then .reason = null else . end' --arg p "$1" --arg i "$2"
  log "[$1/$2] aprovada"
}

# Recomeça uma tarefa bloqueada do que está no remoto. O que existia localmente (worktree com
# mudanças e commits não publicados) é preservado fora do caminho; se não der, aborta.
reset_blocked_task() { # PROJ ID ARQUIVO
  local p=$1 id=$2 f=$3 wt branch tag dirty tip
  wt=$(worktree_dir "$p" "$id")
  branch=$(task_branch "$id")
  tag=$id-$(date +%Y%m%d%H%M%S)-$$
  if [[ -d $wt ]]; then
    dirty=$(wt_git "$p" "$id" status --porcelain) || dirty=ilegível
    if [[ -n $dirty || -e $(git_dir_of "$p" "$id")/MERGE_HEAD ]] || ! clone_git "$p" worktree remove "$wt" 2>/dev/null; then
      mkdir -p "$STATE_DIR/quarantine"
      mv "$wt" "$STATE_DIR/quarantine/$p-$tag" || die "não foi possível preservar a worktree"
      log "[$p/$id] worktree anterior preservada em $STATE_DIR/quarantine/$p-$tag"
    fi
  fi
  if [[ -d $(clone_dir "$p")/.git ]]; then
    clone_git "$p" worktree prune || die "git worktree prune falhou; nada foi liberado"
    if tip=$(clone_git "$p" rev-parse -q --verify "refs/heads/$branch"); then
      clone_git "$p" update-ref "refs/factory-quarantine/$tag" "$tip" || die "não foi possível preservar o commit anterior"
      clone_git "$p" update-ref -d "refs/heads/$branch" "$tip" || die "não foi possível remover o branch $branch"
    fi
  fi
  rm -f "$STATE_DIR/tasks/$p/$id".{baseline,files}
  json_update "$f" '.resume_from = "agent" | .merge_head = null | .commit = null | .validated_tree = null
    | .handled_conflict = null'
}

cmd_retry() { # PROJ ID
  local f
  with_project_lock "$1"
  f=$(task_file "$1" "$2")
  [[ -s $f ]] || die "tarefa sem estado: $2"
  [[ $(json_get "$f" .closed) != true ]] || die "PR fechado: tarefa encerrada"
  case $(json_get "$f" .status) in pr_open | completed) die "tarefa já publicada ou concluída" ;; esac
  [[ -n $(json_get "$f" .attempts) ]] || die "tarefa ainda não executada; nada a repetir"
  [[ $(json_get "$f" .status) != blocked ]] || reset_blocked_task "$1" "$2" "$f"
  json_update "$f" '.status = "pending" | .attempts = 0 | .next_retry = 0 | .hold = false | .reason = null
    | .resume_from = (if (.resume_from // "none") == "none" then "agent" else .resume_from end)'
  log "[$1/$2] liberada para nova tentativa"
}

cmd_link() { # PROJ ID PR
  local view branch tmp items i n text=""
  [[ $3 =~ ^[0-9]+$ ]] || die "PR deve ser um número"
  require_tools gh
  with_project_lock "$1"
  view=$(pr_view "$1" "$3") || die "não foi possível ler o PR #$3"
  branch=$(default_branch "$1") || die "não foi possível consultar o remoto"
  ensure_clone "$1" || die "clone/fetch falhou"
  tmp=$(mktemp)
  read_backlog "$1" "$branch" "$tmp" || { rm -f "$tmp"; die "não foi possível ler o BACKLOG.md"; }
  items=$(parse_backlog "$tmp")
  rm -f "$tmp"
  n=$(jq length <<<"$items")
  for ((i = 0; i < n; i++)); do
    if [[ $(item_id "$(jq -r ".[$i].text" <<<"$items")") == "$2" ]]; then
      text=$(jq -r ".[$i].text" <<<"$items")
      break
    fi
  done
  [[ -n $text ]] || die "item $2 não está no BACKLOG.md de $branch"
  json_update "$(task_file "$1" "$2")" '.project = $p | .id = $i | .status = "pr_open" | .resume_from = "none"
    | .pr = $v.number | .pr_url = $v.url | .branch = $v.headRefName | .attempts //= 0 | .hold = false | .closed = false
    | .text = $x | .title = $t | .default_branch = $d | .reason = "associado com --link"' \
    --arg p "$1" --arg i "$2" --argjson v "$view" --arg x "$text" --arg t "${text%%$'\n'*}" --arg d "$branch"
  log "[$1/$2] associada ao PR #$3"
  [[ $(jq -r .headRefName <<<"$view") == "$(task_branch "$2")" ]] ||
    log "[$1/$2] branch do PR não é $(task_branch "$2"): só merge/fechamento serão acompanhados"
}
