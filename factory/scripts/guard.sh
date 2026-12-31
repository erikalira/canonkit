# shellcheck shell=bash
# Verificações antes de publicar. Qualquer achado bloqueia a tarefa; git que falha também.

# Valem para todos os projetos, em qualquer profundidade.
PROTECTED_ALWAYS=('.github/**' '.claude/**' '.codex/**' '.agents/**' 'AGENTS.md' 'CLAUDE.md' '.canonkit/**'
  '.githooks/**' '.husky/**' '.gitattributes' '.gitmodules' '.mcp.json')

# Gerados grandes por natureza: fora dos limites de tamanho (segredos continuam verificados).
SIZE_EXEMPT=('graphify-out/**')

# path_matches CAMINHO padrão... ("**" e "*" cruzam "/"; o padrão vale em qualquer nível)
path_matches() {
  local path=${1,,} pat
  shift
  for pat in "$@"; do
    pat=${pat,,}
    pat=${pat#\*\*/}
    pat=${pat//\*\*/*}
    # shellcheck disable=SC2053
    [[ $path == $pat || $path == */$pat ]] && return 0
  done
  return 1
}

is_test_path() {
  [[ $1 =~ (^|/)(test|tests|__tests__|e2e)/ || $1 =~ \.(test|spec)\.[cm]?[jt]sx?$ ||
    $1 =~ (^|/)test_[^/]*\.py$ || $1 =~ _test\.(py|go|rs)$ ]]
}

is_secret_name() {
  local b=${1##*/}
  b=${b,,}
  [[ $b == .env.example || $b == .env.sample || $b == .env.template || $b == .env.*.example ]] && return 1
  [[ $b == .env || $b == .env.* || $b == *.env || $b == *.pem || $b == *.key || $b == *.p12 || $b == *.pfx ||
    $b == *.jks || $b == *.keystore || $b == id_rsa* || $b == id_ed25519* || $b == id_ecdsa* || $b == .npmrc ||
    $b == .netrc || $b == .git-credentials || $b == credentials*.json || $b == service-account*.json ]]
}

SECRET_RE='-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sk-ant-[A-Za-z0-9_-]{20,}|sk-(proj-)?[A-Za-z0-9]{32,}|xox[baprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{35}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}'
ASSIGN_RE="(password|passwd|secret|token|api[_-]?key|private[_-]?key)[\"']?[[:space:]]*[:=][[:space:]]*[\"'][A-Za-z0-9+/_=-]{20,}[\"']"

has_secret() { # stdin: texto a publicar
  local content
  content=$(cat)
  grep -qE -e "$SECRET_RE" <<<"$content" && return 0
  grep -qiE -e "$ASSIGN_RE" <<<"$content" && return 0
  # sem pipeline: com pipefail, um "grep -q" que sai cedo faria o segredo passar (SIGPIPE)
  local urls
  urls=$(grep -oE '(postgres(ql)?|mysql|mongodb(\+srv)?|rediss?|amqps?|https?)://[^/:@[:space:]"]+:[^@/[:space:]"]+@[^/[:space:]"]+' \
    <<<"$content") || return 1
  grep -vqE '@(localhost|127\.0\.0\.1)(:|$)' <<<"$urls"
}

# guard_diff PROJ ID BASE [TARGET]
# Sem TARGET, verifica o índice contra BASE. Imprime um problema por linha.
guard_diff() {
  local p=$1 id=$2 base=$3 target=${4:-}
  local -x GIT_LITERAL_PATHSPECS=1
  local -a range=(--cached "$base")
  [[ -z $target ]] || range=("$base" "$target")
  local -a protected=("${PROTECTED_ALWAYS[@]}") diff=(diff --no-renames --no-ext-diff --no-textconv)
  local extra
  while IFS= read -r extra; do protected+=("$extra"); done < <(plist "$p" protected_paths)

  local max_files max_file max_total total=0 count=0
  max_files=$(cfg '.global.max_files')
  max_file=$(($(cfg '.global.max_file_kb') * 1024))
  max_total=$(($(cfg '.global.max_total_kb') * 1024))

  local raw
  raw=$(mktemp) || { echo "git diff falhou"; return 0; }
  if ! wt_git "$p" "$id" "${diff[@]}" --raw -z --no-abbrev "${range[@]}" >"$raw"; then
    rm -f "$raw"
    echo "git diff falhou"
    return 0
  fi

  local meta path oldmode newmode oldsha newsha status added removed size patch
  while IFS= read -r -d '' meta && IFS= read -r -d '' path; do
    read -r oldmode newmode oldsha newsha status <<<"${meta#:}"
    count=$((count + 1))
    if [[ $path == *$'\n'* ]]; then echo "nome de arquivo inválido"; continue; fi
    if [[ $path == BACKLOG.md ]]; then
      guard_backlog "$p" "$id" "$base" "$newsha" || echo "BACKLOG.md alterado além do item da tarefa"
      continue
    fi
    path_matches "$path" "${protected[@]}" && echo "caminho protegido: $path"
    [[ $newmode == 120000 ]] && echo "link simbólico: $path"
    [[ $newmode == 160000 || $oldmode == 160000 ]] && echo "submódulo ou repositório aninhado: $path"
    if [[ $status == D ]]; then
      is_test_path "$path" && echo "teste removido: $path"
      continue
    fi
    is_secret_name "$path" && echo "arquivo sensível: $path"
    if ! path_matches "$path" "${SIZE_EXEMPT[@]}"; then
      size=$(wt_git "$p" "$id" cat-file -s "$newsha") || { echo "git cat-file falhou: $path"; continue; }
      total=$((total + size))
      ((size > max_file)) && echo "arquivo grande demais: $path"
    fi

    patch=$(wt_git "$p" "$id" "${diff[@]}" --text -U0 "${range[@]}" -- "$path" | tr -d '\000') ||
      { echo "git diff falhou: $path"; continue; }
    added=$(sed -n '/^@@/,$p' <<<"$patch" | grep '^+')
    removed=$(sed -n '/^@@/,$p' <<<"$patch" | grep '^-')
    has_secret <<<"$added" && echo "possível segredo em: $path"
    grep -qE '^\+(<<<<<<<|>>>>>>>)( |$)' <<<"$added" && echo "marcador de conflito em: $path"
    if is_test_path "$path" &&
      grep -qE '\.(skip|only|todo|fixme)(\.each)?[[:space:]]*\(|(^|[^A-Za-z0-9_])(xit|xdescribe|xtest)[[:space:]]*\(|pytest\.(mark\.)?(skip|xfail)|unittest\.skip|[{,][[:space:]]*(skip|todo|only):' <<<"$added"; then
      echo "teste desativado ou focado em: $path"
    fi
    [[ $path == *.rs ]] && grep -qE '#\[ignore' <<<"$added" && echo "teste ignorado em: $path"
    case ${path##*/} in
      package.json)
        [[ $status == A ]] || scripts_preserved "$p" "$id" "$oldsha" "$newsha" || echo "script existente alterado em: $path" ;;
      jest.config.* | vitest.config.* | .coveragerc | pyproject.toml | pytest.ini | codecov.yml | quality_gates.json | .nycrc*)
        grep -qiE 'threshold|fail_under|fail-under|coverage|testpaths|testmatch|exclude|include|addopts' <<<"$added"$'\n'"$removed" &&
          echo "configuração de testes/cobertura alterada em: $path" ;;
    esac
  done <"$raw"
  rm -f "$raw"

  ((count > max_files)) && echo "arquivos demais: $count"
  ((total > max_total)) && echo "mudança grande demais: $((total / 1024)) KiB"
  return 0
}

scripts_preserved() { # nenhum script anterior removido ou alterado (inclui lint-staged)
  local old new
  old=$(wt_git "$1" "$2" cat-file blob "$3") && new=$(wt_git "$1" "$2" cat-file blob "$4") || return 1
  jq -n -e --argjson a "$old" --argjson b "$new" '
    (($a.scripts // {}) | to_entries | all(.value == ($b.scripts // {})[.key]))
    and ($a["lint-staged"] == $b["lint-staged"]) and ($a.jest == $b.jest)' >/dev/null 2>&1
}

# A única mudança aceita no BACKLOG.md é marcar o item desta tarefa.
guard_backlog() { # PROJ ID BASE NEWSHA
  local p=$1 id=$2 before after rc=1
  before=$(mktemp) after=$(mktemp)
  if wt_git "$p" "$id" cat-file blob "$3:BACKLOG.md" >"$before" 2>/dev/null &&
    tick_backlog "$before" "$id" >"$after" &&
    [[ $(wt_git "$p" "$id" hash-object --no-filters "$after") == "$4" ]]; then
    rc=0
  fi
  rm -f "$before" "$after"
  return "$rc"
}

# Caminhos que exigem PR em rascunho com nota de risco.
review_hits() { # PROJ ID BASE
  local -a globs=('package.json' '*.lock' '*-lock.json' '*-lock.yaml' 'requirements*.txt')
  local g path names
  while IFS= read -r g; do globs+=("$g"); done < <(plist "$1" review_paths)
  names=$(mktemp) || return 1
  wt_git "$1" "$2" diff --no-renames --name-only -z --cached "$3" >"$names" || { rm -f "$names"; return 1; }
  while IFS= read -r -d '' path; do
    path_matches "$path" "${globs[@]}" && printf '%s\n' "$path"
  done <"$names"
  rm -f "$names"
}

# Impressão do que o agente não pode tocar no git (config, hooks, refs, ponteiros):
# uma linha "NOME<tab>valor" por item, sem conteúdo de arquivo. Arquivo vazio vale como
# ausente: o sandbox do Claude Code deixa um config.worktree de 0 bytes no Linux.
git_fingerprint() { # PROJ ID
  local common gitdir wt refs head f v
  common=$(clone_dir "$1")/.git
  gitdir=$(git_dir_of "$1" "$2")
  wt=$(worktree_dir "$1" "$2")
  refs=$(clone_git "$1" for-each-ref --format='%(refname) %(objectname)' refs/heads) || return 1
  head=$(cat "$gitdir/HEAD") || return 1
  {
    for f in "$common/config" "$common/config.worktree" "$common/info/attributes" "$common/info/exclude" \
      "$common/objects/info/alternates" "$gitdir/gitdir" "$gitdir/commondir" "$gitdir/config.worktree" "$wt/.git"; do
      v=ausente
      if [[ -L $f ]]; then v="link $(readlink "$f")"
      elif [[ -f $f && -s $f ]]; then v=$(sha256sum <"$f"); fi
      printf '%s\t%s\n' "${f#"$STATE_DIR/"}" "$v"
    done
    {
      find "$common/hooks" -mindepth 1 -printf '%p %m %y\n' 2>/dev/null
      find "$common/hooks" -type f -exec sha256sum {} + 2>/dev/null
    } | sort | sed 's/^/hooks\t/'
    printf 'HEAD\t%s\n' "$head"
    sed 's/^/refs\t/' <<<"$refs"
  }
}

git_changed() { # ANTES DEPOIS > nomes dos itens que diferem
  comm -3 <(sort <<<"$1") <(sort <<<"$2") | sed 's/^\t//' | cut -f1 | sort -u | paste -sd' '
}
