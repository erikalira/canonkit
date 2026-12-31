# Fábrica de software

Orquestrador em Bash + jq que pega um item do `BACKLOG.md` de cada projeto, chama o Claude Code numa
cópia própria do repositório, valida em sandbox e publica um PR. Nunca faz merge, release, publicação
de pacote nem deploy.

Instalada e agendada por `canonkit factory install` (cron a cada 6 horas);
`canonkit factory uninstall` remove o agendamento e mantém os arquivos. Rodar o `install` de novo
atualiza o código e registra repositórios novos, sem tocar em `state/`, `logs/` ou nas entradas
existentes do `config.json`.

## Uso

```bash
./run.sh --doctor            # dependências, config, repositórios; sai != 0 se houver bloqueio
./run.sh --dry-run           # o que rodaria e por que o resto é pulado; não altera nada
./run.sh                     # uma rodada (igual a --once): no máximo uma tarefa por projeto
./run.sh --project NOME      # só um projeto
./run.sh --workers 1         # tarefas simultâneas nesta rodada
./run.sh --status
./run.sh --report            # reports/latest.md
./run.sh --approve PROJ ID   # libera item que exige aprovação
./run.sh --retry PROJ ID     # zera tentativas de tarefa falha/bloqueada
./run.sh --link PROJ ID PR   # associa um PR já existente à tarefa
```

O `--dry-run` lê os backlogs pelo `gh api`, não clona nem reconcilia PRs abertos.

Requisitos: bash 5, git, gh autenticado, jq, claude **2.1.314 ou mais novo** (antes disso o bloqueio de
escrita fora da worktree não existe e a fábrica se recusa a rodar), bubblewrap, socat, flock,
timeout, setsid, node, e as ferramentas de cada projeto. Identidade em `git config --global`.

Primeira execução: `--doctor`, depois `--dry-run`, depois `--once --project <um>` observando o log.
A primeira rodada real clona cada projeto em `state/repos/`.

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `run.sh` | CLI |
| `config.json` | lista explícita de projetos |
| `prompt.md` | instruções do agente |
| `scripts/` | `common`, `config`, `repo`, `sandbox`, `guard`, `pipeline`, `scheduler`, `report` |
| `tests/` | `tests/run.sh [filtro]` (só no repositório do canonkit; não é instalada) |
| `state/` | clones, worktrees, estado, locks, caches, quarentena |
| `logs/`, `reports/` | logs e relatório |

Os clones ao lado são **suas cópias de trabalho**: a fábrica não lê nem grava neles.

## Backlog

Fonte única: `BACKLOG.md` em `origin/<branch padrão>`. Sem o arquivo, o projeto é pulado. `todo.md` e
roadmap não são lidos. Cada item é uma linha `- [ ] texto` com continuação indentada.

- id estável: derivado da primeira linha, ou `<!-- id: meu-id -->`. Editar a primeira linha sem id
  explícito cria uma tarefa nova.
- `<!-- requires-approval -->`: só roda após `--approve`.
- `<!-- depends: id -->` (ou `projeto:id`): espera a tarefa ser concluída.
- modo `maintenance`: só itens com `[bug]`, `[security]`, `[test]`, `[maintenance]`, `#tag` ou prefixo `bug:`.
- A fábrica marca `[x]` no commit; o agente não edita o backlog.

Um item não é refeito se houver estado local, branch remoto `claude/factory/<id>`, PR (aberto, mergeado
ou fechado) com esse head, ou PR aberto cujo branch contenha o nome de um change OpenSpec citado no item
(`openspec/changes/<nome>`).

## Configuração (`config.json`)

Validação estrita: chave desconhecida ou tipo errado aborta tudo.

`global`: `max_workers`, `timeout_minutes`, `max_attempts`, `backoff_minutes` (dobra a cada tentativa),
`log_retention_days`, `aging_weight_per_hour`, `model`, `budget_usd`, `max_files`, `max_file_kb`,
`max_total_kb` (`graphify-out/**` não conta nos limites de tamanho), `min_free_gb` (padrão 5: abaixo disso a
rodada não começa).

Por projeto: `repo`, `enabled`, `priority`, `mode` (`active`, `maintenance`, `supervised` = PR em rascunho,
`paused`), `min_interval_minutes`, `setup`, `validation`, `allow.{commit,push,pr}`, `require_approval`,
`depends_on`, `protected_paths`, `review_paths`, `external_validations`, `validation_network`; opcionais
`timeout_minutes`, `max_attempts`, `budget_usd` (só então vira `--max-budget-usd`), `max_open` (padrão 1).

- `max_open`: nenhum item novo enquanto esse número de tarefas estiver em `pr_open`, retida (commit/push
  manual) ou `blocked`/`failed` com worktree. Retomadas e reworks continuam. Com o padrão, cada projeto espera
  você resolver o PR anterior.

- `validation` vazia: o projeto não é executado.
- `setup` roda com rede, `validation` sem rede (salvo `validation_network: true`); ambos no sandbox. Se o
  `setup` precisar rodar depois que o agente já mexeu na worktree (ex.: falhou durante um merge), roda **sem
  rede**, porque os manifestos ainda não foram verificados.
- `review_paths` e manifestos/lockfiles de dependência: PR em rascunho com nota de risco.
- `external_validations`: PR em rascunho marcado como aguardando aquela validação.

Ordem: `priority + aging_weight_per_hour * horas sem rodar` (teto de 168 h).

## Estados

`pending` → `running` → `validating` → `ready_to_commit` → `committed` → `pushed` → `pr_open` → `completed`;
desvios `failed` (tenta de novo com backoff até `max_attempts`) e `blocked` (só com `--retry`).
Um JSON por tarefa em `state/tasks/<projeto>/`.

Toda tarefa com PR é reconciliada a cada rodada do projeto: mergeado → `completed`; fechado → encerrada em
definitivo (`blocked`, sem `--retry`). Em `pr_open`, CI falho (com o fim do log, redigido), conflito ou pedido
novo do dono → nova rodada do agente (conta tentativa). Conflito e CI são tratados uma vez por commit; cada
comentário ou review, uma vez. Se o único conflito é o `BACKLOG.md`, a fábrica resolve sozinha, sem agente. Um
rework que não muda nada volta a `pr_open` como "precisa da sua decisão". Um rework que passa a tocar
`review_paths` devolve o PR para rascunho.
Como o PR é aberto com a sua conta, o GitHub não deixa você "pedir mudanças" nele: escreva um comentário
contendo `/factory rework` com o pedido. Só o dono do repositório é ouvido; comentários de linha
individuais não são lidos, só o corpo de comentários e reviews.

## Recuperação

| Situação | O que acontece / o que fazer |
|---|---|
| commit ok, push falhou | próxima rodada refaz só o push |
| push ok, PR falhou | próxima rodada refaz só o PR (checando antes se já existe) |
| Ctrl-C / TERM | filhos encerrados, tentativa não conta, retoma no mesmo estágio |
| tarefa `blocked` | ver o motivo (`--status`) e o log; `--retry` move a worktree alterada para `state/quarantine/`, guarda o commit em `refs/factory-quarantine/`, apaga o branch local e recomeça do remoto |
| árvore difere da validada | bloqueia; `--retry` |
| `allow.commit: false` | termina em `ready_to_commit`: revise e faça commit/push em `state/worktrees/<projeto>/<id>`. **Antes de abrir a worktree no editor ou rodar algo nela, confira `git status --ignored`**: arquivos ignorados (build, config local) não passam pelas verificações da fábrica |
| branch remoto órfão | apague-o no GitHub ou use `--link` |
| apagar `state/` | seguro para o GitHub (dedup por branch/PR), mas perde tentativas, custos e aprovações |

A recuperação automática respeita `min_interval_minutes`.

## Modelo de segurança

Controles técnicos:

- **Agente**: `claude -p --permission-mode auto --permission-prompts none --strict-mcp-config`, ambiente
  limpo (`env -i`), e `--settings` com sandbox obrigatório (sem execução fora dele),
  `blockReadsOutsideWorkingDirectories`/`blockWritesOutsideWorkingDirectories` (reabrindo só toolchains, o `.git`
  do clone e o cache da tarefa), `denyRead` para credenciais, `~/dev`, `/mnt/<letra>`, sockets do Docker e do
  usuário, suas pastas e os outros clones; `denyWrite` no `.git` do clone, na configuração de agentes e em
  `~/.cargo` (`CARGO_HOME` e caches são por tarefa); `permissions.deny` para git que escreve, `gh`, publicação,
  deploy, docker, `sudo`, `wsl.exe`, WebFetch e WebSearch. `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` faz o Claude Code
  ignorar, no Linux (segundo a documentação; não exercitado aqui), o `excludedCommands` do seu
  `~/.claude/settings.json`. Essa variável também troca o modo `auto` pelo `default`, sem o classificador do
  modo auto; por isso `--allowedTools` libera a edição só na worktree da tarefa e o Bash, sempre dentro do
  sandbox. Os `permissions.deny` continuam vencendo.
- **Setup, validação e hooks**: dentro do `bwrap`, HOME vazio salvo toolchains (somente leitura), `.git`
  somente leitura, sem `/run` nem `/mnt`, sem credenciais, sem rede (exceto setup). Sem `bwrap` funcional, nada
  roda.
- **Commit**: rodam só `pre-commit`, `commit-msg` e `pre-push` de `.husky/` ou `.githooks/` **versionados no
  commit base e inalterados**; eles podem reprovar, mas o commit é criado pela fábrica (`commit-tree` sobre a
  árvore validada). Hook que precisa gravar no `.git` (ex.: `lint-staged`) falha e a tarefa não é publicada.
- **Git**: config/hooks/refs do clone são conferidos por hash após o agente; o orquestrador usa `--git-dir`
  explícito e não executa hooks fora do sandbox; sem `--force`, `reset --hard`, `clean`, `add -A`,
  `--no-verify`. Se um comando git das verificações falha, a tarefa é bloqueada.
- **Segredos**: resultado do agente, mensagem de commit, título e corpo do PR são varridos e bloqueiam; logs
  redigem tokens, JWTs e chaves privadas.
- **Antes de publicar**: HEAD intacto, caminhos protegidos, testes não enfraquecidos, scripts do
  `package.json` preservados, varredura de nomes e linhas adicionadas, limites de tamanho, árvore
  publicada igual à validada.

Limites (leia antes de agendar):

- O sandbox do Claude Code não é uma fronteira de segurança forte (a própria documentação diz isso), e
  regras `Bash(...)` casam texto: não impedem formas alternativas. O que impede a publicação pelo agente
  é a combinação de sem credenciais, `.git` somente leitura e sandbox obrigatório.
- A fábrica publica com o seu login do `gh`. Um branch enviado pode rodar CI e previews com os segredos do
  repositório antes da revisão. Proteja o branch padrão.
- Seus **hooks de usuário** e os **hooks versionados do projeto** (`.claude/settings.json`) rodam fora do
  sandbox. Se um hook do projeto chama um script do próprio repositório que o agente pode editar, esse script
  roda sem isolamento. Proteja-o em `protected_paths`.
- O seu `allowRead` e `network.allowedDomains` de usuário se somam aos da fábrica: o que está lá pode
  continuar legível ou acessível ao Bash do agente.
- O processo do Claude usa sua autenticação; o custo é real.
- `setup` tem rede: um pacote malicioso pode enviar o código do repositório para fora (sem credenciais suas).
- A varredura de segredos é por padrões; não substitui revisão nem o secret scanning do GitHub.
- Detecção de teste enfraquecido é heurística (não pega asserção trivializada).
- Valores de `FACTORY_*` no ambiente mudam raiz, config e base de clone; não os defina no cron.
- **Revise o PR.** Nada aqui substitui revisão humana.

Em WSL, o cron só roda enquanto o WSL está ativo. A trava global impede rodadas sobrepostas. Não rode a
fábrica em duas máquinas ao mesmo tempo: o lock é local. Ubuntu 24.04: se `--doctor` disser que o bwrap
não funciona, há restrição de AppArmor a user namespaces.
