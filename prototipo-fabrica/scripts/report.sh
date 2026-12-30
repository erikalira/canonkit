# shellcheck shell=bash
# --status, --report e --doctor.

all_tasks_json() {
  local -a files=()
  local f
  for f in "$STATE_DIR"/tasks/*/*.json; do
    [[ -f $f && $f != *.agent.json && $f != *.settings.json ]] && files+=("$f")
  done
  if ((${#files[@]})); then jq -s . "${files[@]}"; else echo '[]'; fi
}

show_status() {
  all_tasks_json | jq -r '
    if length == 0 then "nenhuma tarefa registrada" else
      .[] | "\(.project)\t\(.id)\t\(.status)\ttentativas=\(.attempts // 0)\t\(.pr_url // .reason // "")"
    end' | redact
}

write_report() {
  local tmp p note next
  mkdir -p "$REPORT_DIR"
  tmp=$(mktemp "$REPORT_DIR/latest.XXXXXX")
  {
    printf '# Fábrica: relatório de %s\n' "$(stamp)"
    all_tasks_json | jq -r '
      def line: "- \(.project) `\(.id)`: \(.title // "" | .[0:90])";
      def section($t; f): "\n## \($t)", ([.[] | f] | if length == 0 then "- nada" else .[] end);
      section("Implementado (mergeado ou pronto para você)";
        select(.status == "completed" or .status == "ready_to_commit" or .status == "committed")
        | "\(line) [\(.status)] custo US$ \(.cost_usd // 0)"),
      section("PRs abertos";
        select(.status == "pr_open") | "\(line) \(.pr_url // "")"
        + (if (.awaiting_external // [] | length) > 0 then " (aguardando validação: \(.awaiting_external | join(", ")))" else "" end)
        + " custo US$ \(.cost_usd // 0), tokens \(.tokens.input // 0)/\(.tokens.output // 0), agente \(.agent_seconds // 0)s"),
      section("Bloqueadas"; select(.status == "blocked") | "\(line): \(.reason // "")"),
      section("Falhas recorrentes"; select(.status == "failed" and (.attempts // 0) >= 2)
        | "\(line): \(.reason // "") (\(.attempts) tentativas)"),
      section("Decisões que dependem de você";
        select(.status == "blocked" or (.hold == true) or (.reason == "aguardando aprovação")
          or ((.reason // "") | test("sua decisão|à mão")) or ((.awaiting_external // []) | length) > 0)
        | if .status == "pr_open" and ((.reason // "") | contains("à mão")) then "\(line) \(.pr_url // ""): \(.reason)"
          elif .reason == "aguardando aprovação" then "\(line): run.sh --approve \(.project) \(.id)"
          elif .closed == true then "\(line): PR fechado; apague o item ou o estado se quiser refazer"
          elif ((.reason // "") | contains("sua decisão")) then "\(line) \(.pr_url // ""): \(.reason)"
          elif .status == "blocked" then "\(line): revisar; run.sh --retry \(.project) \(.id)"
          elif .status == "pr_open" then "\(line): validar fora da fábrica (\(.awaiting_external | join(", ")))"
          else "\(line): \(.reason // "")" end)'
    printf '\n## Projetos sem backlog\n'
    local none=1
    while IFS= read -r p; do
      note=$(json_get "$(project_file "$p")" .note)
      [[ $note == *'sem BACKLOG'* || $note == 'backlog vazio' ]] && { printf -- '- %s: %s\n' "$p" "$note"; none=0; }
    done < <(projects_all)
    ((none)) && echo '- nada'
    printf '\n## Próximas tarefas e situação por projeto\n'
    while IFS= read -r p; do
      note=$(json_get "$(project_file "$p")" .note)
      next=$(json_get "$(project_file "$p")" .next)
      printf -- '- %s: %s\n' "$p" "${next:+selecionada $next}${note:-}"
    done < <(projects_all)
  } | redact >"$tmp"
  mv -f "$tmp" "$REPORT_DIR/latest.md"
}

doctor() {
  local blockers=0 t p flag help
  ok() { printf 'ok    %s\n' "$*"; }
  warn() { printf 'aviso %s\n' "$*"; }
  bad() { printf 'ERRO  %s\n' "$*"; blockers=$((blockers + 1)); }

  if ((BASH_VERSINFO[0] >= 5)); then ok "bash $BASH_VERSION"; else bad "bash >= 5 necessário"; fi
  for t in git jq python3 claude node bwrap socat flock timeout setsid sha1sum sha256sum; do
    if command -v "$t" >/dev/null; then
      ok "$t: $(command -v "$t")"
    else
      bad "$t ausente"
    fi
  done
  for t in npm uv cargo; do command -v "$t" >/dev/null || warn "$t ausente (projetos que o usam vão falhar)"; done
  command -v jq >/dev/null || return 1

  if command -v claude >/dev/null; then
    help=$(claude --help 2>/dev/null)
    for flag in --permission-prompts --json-schema --settings --strict-mcp-config --max-budget-usd; do
      grep -q -- "$flag" <<<"$help" || bad "claude sem a flag $flag (atualize o Claude Code)"
    done
    claude_version_ok || bad "claude anterior a $CLAUDE_MIN_VERSION: não bloqueia acesso fora da worktree"
  fi
  local ping
  if ping=$(broker_json ping) && [[ $(jq -r '.protocol // empty' <<<"$ping") != "$BROKER_PROTOCOL" ]]; then
    bad "o broker instalado fala outra versão do protocolo: rode o setup.sh de novo"
  elif [[ -n $ping ]]; then
    ok "broker de credenciais responde (dry-run global: $(jq -r .dry_run <<<"$ping"))"
  else
    bad "broker de credenciais indisponível (systemctl status factory-broker.socket; você está no grupo factory-client?)"
  fi
  if bwrap_usable; then ok "bwrap funciona"; else bad "bwrap não funciona (user namespaces/AppArmor)"; fi
  if git config --global user.name >/dev/null && git config --global user.email >/dev/null; then
    ok "identidade git configurada"
  else
    bad "git user.name/user.email ausentes"
  fi
  [[ $(git config --global --type=bool commit.gpgsign) != true ]] || bad "commit.gpgsign ativo: commits automáticos falharão"
  if config_load; then
    ok "config.json válida"
    if disk_ok; then
      ok "disco livre: $(($(free_kb) / 1048576)) GiB"
    else
      bad "pouco disco: $(($(free_kb) / 1048576)) GiB (mínimo $(min_free_gb))"
    fi
    while IFS= read -r p; do
      [[ $(pcfg "$p" enabled) == true ]] || { warn "$p: desabilitado"; continue; }
      [[ -n $(plist "$p" validation) ]] || warn "$p: sem validações, não será executado"
      if [[ ! -d $(clone_dir "$p")/.git ]]; then
        warn "$p: ainda sem clone próprio (criado na primeira rodada)"
      elif clone_git "$p" rev-parse --git-dir >/dev/null 2>&1; then
        ok "$p: clone presente"
      else
        bad "$p: clone corrompido em $(clone_dir "$p")"
      fi
      if default_branch "$p" >/dev/null; then
        if [[ $(jq -r --arg r "$(repo_slug "$p")" '.repos[$r].write' <<<"$ping") == true ]]; then
          ok "$p: remoto acessível, escrita habilitada"
        else
          warn "$p: remoto acessível, escrita desligada (dry-run na política do broker)"
        fi
      else
        warn "$p: remoto $(repo_slug "$p") inacessível pelo broker (fora da lista ou App sem acesso)"
      fi
    done < <(projects_all)
  else
    bad "config inválida"
  fi
  printf '%s bloqueio(s)\n' "$blockers"
  ((blockers == 0))
}
