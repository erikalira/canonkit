# shellcheck shell=bash
# Carga e validação estrita do config.json (falha fechada).

CONFIG_FILE=${FACTORY_CONFIG:-$FACTORY_HOME/config.json}

# shellcheck disable=SC2016
CONFIG_CHECK='
def keys_in($allowed; $where): (keys - $allowed)[] | "\($where): chave desconhecida \(.)";
def need(cond; msg): if cond then empty else msg end;
def posnum: type == "number" and . > 0;
def natnum: type == "number" and . >= 0 and . == floor;
def strs: type == "array" and all(.[]; type == "string" and length > 0);
def budget: . == null or posnum;
need(type == "object"; "raiz deve ser um objeto"),
keys_in(["global","projects"]; "raiz"),
(.global // {} |
  keys_in(["max_workers","timeout_minutes","max_attempts","backoff_minutes","log_retention_days",
           "aging_weight_per_hour","model","budget_usd","max_files","max_file_kb","max_total_kb",
           "min_free_gb"]; "global"),
  need(.min_free_gb == null or (.min_free_gb | type == "number" and . >= 0); "global.min_free_gb"),
  need(.max_workers | natnum and . >= 1; "global.max_workers"),
  need(.timeout_minutes | posnum; "global.timeout_minutes"),
  need(.max_attempts | natnum and . >= 1; "global.max_attempts"),
  need(.backoff_minutes | type == "number" and . >= 0; "global.backoff_minutes"),
  need(.log_retention_days | natnum; "global.log_retention_days"),
  need(.aging_weight_per_hour | type == "number" and . >= 0; "global.aging_weight_per_hour"),
  need(.max_files | natnum and . >= 1; "global.max_files"),
  need(.max_file_kb | natnum and . >= 1; "global.max_file_kb"),
  need(.max_total_kb | natnum and . >= 1; "global.max_total_kb"),
  need(.model == null or (.model | type == "string" and test("^[A-Za-z0-9._\\[\\]-]+$")); "global.model"),
  need(.budget_usd | budget; "global.budget_usd")),
need((.projects | type) == "object" and (.projects | length) > 0; "projects vazio"),
(.projects // {} | to_entries[] | .key as $n | .value |
  need($n | test("^[a-z0-9][a-z0-9-]*$"); "nome de projeto inválido: \($n)"),
  keys_in(["repo","enabled","priority","mode","timeout_minutes","min_interval_minutes","setup","validation",
           "allow","max_attempts","budget_usd","require_approval","depends_on","protected_paths",
           "review_paths","external_validations","validation_network","max_open"]; $n),
  need(.max_open == null or (.max_open | natnum and . >= 1); "\($n).max_open"),
  need(.repo | type == "string" and test("^[A-Za-z0-9][A-Za-z0-9_-]*/[A-Za-z0-9][A-Za-z0-9._-]*$"); "\($n).repo"),
  need(.enabled | type == "boolean"; "\($n).enabled"),
  need(.priority | type == "number"; "\($n).priority"),
  need(.mode | IN("active","maintenance","supervised","paused"); "\($n).mode"),
  need(.timeout_minutes == null or (.timeout_minutes | posnum); "\($n).timeout_minutes"),
  need(.min_interval_minutes | type == "number" and . >= 0; "\($n).min_interval_minutes"),
  need(.setup | strs; "\($n).setup"),
  need(.validation | strs; "\($n).validation"),
  need(.allow | type == "object" and (keys == ["commit","pr","push"]) and all(.[]; type == "boolean"); "\($n).allow"),
  need((.allow.push | not) or .allow.commit; "\($n): push exige commit"),
  need((.allow.pr | not) or .allow.push; "\($n): pr exige push"),
  need(.max_attempts == null or (.max_attempts | natnum and . >= 1); "\($n).max_attempts"),
  need(.budget_usd | budget; "\($n).budget_usd"),
  need(.require_approval | type == "boolean"; "\($n).require_approval"),
  need(.depends_on | strs; "\($n).depends_on"),
  need(.protected_paths | strs; "\($n).protected_paths"),
  need(.review_paths | strs; "\($n).review_paths"),
  need(.external_validations | strs; "\($n).external_validations"),
  need(.validation_network | type == "boolean"; "\($n).validation_network"))
'

config_load() {
  local errors
  [[ -r $CONFIG_FILE ]] || { printf 'erro: config ausente: %s\n' "$CONFIG_FILE" >&2; return 1; }
  if ! errors=$(jq -r "$CONFIG_CHECK" "$CONFIG_FILE" 2>&1); then
    printf 'erro: config inválida: %s\n' "$errors" >&2
    return 1
  fi
  if [[ -n $errors ]]; then
    printf 'erro: config inválida:\n%s\n' "$errors" >&2
    return 1
  fi
}

cfg() { jq -r "$1 // empty" "$CONFIG_FILE"; }
projects_all() { jq -r '.projects | keys[]' "$CONFIG_FILE"; }
project_exists() { jq -e --arg p "$1" '.projects | has($p)' "$CONFIG_FILE" >/dev/null; }
# pcfg PROJ CHAVE: valor escalar ("false" é preservado)
pcfg() { jq -r --arg p "$1" ".projects[\$p].$2 | if . == null then empty else . end" "$CONFIG_FILE"; }
plist() { jq -r --arg p "$1" ".projects[\$p].$2[]" "$CONFIG_FILE"; }
min_free_gb() { jq -r '.global.min_free_gb // 5' "$CONFIG_FILE"; }
free_kb() { df -Pk "$FACTORY_HOME" | awk 'NR == 2 {print $4}'; }
disk_ok() { awk -v f="$(free_kb)" -v m="$(min_free_gb)" 'BEGIN { exit !(f >= m * 1048576) }'; }
# valor do projeto com fallback global
peff() { jq -r --arg p "$1" "(.projects[\$p].$2 // .global.$2) | if . == null then empty else . end" "$CONFIG_FILE"; }
timeout_secs() { jq -r --arg p "$1" '((.projects[$p].timeout_minutes // .global.timeout_minutes) * 60) | ceil' "$CONFIG_FILE"; }
