# shellcheck shell=bash
# Caminhos, logs, redação de segredos, estado JSON, locks e processos com prazo.

STATE_DIR=$FACTORY_HOME/state
LOG_DIR=$FACTORY_HOME/logs
export REPORT_DIR=$FACTORY_HOME/reports
DRY_RUN=0
RUN_LOG=""
CHILD_PID=""
KILL_GRACE=${FACTORY_KILL_GRACE:-10}
export GIT_TERMINAL_PROMPT=0
# A fábrica não tem credencial do GitHub: nem herda a do usuário, nem faz git pela rede
# (tudo passa pelo broker; o git daqui só toca arquivos locais).
unset GH_TOKEN GITHUB_TOKEN GH_ENTERPRISE_TOKEN SSH_AUTH_SOCK SSH_AGENT_PID
export GH_CONFIG_DIR=/nonexistent GIT_ALLOW_PROTOCOL=file

now() { date +%s; }
stamp() { date '+%Y-%m-%dT%H:%M:%S%z'; }

redact() {
  sed -u -E \
    -e 's/(gh[pousr]_)[A-Za-z0-9]{8,}/\1***/g' \
    -e 's/github_pat_[A-Za-z0-9_]{8,}/github_pat_***/g' \
    -e 's/sk-[A-Za-z0-9_-]{12,}/sk-***/g' \
    -e 's/AKIA[0-9A-Z]{16}/AKIA***/g' \
    -e 's/xox[baprs]-[A-Za-z0-9-]{8,}/xox-***/g' \
    -e 's/([Aa]uthorization: *([Bb]earer|token|[Bb]asic) +)[^ "]+/\1***/g' \
    -e 's#(://[^/:@ "]+:)[^@ "]+@#\1***@#g' \
    -e 's/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/***JWT***/g' \
    -e 's/-----BEGIN [A-Z ]*PRIVATE KEY-----.*-----END [A-Z ]*PRIVATE KEY-----/***CHAVE***/g' \
    -e '/-----BEGIN [A-Z ]*PRIVATE KEY-----/,/-----END [A-Z ]*PRIVATE KEY-----/c\***CHAVE***'
}

log() {
  local line
  line="$(stamp) $*"
  printf '%s\n' "$line" | redact >&2
  ((DRY_RUN)) && return 0
  mkdir -p "$LOG_DIR"
  printf '%s\n' "$line" | redact >>"$LOG_DIR/scheduler.log"
  [[ -z $RUN_LOG ]] || printf '%s\n' "$line" | redact >>"$RUN_LOG"
}

die() { printf 'erro: %s\n' "$*" >&2; exit 2; }

require_tools() {
  local t
  for t in "$@"; do command -v "$t" >/dev/null || die "dependência ausente: $t"; done
}

# PATH sem montagens do Windows; acrescenta toolchains do usuário quando faltam (cron).
setup_path() {
  local entry clean="" node_bin
  local IFS=:
  for entry in $PATH; do
    [[ -z $entry || $entry == /mnt/* ]] && continue
    clean+=${clean:+:}$entry
  done
  unset IFS
  PATH=$clean
  if ! command -v node >/dev/null && [[ -d $HOME/.nvm/versions/node ]]; then
    node_bin=$(find "$HOME/.nvm/versions/node" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -n1)
    [[ -z $node_bin ]] || PATH=$node_bin/bin:$PATH
  fi
  for entry in "$HOME/.local/bin" "$HOME/.cargo/bin"; do
    [[ -d $entry && :$PATH: != *":$entry:"* ]] && PATH=$PATH:$entry
  done
  export PATH
}

# .agent e .settings colidem com os arquivos de estado <id>.agent.json e <id>.settings.json
valid_id() { [[ $1 =~ ^[a-z0-9][a-z0-9._-]{0,60}$ && $1 != *..* && $1 != *.agent && $1 != *.settings ]]; }

# --- estado (um JSON por tarefa, escrita atômica) ---
task_file() { printf '%s/tasks/%s/%s.json' "$STATE_DIR" "$1" "$2"; }
project_file() { printf '%s/projects/%s.json' "$STATE_DIR" "$1"; }

# json_update ARQUIVO FILTRO [args do jq...]
json_update() {
  local file=$1 filter=$2 tmp src
  shift 2
  mkdir -p "$(dirname "$file")"
  tmp=$(mktemp "$file.XXXXXX") || return 1
  src=$file
  [[ -s $src ]] || src=/dev/null
  if jq -n "$@" --slurpfile _cur "$src" "(\$_cur[0] // {}) | $filter" >"$tmp"; then
    mv -f "$tmp" "$file"
  else
    rm -f "$tmp"
    return 1
  fi
}

json_get() { [[ -s $1 ]] && jq -r "$2 // empty" "$1"; }

# --- processos com prazo, em grupo próprio e sem herdar os locks (fd 8 e 9) ---
kill_child() {
  [[ -n $CHILD_PID ]] || return 0
  local i
  kill -TERM -- "-$CHILD_PID" 2>/dev/null
  for ((i = 0; i < KILL_GRACE * 10; i++)); do
    kill -0 -- "-$CHILD_PID" 2>/dev/null || break
    sleep 0.1
  done
  kill -KILL -- "-$CHILD_PID" 2>/dev/null
  CHILD_PID=""
}

# run_bounded SEGUNDOS STDOUT STDERR cmd...
run_bounded() {
  local secs=$1 out=$2 err=$3 rc
  shift 3
  setsid timeout --kill-after="$KILL_GRACE" "$secs" "$@" </dev/null >"$out" 2>"$err" 8>&- 9>&- &
  CHILD_PID=$!
  wait "$CHILD_PID"
  rc=$?
  kill -KILL -- "-$CHILD_PID" 2>/dev/null # sobras do grupo
  CHILD_PID=""
  return "$rc"
}

append_log() { # append_log TÍTULO ARQUIVO
  [[ -n $RUN_LOG && -f $2 ]] || return 0
  {
    printf -- '--- %s ---\n' "$1"
    tail -c 200000 "$2" | redact
  } >>"$RUN_LOG"
}

rotate_logs() {
  [[ -d $LOG_DIR ]] || return 0
  find "$LOG_DIR" -type f -name '*.log' -mtime "+$(cfg '.global.log_retention_days')" -delete
  local main=$LOG_DIR/scheduler.log
  if [[ -f $main ]] && (($(stat -c %s "$main") > 5000000)); then
    mv -f "$main" "$LOG_DIR/scheduler-$(date +%Y%m%d%H%M%S).log"
  fi
}
