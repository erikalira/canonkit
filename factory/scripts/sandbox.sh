# shellcheck shell=bash
# Isolamento: bwrap para código do projeto e settings + ambiente limpo para o agente.

# blockWritesOutsideWorkingDirectories só existe a partir desta versão do Claude Code.
CLAUDE_MIN_VERSION=2.1.314

claude_version_ok() {
  local v
  v=$(claude --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -n1)
  [[ -n $v && $(printf '%s\n%s\n' "$CLAUDE_MIN_VERSION" "$v" | sort -V | head -n1) == "$CLAUDE_MIN_VERSION" ]]
}

# Diretórios de toolchain visíveis (somente leitura) com o HOME escondido.
# De ~/.cargo e ~/.local/share/uv só entram subpastas sem credenciais.
# ~/.local/share/<nome>-toolchain é a convenção para ferramentas de um projeto.
toolchain_dirs() {
  local d
  for d in "$HOME/.nvm" "$HOME/.cargo/bin" "$HOME/.rustup" "$HOME/.local/bin" \
    "$HOME/.local/share/uv/python" "$HOME/.local/share/pipx" "$HOME/.local/share/"*-toolchain; do
    [[ -d $d ]] && printf '%s\n' "$d"
  done
}

# Monta BWRAP_ARGS. bwrap_args NET(0|1) CACHE_DIR WORKTREE
bwrap_args() {
  local net=$1 cache=$2 wt=$3 d resolv
  BWRAP_ARGS=(--unshare-all --die-with-parent --new-session --clearenv
    --ro-bind /usr /usr --ro-bind /etc /etc --ro-bind-try /opt /opt)
  for d in bin sbin lib lib32 lib64; do
    if [[ -L /$d ]]; then
      BWRAP_ARGS+=(--symlink "$(readlink "/$d")" "/$d")
    elif [[ -d /$d ]]; then
      BWRAP_ARGS+=(--ro-bind "/$d" "/$d")
    fi
  done
  BWRAP_ARGS+=(--proc /proc --dev /dev --tmpfs /tmp --tmpfs /run --tmpfs "$HOME")
  while IFS= read -r d; do BWRAP_ARGS+=(--ro-bind "$d" "$d"); done < <(toolchain_dirs)
  if ((net)); then
    BWRAP_ARGS+=(--share-net)
    resolv=$(readlink -f /etc/resolv.conf) && [[ $resolv != /etc/* && -f $resolv ]] &&
      BWRAP_ARGS+=(--ro-bind "$resolv" "$resolv")
  fi
  mkdir -p "$cache"/{npm,pnpm,cargo,uv,uv-python,xdg}
  BWRAP_ARGS+=(--bind "$cache" "$cache" --bind "$wt" "$wt" --chdir "$wt"
    --setenv HOME "$HOME" --setenv PATH "$PATH" --setenv LANG C.UTF-8 --setenv CI true
    --setenv NEXT_TELEMETRY_DISABLED 1
    --setenv npm_config_cache "$cache/npm" --setenv npm_config_store_dir "$cache/pnpm"
    --setenv CARGO_HOME "$cache/cargo" --setenv RUSTUP_HOME "$HOME/.rustup"
    --setenv UV_CACHE_DIR "$cache/uv" --setenv UV_PYTHON_INSTALL_DIR "$cache/uv-python"
    --setenv XDG_CACHE_HOME "$cache/xdg")
  ((net)) || BWRAP_ARGS+=(--setenv npm_config_offline true --setenv CARGO_NET_OFFLINE true --setenv UV_OFFLINE 1)
}

bwrap_usable() {
  local -a args=(--unshare-all --die-with-parent --ro-bind /usr /usr --proc /proc --dev /dev)
  local d
  for d in bin lib lib64; do
    [[ -L /$d ]] && args+=(--symlink "$(readlink "/$d")" "/$d")
  done
  command -v bwrap >/dev/null && timeout 20 bwrap "${args[@]}" /usr/bin/true >/dev/null 2>&1
}

# Governança versionada fica somente leitura para o código do projeto.
protect_worktree() {
  local e
  for e in .claude .codex .agents .github .githooks .canonkit AGENTS.md CLAUDE.md; do
    [[ -e $1/$e && ! -L $1/$e ]] && BWRAP_ARGS+=(--ro-bind "$1/$e" "$1/$e")
  done
}

# Código do projeto (setup, validação, hooks) nunca recebe um .git gravável.
# SANDBOX_EXTRA acrescenta montagens para uma chamada.
SANDBOX_EXTRA=()
# run_sandboxed PROJ ID NET SEGUNDOS SAÍDA "comando"
run_sandboxed() {
  local p=$1 id=$2 net=$3 secs=$4 out=$5 cmd=$6 wt gitdir
  wt=$(worktree_dir "$p" "$id")
  gitdir=$(clone_dir "$p")/.git
  bwrap_args "$net" "$STATE_DIR/cache/$p/$id" "$wt"
  protect_worktree "$wt"
  run_bounded "$secs" "$out" "$out.err" bwrap "${BWRAP_ARGS[@]}" \
    --ro-bind "$gitdir" "$gitdir" --ro-bind "$wt/.git" "$wt/.git" "${SANDBOX_EXTRA[@]}" \
    -- bash -c "$cmd"
  local rc=$?
  cat "$out.err" >>"$out"
  rm -f "$out.err"
  return "$rc"
}

# Hook de git do projeto, só se versionado no commit base (hooks não versionados são ignorados).
# run_hook PROJ ID BASE SAÍDA NOME [ARG...]   0=passou ou não existe, 125=difere do versionado
# HOOK_STDIN, se definida na chamada, vira a entrada do hook.
run_hook() {
  local p=$1 id=$2 base=$3 out=$4 name=$5 arg=${6:-} wt src rel blob cmd rc
  wt=$(worktree_dir "$p" "$id")
  for src in .husky .githooks; do
    rel=$src/$name
    blob=$(wt_git "$p" "$id" rev-parse -q --verify "$base:$rel") || continue
    [[ -f $wt/$rel && ! -L $wt/$rel && ! -L $wt/$src &&
      $(wt_git "$p" "$id" hash-object --no-filters "$wt/$rel") == "$blob" ]] || return 125
    # shellcheck disable=SC2016 # expansão acontece dentro do sandbox
    printf -v cmd 'PATH="$PWD/node_modules/.bin:$PATH" sh -e %q' "$rel"
    SANDBOX_EXTRA=()
    [[ $name != commit-msg ]] || SANDBOX_EXTRA=(--bind "$arg" "$arg")
    (($# < 6)) || printf -v cmd '%s%s' "$cmd" "$(printf ' %q' "${@:6}")"
    # run_bounded fecha o stdin, então a entrada vai dentro do comando
    [[ -z ${HOOK_STDIN:-} ]] || printf -v cmd '%s <<<%q' "$cmd" "$HOOK_STDIN"
    run_sandboxed "$p" "$id" 0 "$(timeout_secs "$p")" "$out" "$cmd"
    rc=$?
    SANDBOX_EXTRA=()
    ((rc != 125)) || rc=1
    return "$rc"
  done
  return 0
}

# --- agente ---
# Settings extras do Claude Code (somam-se às do usuário; deny sempre vence allow).
agent_settings() { # PROJ ID > JSON
  local p=$1 id=$2 wt gitdir cache e
  wt=$(worktree_dir "$p" "$id")
  gitdir=$(clone_dir "$p")/.git
  cache=$STATE_DIR/agent-cache/$p/$id
  local -a secret=() readonly_=() readable=("$cache" "$gitdir")
  for e in .ssh .config/gh .config/gcloud .aws .azure .netrc .git-credentials .npmrc .docker .kube .gnupg \
    .claude/.credentials.json .claude.json .claude/projects .cargo/credentials.toml \
    .local/share/uv/credentials dev; do
    secret+=("$HOME/$e")
  done
  # pastas do usuário ao lado da fábrica, e todo o resto do state
  for e in "$FACTORY_HOME"/* "$FACTORY_HOME"/.[!.]*; do
    [[ -e $e && $e != "$STATE_DIR" ]] && secret+=("$e")
  done
  for e in "$STATE_DIR"/{tasks,cache,hooks,quarantine} "$STATE_DIR"/repos/* "$STATE_DIR"/worktrees/* \
    "$STATE_DIR"/worktrees/"$p"/* "$STATE_DIR"/agent-cache/* "$STATE_DIR"/agent-cache/"$p"/*; do
    [[ -e $e && $e != "$(clone_dir "$p")" && $e != "$STATE_DIR/worktrees/$p" && $e != "$wt" &&
      $e != "$STATE_DIR/agent-cache/$p" && $e != "$cache" ]] && secret+=("$e")
  done
  for e in /mnt/[a-z]; do [[ -d $e ]] && secret+=("$e"); done
  # Docker, agentes SSH/GPG e a ponte do WSL para o Windows
  secret+=(/var/run/docker.sock /run/docker.sock /run/user /run/WSL)
  # nunca negar um ancestral da própria worktree (fábrica instalada dentro de ~/dev, por exemplo)
  local -a kept=()
  for e in "${secret[@]}"; do [[ $wt == "$e"/* ]] || kept+=("$e"); done
  secret=("${kept[@]}")
  readonly_=("$(clone_dir "$p")" "$gitdir" "$wt/.git" "$wt/.claude" "$wt/.codex" "$wt/.agents" "$wt/.github"
    "$wt/.husky" "$wt/.githooks" "$wt/.canonkit" "$HOME/.cargo")
  # o agente lê as toolchains e nunca escreve nelas, mesmo que as settings do usuário permitam
  while IFS= read -r e; do readable+=("$e") readonly_+=("$e"); done < <(toolchain_dirs)

  {
    printf 's\t%s\n' "${secret[@]}"
    for e in "${secret[@]}"; do [[ -e $e ]] && printf 'S\t%s\n' "$e"; done
    printf 'r\t%s\n' "${readonly_[@]}"
    for e in "${readonly_[@]}"; do [[ -e $e ]] && printf 'R\t%s\n' "$e"; done
    printf 'a\t%s\n' "${readable[@]}"
    printf 'w\t%s\n' "$cache"
  } | jq -R -s --arg wt "$wt" '
    [split("\n")[] | select(length > 0) | split("\t") | {k: .[0], p: .[1]}] as $e
    | def of($k): [$e[] | select(.k == $k) | .p];
    {
      sandbox: {
        enabled: true, failIfUnavailable: true, allowUnsandboxedCommands: false,
        filesystem: {denyRead: of("S"), denyWrite: of("R"), allowRead: of("a"), allowWrite: of("w")}
      },
      permissions: {
        blockReadsOutsideWorkingDirectories: true,
        blockWritesOutsideWorkingDirectories: true,
        deny: (
        [of("s")[] | "Read(/\(.))", "Read(/\(.)/**)", "Edit(/\(.))", "Edit(/\(.)/**)"]
        + [of("r")[] | "Edit(/\(.))", "Edit(/\(.)/**)"]
        + ["Edit(/\($wt)/**/AGENTS.md)", "Edit(/\($wt)/**/CLAUDE.md)", "Edit(/\($wt)/BACKLOG.md)"]
        + ["WebFetch", "WebSearch"]
        + [ "git commit", "git push", "git merge", "git rebase", "git reset", "git config", "git remote",
            "git -C", "git -c", "git --git-dir", "gh", "npm publish", "pnpm publish", "yarn publish",
            "cargo publish", "uv publish", "twine", "docker", "podman", "kubectl", "helm", "terraform",
            "tofu", "gcloud", "aws", "az", "ssh", "scp", "rsync", "vercel", "npx vercel", "wrangler",
            "npx wrangler", "supabase", "npx supabase", "flyctl", "npm run deploy", "npm run release",
            "sudo", "su", "pkexec", "wsl.exe"
            |"Bash(\(.))", "Bash(\(.) *)" ]
        + ["Bash(npm run deploy:*)", "Bash(npm run db:migrate:*)"]
      )}
    }'
}

agent_schema() {
  jq -nc '{type: "object", additionalProperties: false,
    required: ["task_id","status","summary","pr_title","pr_body","pending"],
    properties: {
      task_id: {type: "string"},
      status: {enum: ["done","blocked","needs_decision","needs_external_validation"]},
      summary: {type: "string"}, pr_title: {type: "string"}, pr_body: {type: "string"},
      pending: {type: "array", items: {type: "string"}}}}'
}

# run_agent PROJ ID PROMPT SAÍDA_JSON STDERR
run_agent() {
  local p=$1 id=$2 prompt=$3 out=$4 err=$5 settings model budget v wt rc cache
  wt=$(worktree_dir "$p" "$id")
  cache=$STATE_DIR/agent-cache/$p/$id
  mkdir -p "$cache"/{npm,cargo,uv} || return 1
  settings=$STATE_DIR/tasks/$p/$id.settings.json
  agent_settings "$p" "$id" >"$settings" || return 1
  model=$(cfg '.global.model')
  budget=$(peff "$p" budget_usd)
  # SCRUB: tira credenciais dos subprocessos e faz o Claude Code ignorar excludedCommands no Linux.
  # Com SCRUB o modo auto vira default (tudo que pediria aprovação é negado), por isso --allowedTools:
  # edição só na worktree e Bash, que nunca roda fora do sandbox; os deny das settings vencem.
  # Caches próprios por tarefa: o agente não escreve em ~/.cargo nem em ~/.npm.
  local -a environment=(env -i "HOME=$HOME" "PATH=$PATH" "USER=${USER:-$(id -un)}" LANG=C.UTF-8 TERM=dumb
    CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1 GH_CONFIG_DIR=/nonexistent "CARGO_HOME=$cache/cargo" "RUSTUP_HOME=$HOME/.rustup"
    "npm_config_cache=$cache/npm" "UV_CACHE_DIR=$cache/uv")
  for v in ANTHROPIC_API_KEY CLAUDE_CODE_OAUTH_TOKEN CLAUDE_CONFIG_DIR; do
    [[ -n ${!v:-} ]] && environment+=("$v=${!v}")
  done
  local -a cmd=(claude -p "$prompt"
    --permission-mode auto --permission-prompts none
    --allowedTools "Edit(/$wt/**)" Bash
    --output-format json --json-schema "$(agent_schema)"
    --settings "$settings" --strict-mcp-config)
  [[ -z $model ]] || cmd+=(--model "$model")
  [[ -z $budget ]] || cmd+=(--max-budget-usd "$budget")
  pushd "$wt" >/dev/null || return 1
  run_bounded "$(timeout_secs "$p")" "$out" "$err" "${environment[@]}" "${cmd[@]}"
  rc=$?
  popd >/dev/null || return 1
  return "$rc"
}
