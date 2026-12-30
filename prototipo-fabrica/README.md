# Fábrica de software

Orquestrador em Bash + jq que pega um item do `BACKLOG.md` de cada projeto, chama o Claude Code numa
cópia própria do repositório, valida em sandbox e publica um PR. Nunca faz merge, release, publicação
de pacote nem deploy.

A fábrica fala com o GitHub como a GitHub App privada `canonkit-software-factory`, por um **broker de
credenciais** que roda como outro usuário do sistema. Nem a fábrica nem o agente têm a chave ou um token.
Ela não usa o `gh` nem o seu login: sem broker, a rodada para.

## Uso

```bash
./run.sh --doctor            # dependências, config, repositórios; sai != 0 se houver bloqueio
./run.sh --dry-run           # o que rodaria e por que o resto é pulado; não altera nada
./run.sh                     # uma rodada (igual a --once): no máximo uma tarefa por projeto
./run.sh --project futlens   # só um projeto
./run.sh --workers 1         # tarefas simultâneas nesta rodada
./run.sh --status
./run.sh --report            # reports/latest.md
./run.sh --approve PROJ ID   # libera item que exige aprovação
./run.sh --retry PROJ ID     # zera tentativas de tarefa falha/bloqueada
./run.sh --link PROJ ID PR   # associa um PR já existente à tarefa
```

O `--dry-run` lê os backlogs pelo broker, não clona nem reconcilia PRs abertos.

Requisitos: bash 5, git 2.31+, jq, python3, openssl, systemd, claude **2.1.314 ou mais novo** (antes disso o
bloqueio de escrita fora da worktree não existe e a fábrica se recusa a rodar), bubblewrap, socat, flock,
timeout, setsid, node; `uv` (python-tts) e `cargo` (vucofin). Identidade em `git config --global`.

Primeira execução: instale o broker (abaixo), depois `--doctor`, `--dry-run` e `--once --project <um>`
observando o log. A primeira rodada real baixa cada projeto em `state/repos/`.

## Broker de credenciais

```
run.sh ──> broker/factory-gh ──socket──> factory_broker.py (usuário factory-broker) ──> GitHub
```

| Peça | Onde | Dono / modo |
|---|---|---|
| código | `/usr/local/lib/factory-broker/` | root |
| política (lista de repositórios) | `/etc/factory-broker/policy.json` | root, 0644 |
| chave da App | `/etc/factory-broker/app.pem` | factory-broker, 0400 |
| socket | `/run/factory-broker/broker.sock` | grupo `factory-client`, 0660 |
| espelhos git | `/var/lib/factory-broker/` | factory-broker, 0700 |
| auditoria (JSON por linha) | `/var/log/factory-broker/audit.jsonl` | factory-broker, 0640 |

Cada token vale para **um** repositório e só a permissão da operação, fica em memória e é renovado antes de
expirar. O broker não confia em quem chama: oferece uma lista fixa de operações. Escreve apenas
push fast-forward em `claude/factory/*`, abre PR para o branch padrão e edita/comenta PRs que a própria App
abriu. Não existe merge, aprovação, exclusão, force, tag, release, configuração, secret, workflow nem API
genérica. Recusa qualquer commit que mude `.github/`, `.claude/`, `.codex/`, `.agents/`, `.husky/`,
`.githooks/`, `.canonkit/`, `AGENTS.md`, `CLAUDE.md`, `.mcp.json`, `.gitattributes` (em qualquer nível),
submódulos ou os `protected_paths`.
A ponta enviada tem de ter o `.github/` **atual** do branch padrão: se ele mudou, a fábrica mescla,
revalida e envia na tentativa seguinte.

### Antes de instalar: feche as portas para o root

Quem consegue virar root lê a chave. Verifique, e resolva antes de habilitar escrita:

- **`sudo` e `docker`**: se o usuário que roda a fábrica está num desses grupos, qualquer processo dele fora
  do sandbox do Claude (um hook seu ou do projeto) vira root. O grupo `docker` não pede senha. Tire o
  usuário do `docker` (`sudo gpasswd -d SEU_USUARIO docker`) ou, melhor, rode a fábrica com um usuário só
  dela, sem `sudo` nem `docker` (`setup.sh --user fabrica`, com login do Claude e `git config` próprios).
- **Interop do WSL**: `wsl.exe -u root` vira root sem senha. Em `/etc/wsl.conf`:

  ```ini
  [boot]
  systemd=true
  [interop]
  enabled=false
  appendWindowsPath=false
  ```

  Depois, no Windows: `wsl --shutdown`. Isso também impede abrir programas do Windows pelo WSL (inclusive
  `code .`); a alternativa é uma distribuição WSL só para a fábrica.

O `setup.sh` **recusa** um usuário root ou nos grupos `sudo`, `wheel`, `admin`, `docker`, `lxd`,
`incus-admin`, `disk`, e recusa com o interop ativo. `--allow-weak-isolation` instala mesmo assim: aí a chave
fica protegida do agente no sandbox, não do resto do que roda com o usuário.

### Instalar

1. Na página da App (GitHub > Settings > Developer settings > GitHub Apps), confira as permissões de
   repositório: Contents **write**, Pull requests **write**, Issues **read**, Actions **read**, Checks
   **read**, Commit statuses **read**, Metadata **read**. Nenhuma outra (em especial Workflows,
   Administration, Secrets). Mudou? Aprove a mudança na instalação.
2. Copie para uma pasta do root e revise **essa cópia**. Nunca rode `sudo` sobre a pasta de trabalho: o seu
   usuário (e o que roda com ele) pode alterá-la entre a revisão e a execução.

   ```bash
   sudo rm -rf /opt/factory-setup && sudo mkdir -m 755 /opt/factory-setup
   sudo cp -r broker config.json /opt/factory-setup/
   sudo chmod -R u=rwX,go=rX /opt/factory-setup
   find /opt/factory-setup -type l      # não pode listar nada
   less /opt/factory-setup/broker/{setup.sh,factory_broker.py,factory-broker.socket,factory-broker.service}
   less /opt/factory-setup/config.json
   ```
3. `/opt/factory-setup/broker/setup.sh --dry-run --user SEU_USUARIO` mostra os comandos.
4. `sudo /opt/factory-setup/broker/setup.sh --key ~/canonkit-software-factory.AAAA-MM-DD.private-key.pem`
   (`--user NOME` se a fábrica rodar com outro usuário). A chave é **movida**; apague outras cópias
   (Downloads do Windows, lixeira). O script confere a App no GitHub e avisa permissão faltando ou sobrando.

Todo `setup.sh` abaixo (atualizar, rotacionar, desinstalar) é o dessa cópia, refeita pelo passo 2.
5. No Windows, `wsl --shutdown` (para o grupo `factory-client` valer, também no agendamento).
6. `broker/factory-gh ping` e `./run.sh --doctor`.

### Habilitar repositórios

O setup cria a lista a partir do `config.json`, tudo em `dry_run` e `write: false`. Um repositório fora da
lista é recusado mesmo com "All repositories" na App. Rodar o setup de novo acrescenta projetos e caminhos
protegidos, mas nunca habilita escrita nem remove proteção; para isso edite a política:

1. `broker/audit-workflows erikalira/REPO` e leia os workflows listados (ver "Risco de CI").
2. `sudoedit /etc/factory-broker/policy.json`: no repositório, `"workflows_reviewed": true` e
   `"write": true`; no topo, `"dry_run": false`. Vale no pedido seguinte, sem reiniciar. JSON inválido
   para tudo.
3. Comece por **um** repositório de teste com um `BACKLOG.md` simples (inclua-o no `config.json` e rode o
   setup): `./run.sh --once --project teste`. Confira o PR, o autor (`canonkit-software-factory[bot]`) e a
   auditoria. Só então habilite os outros, um a um.

Tarefas validadas em dry-run ficam retidas em `committed`; depois de habilitar, `./run.sh --retry PROJ ID`.

### Proteção no GitHub (recomendada)

Como o autor do PR é a App, um ruleset no branch padrão exigindo **1 aprovação**, com **descartar aprovações
antigas quando houver push** ("Dismiss stale pull request approvals") e **exigir aprovação do último push**
("Require approval of the most recent reviewable push"), sem bypass para a App, torna a sua aprovação
obrigatória (ela não aprova o próprio PR). Em repositório privado, a disponibilidade
depende do plano. O broker já não faz merge, mas o token de `contents: write` não é limitado a um branch: o
ruleset é a segunda barreira.

### Risco de CI

Um branch da própria conta enviado pela App **executa workflows com secrets antes de alguém revisar o
código** (`on: push` e `pull_request`). O broker impede mudar `.github/`, mas o workflow existente roda o
código novo (`npm test`, scripts). O `audit-workflows` sinaliza secrets, OIDC, token com escrita e runner
próprio. Antes de marcar `workflows_reviewed`: restrinja secrets a `environments` com aprovação, declare
`permissions:` mínimas, limite `on: push` a `branches: [main]`, e confira integrações fora do Actions (preview
da Vercel/Render roda o branch com as variáveis de ambiente delas).

### Revogar, rotacionar, desinstalar

- **Parar agora**: `sudo systemctl disable --now factory-broker.socket && sudo systemctl stop factory-broker`.
- **Chave vazada**: na página da App, apague a chave (Private keys) e/ou suspenda a instalação. Tokens já
  emitidos valem até 1 h; suspender a instalação os invalida.
- **Rotacionar**: gere a chave nova na página, `sudo /opt/factory-setup/broker/setup.sh --key NOVA.pem`, teste com
  `./run.sh --doctor` e apague a antiga na página.
- **Desinstalar**: `sudo /opt/factory-setup/broker/setup.sh --uninstall` (a auditoria fica).

### Falhas do broker

| Sintoma | O que fazer |
|---|---|
| `broker indisponível` | `systemctl status factory-broker.socket`, `journalctl -u factory-broker`; `id` mostra `factory-client`? |
| `permissions` / `GitHub respondeu 422` | permissões da App ou repositório sem a instalação |
| `não foi possível assinar o JWT` | chave ausente ou inválida: rotacione |
| `repositório fora da lista` | rode o setup de novo depois de incluir no `config.json` |
| `push recusado` (tarefa `blocked`) | o motivo está no `--status` e na auditoria; corrija e `--retry` |
| `outra versão do protocolo` | a fábrica foi atualizada: refaça a cópia e rode o setup |
| `push recusado até mesclar o branch padrão` | nada a fazer: a próxima tentativa mescla e reenvia |
| `concluir à mão` | PR que a App não pode alterar (aberto com o seu login): a fábrica só acompanha merge/fechamento |
| `caminho protegido` sempre no mesmo PR | alguém mudou caminho protegido no branch da fábrica: termine o PR à mão |
| relógio do WSL atrasado (JWT recusado, 401) | `sudo hwclock -s` ou `wsl --shutdown` |

A auditoria não tem rotação automática.

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `run.sh` | CLI |
| `config.json` | lista explícita de projetos |
| `prompt.md` | instruções do agente |
| `scripts/` | `common`, `config`, `repo`, `sandbox`, `guard`, `pipeline`, `scheduler`, `report` |
| `broker/` | broker, cliente `factory-gh`, units, `setup.sh`, `audit-workflows` |
| `tests/` | `tests/run.sh [filtro]` e `python3 -B -m unittest discover -s tests` |
| `state/` | clones, worktrees, estado, locks, caches, quarentena |
| `logs/`, `reports/` | logs e relatório |

As pastas `futlens/`, `canonkit/` etc. ao lado são **suas cópias de trabalho**: a fábrica não lê nem
grava nelas.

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
(`openspec/changes/<nome>`). É assim que o PR #60 do canonkit cobre o primeiro item.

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
O autor do PR é a App: use "pedir mudanças" ou escreva um comentário contendo `/factory rework` com o
pedido. Só o dono do repositório é ouvido; comentários de linha individuais não são lidos, só o corpo de
comentários e reviews. PRs abertos antes, com o seu login, não podem ser atualizados pela App: a fábrica só
acompanha merge/fechamento ("concluir à mão"). A pasta `prototipo-fabrica/` é caminho protegido do canonkit:
a fábrica não altera a si mesma.

## Recuperação

| Situação | O que acontece / o que fazer |
|---|---|
| commit ok, push falhou | próxima rodada refaz só o push |
| push ok, PR falhou | próxima rodada refaz só o PR (checando antes se já existe) |
| Ctrl-C / TERM | filhos encerrados, tentativa não conta, retoma no mesmo estágio |
| tarefa `blocked` | ver o motivo (`--status`) e o log; `--retry` move a worktree alterada para `state/quarantine/`, guarda o commit em `refs/factory-quarantine/`, apaga o branch local e recomeça do remoto |
| árvore difere da validada | bloqueia; `--retry` |
| vucofin | termina em `ready_to_commit`: revise e faça commit/push em `state/worktrees/vucofin/<id>`. **Antes de abrir a worktree no editor ou rodar algo nela, confira `git status --ignored`**: arquivos ignorados (build, config local) não passam pelas verificações da fábrica |
| branch remoto órfão | apague-o no GitHub ou use `--link` |
| apagar `state/` | seguro para o GitHub (dedup por branch/PR), mas perde tentativas, custos e aprovações |

A recuperação automática respeita `min_interval_minutes`.

## Modelo de segurança

Controles técnicos:

- **Credenciais**: a chave e os tokens ficam no broker (outro usuário). O sandbox do agente nega o socket
  do broker, sockets Unix, Docker, `/run/WSL`, qualquer `*.pem`, `sudo`/`su`/`wsl.exe`. O git da fábrica não
  usa a rede.
- **Agente**: `claude -p --permission-mode auto --permission-prompts none --strict-mcp-config`, ambiente
  limpo (`env -i`), e `--settings` com sandbox obrigatório (sem execução fora dele),
  `blockReadsOutsideWorkingDirectories`/`blockWritesOutsideWorkingDirectories` (reabrindo só toolchains, o `.git`
  do clone e o cache da tarefa), `denyRead` para credenciais, `~/dev`, `/mnt/<letra>`, suas pastas e os outros
  clones; `denyWrite` no `.git` do clone, na configuração de agentes, em `~/.cargo` e no toolchain do vucofin
  (`CARGO_HOME` e caches são por tarefa); `permissions.deny` para git que escreve, `gh`, publicação, deploy, docker,
  WebFetch e WebSearch. `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` faz o Claude Code ignorar, no Linux
  (segundo a documentação; não exercitado aqui), o `excludedCommands` do seu `~/.claude/settings.json` (`git push`, `gh pr create` fora do sandbox).
- **Setup, validação e hooks**: dentro do `bwrap`, HOME vazio salvo toolchains (somente leitura), `.git`
  somente leitura, sem `/run` nem `/mnt`, sem credenciais, sem rede (exceto setup). Sem `bwrap` funcional, nada
  roda.
- **Commit**: rodam só `pre-commit`, `commit-msg` e `pre-push` de `.husky/` ou `.githooks/` **versionados no
  commit base e inalterados**; eles podem reprovar, mas o commit é criado pela fábrica (`commit-tree` sobre a
  árvore validada). Hook que precisa gravar no `.git` (ex.: `lint-staged`, usado pelo palapp) falha e a tarefa
  não é publicada.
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
- Seus **hooks de usuário** (CanonKit) e os **hooks versionados do projeto** (`.claude/settings.json`)
  rodam fora do sandbox. Se um hook do projeto chama um script do próprio repositório que o agente pode
  editar, esse script roda sem isolamento. Proteja-o em `protected_paths`. Esse código alcança o socket do
  broker: continua preso à política (só `claude/factory/*` e PRs da App), mas pula as verificações da
  fábrica (segredos, testes enfraquecidos). E, com `sudo`/`docker`/interop, vira root e lê a chave.
- O broker não varre o conteúdo do push em busca de segredos nem revisa código.
- O seu `allowRead` e `network.allowedDomains` de usuário se somam aos da fábrica: o que está lá (hoje,
  por exemplo, `~/dev/pitakus`, `~/.claude/projects`, `github.com`, `registry.npmjs.org`) pode continuar
  legível ou acessível ao Bash do agente.
- O processo do Claude usa sua autenticação; o custo é real.
- `setup` tem rede: um pacote malicioso pode enviar o código do repositório para fora (sem credenciais suas).
- A varredura de segredos é por padrões; não substitui revisão nem o secret scanning do GitHub.
- Detecção de teste enfraquecido é heurística (não pega asserção trivializada).
- Valores de `FACTORY_*` no ambiente mudam raiz, config e base de clone; não os defina no cron.
- **Revise o PR.** Nada aqui substitui revisão humana.

## Agendamento (exemplos, **não instalados**)

cron:

```cron
*/30 * * * * cd "$HOME/fabrica" && ./run.sh --once >/dev/null 2>>"$HOME/fabrica/logs/cron.err"
```

systemd (usuário): `~/.config/systemd/user/fabrica.service`

```ini
[Unit]
Description=Fabrica de software (uma rodada)
[Service]
Type=oneshot
WorkingDirectory=%h/fabrica
ExecStart=%h/fabrica/run.sh --once
TimeoutStartSec=12h
```

`~/.config/systemd/user/fabrica.timer`

```ini
[Timer]
OnCalendar=*:0/30
Persistent=true
[Install]
WantedBy=timers.target
```

Depois: `systemctl --user enable --now fabrica.timer` e, no servidor, `loginctl enable-linger`.
A trava global impede rodadas sobrepostas.

## Levar para o N95

1. Instalar git, jq, python3, openssl, bubblewrap, socat, shellcheck, nvm + Node 26, Claude Code, uv, rustup (se usar vucofin,
   mais `libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev`), `espeak-ng ffmpeg` (testes do python-tts).
2. Ubuntu 24.04: se `--doctor` disser que o bwrap não funciona, há restrição de AppArmor a user namespaces.
3. `claude` (login) e `git config --global user.name/email`.
4. Copiar `run.sh`, `scripts/`, `broker/`, `tests/`, `config.json`, `prompt.md`, `README.md` (não `state/`),
   gerar uma chave nova para essa máquina, instalar o broker e rodar `tests/run.sh`, os testes do broker e
   `./run.sh --doctor`.
5. 16 GB: comece com `max_workers: 1`.
6. Não rode a fábrica em duas máquinas ao mesmo tempo: o lock é local.

Nenhum caminho de usuário é fixo; `PATH` é completado com o Node mais novo do nvm.

## Voltar à versão anterior

Os originais estão em `backup-original-2026-12-29/` (`run.sh`, `prompt.md`, `config.yaml`, `teste.log`).
Para voltar, copie-os de volta para a raiz. Atenção: o `run.sh` antigo trabalha **nas suas cópias de
trabalho** e usa `git add -A`. `config.yaml` na raiz foi substituído por `config.json` e não é mais lido.
