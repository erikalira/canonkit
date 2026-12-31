# shellcheck shell=bash
# Git remoto, clones próprios, worktrees, GitHub (gh) e leitura do BACKLOG.md.

GIT_BASE=${FACTORY_GIT_BASE:-https://github.com/}

repo_slug() { pcfg "$1" repo; }
repo_url() { printf '%s%s.git' "$GIT_BASE" "$(repo_slug "$1")"; }
clone_dir() { printf '%s/repos/%s' "$STATE_DIR" "$1"; }
worktree_dir() { printf '%s/worktrees/%s/%s' "$STATE_DIR" "$1" "$2"; }
git_dir_of() { printf '%s/.git/worktrees/%s' "$(clone_dir "$1")" "$2"; }
task_branch() { printf 'claude/factory/%s' "$1"; }

# git com credencial do gh apenas para github; nunca roda hooks (ver sandbox.sh para commit).
git_safe() {
  local -a auth=()
  [[ $GIT_BASE == https://github.com/ ]] &&
    auth=(-c credential.helper= -c 'credential.helper=!gh auth git-credential')
  timeout 900 git "${auth[@]}" -c core.hooksPath=/dev/null -c core.fsmonitor=false "$@"
}

# git na worktree com git-dir explícito: o arquivo .git da worktree não é confiável.
wt_git() { # wt_git PROJ ID args...
  local p=$1 id=$2
  shift 2
  git_safe --git-dir="$(git_dir_of "$p" "$id")" --work-tree="$(worktree_dir "$p" "$id")" \
    -C "$(worktree_dir "$p" "$id")" "$@"
}
clone_git() { # clone_git PROJ args...
  local p=$1
  shift
  git_safe --git-dir="$(clone_dir "$p")/.git" "$@"
}

default_branch() {
  local out
  out=$(git_safe ls-remote --symref "$(repo_url "$1")" HEAD 2>/dev/null) || return 1
  out=$(sed -n 's#^ref: refs/heads/\(.*\)\tHEAD$#\1#p' <<<"$out")
  [[ -n $out && $out != -* ]] && printf '%s\n' "$out"
}

remote_head() { # sha do branch remoto ou vazio; falha se a consulta falhar
  local out
  out=$(git_safe ls-remote "$(repo_url "$1")" "refs/heads/$2") || return 1
  printf '%s' "${out%%[[:space:]]*}"
}

ensure_clone() {
  local p=$1 dir
  dir=$(clone_dir "$p")
  if [[ ! -d $dir/.git ]]; then
    mkdir -p "$(dirname "$dir")"
    git_safe clone --quiet --no-checkout "$(repo_url "$p")" "$dir" || return 1
  fi
  clone_git "$p" fetch --quiet --prune "$(repo_url "$p")" '+refs/heads/*:refs/remotes/origin/*'
}

# Escreve o BACKLOG.md do branch padrão em $3. 0=ok, 2=não existe, 1=falha.
read_backlog() {
  local p=$1 branch=$2 out=$3 err
  if ((DRY_RUN)); then
    err=$(mktemp)
    if gh api "repos/$(repo_slug "$p")/contents/BACKLOG.md?ref=$branch" \
      -H 'Accept: application/vnd.github.raw' >"$out" 2>"$err"; then
      rm -f "$err"
      return 0
    fi
    local rc=1
    grep -q 'HTTP 404' "$err" && rc=2
    rm -f "$err"
    return "$rc"
  fi
  local tree
  tree=$(clone_git "$p" ls-tree --name-only "refs/remotes/origin/$branch" -- BACKLOG.md) || return 1
  [[ -n $tree ]] || return 2
  clone_git "$p" show "refs/remotes/origin/$branch:BACKLOG.md" >"$out"
}

# Saída: array JSON de {checked, line, title, text}. Ignora blocos de código.
parse_backlog() {
  awk '
    function flush() { if (have) { printf "\036%d\037%d\037%s", checked, line, text; have = 0 } }
    /^(```|~~~)/ { flush(); fence = !fence; next }
    fence { next }
    /^- \[[ xX]\] / { flush(); have = 1; checked = ($0 ~ /^- \[[xX]\]/); line = NR; text = substr($0, 7); next }
    have && /^[ \t]+[^ \t]/ { text = text "\n" $0; next }
    have && /^[ \t]*$/ { next }
    { flush() }
    END { flush() }
  ' "$1" | jq -R -s -c '
    split("\u001e")[1:] | map(split("\u001f") |
      {checked: (.[0] == "1"), line: (.[1] | tonumber), text: (.[2] | rtrimstr("\n"))}
      | .title = (.text | split("\n")[0]))'
}

# id estável: marcador <!-- id: x --> ou slug + hash da primeira linha.
item_id() {
  local text=$1 title explicit norm slug hash
  explicit=$(grep -oE '<!--[[:space:]]*id:[[:space:]]*[a-z0-9][a-z0-9._-]{0,60}[[:space:]]*-->' <<<"$text" |
    head -n1 | sed -E 's/<!--[[:space:]]*id:[[:space:]]*//; s/[[:space:]]*-->$//')
  if [[ -n $explicit ]] && valid_id "$explicit" && [[ $explicit != *.lock && $explicit != *. ]]; then
    printf '%s\n' "$explicit"
    return
  fi
  title=${text%%$'\n'*}
  norm=$(sed -E 's/<!--[^>]*-->//g; s/[[:space:]]+/ /g; s/^ //; s/ $//' <<<"$title")
  slug=$(LC_ALL=C tr '[:upper:]' '[:lower:]' <<<"$norm" | LC_ALL=C tr -cs 'a-z0-9' '-' | cut -c1-32 | sed 's/^-*//; s/-*$//')
  hash=$(printf '%s' "$norm" | sha1sum | cut -c1-8)
  printf '%s%s\n' "${slug:+$slug-}" "$hash"
}

item_needs_approval() { grep -qE '<!--[[:space:]]*requires-approval[[:space:]]*-->' <<<"$1"; }
item_is_maintenance() {
  grep -qiE '(\[|#)(bug|security|test|maintenance)\b|^(bug|security|test|maintenance):' <<<"$1"
}
item_depends() { # ids, um por linha (id ou projeto:id)
  grep -oE '<!--[[:space:]]*depends:[^>]*-->' <<<"$1" |
    sed -E 's/<!--[[:space:]]*depends:[[:space:]]*//; s/[[:space:]]*-->$//; s/[, ]+/\n/g' | sed '/^$/d'
}
# shellcheck disable=SC2016 # crases literais do Markdown
item_openspec_names() {
  {
    grep -oE 'openspec/changes/[a-z0-9][a-z0-9-]+' <<<"$1" | sed 's#openspec/changes/##'
    grep -oE 'change `[a-z0-9][a-z0-9-]+`' <<<"$1" | sed -E 's/change `//; s/`$//'
  } | grep -vx archive | sort -u
}

# tick_backlog ARQUIVO ID: imprime o arquivo com o item marcado. Falha se não achar.
tick_backlog() {
  local file=$1 want=$2 items line="" i n
  items=$(parse_backlog "$file") || return 1
  n=$(jq length <<<"$items")
  for ((i = 0; i < n; i++)); do
    if [[ $(item_id "$(jq -r ".[$i].text" <<<"$items")") == "$want" ]]; then
      line=$(jq -r ".[$i].line" <<<"$items")
      break
    fi
  done
  [[ -n $line ]] || return 1
  awk -v n="$line" 'NR == n { sub(/^- \[ \]/, "- [x]") } { print }' "$file"
}

# --- GitHub: resposta ausente ou erro nunca é sucesso ---
gh_json() {
  local out
  out=$(timeout 60 gh "$@" 8>&- 9>&-) || return 1
  jq -e . >/dev/null 2>&1 <<<"$out" || return 1
  printf '%s\n' "$out"
}
pr_by_head() { gh_json pr list --repo "$(repo_slug "$1")" --head "$2" --state all --json number,state,url,headRefName,isDraft; }
open_prs() { gh_json pr list --repo "$(repo_slug "$1")" --state open --limit 200 --json number,headRefName,url; }
pr_view() {
  gh_json pr view "$2" --repo "$(repo_slug "$1")" \
    --json number,state,url,headRefName,headRefOid,mergeable,statusCheckRollup,reviews,comments
}
