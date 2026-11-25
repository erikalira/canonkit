# Handoff — análise do A2UI (Google) para o canonkit

Criado em 2026-11-24. Análise apenas: nada é instalado, integrado ou commitado sem autorização.

## Pergunta

O A2UI (Agent-to-User Interface) é o protocolo aberto do Google em que um agente envia dados de layout e o app renderiza com os próprios componentes nativos (React, Angular, Lit, Flutter, SwiftUI, Compose). Queremos saber:

1. **O que inspira:** ideias do A2UI que o canonkit poderia adotar nas próprias regras (agentes, packs `ui-design`/`ui-review`/`react`, o padrão em `docs/plans/ui-lean-states-handoff.md`).
2. **O que o canonkit já faz melhor:** onde o canonkit já cobre o mesmo terreno com mais profundidade (revisão de UX/acessibilidade pela Pixie, direção visual pela Nova, carregamento progressivo, roteamento por risco, segurança).
3. **Relação recomendada**, escolhendo uma:
   - **(a) Ferramenta de projeto**, como Graphify e OpenSpec (`npx canonkit tool add a2ui`, com bloco gerenciado e `docs/tools.md`);
   - **(b) Stack pack** (`stack-packs/a2ui/`) com as regras para quem implementa com A2UI;
   - **(c) Integrar alguns pontos** nas regras existentes, sem dependência do A2UI;
   - **(d) Nada por enquanto.**

Atenção à diferença de categoria: Graphify e OpenSpec ajudam **o time a trabalhar** (grafo de código, estado de mudança). O A2UI é um **protocolo de runtime** que o produto adota ou não. Isso pesa contra (a) e a favor de (b) ou (c); a análise deve confirmar ou refutar.

## Fontes

- Spec e repositório oficiais do A2UI (versão atual do protocolo; a skill `a2ui-migration` cita v0.8, v0.9, v0.9.1 e v1.0).
- Skills `a2ui` e `a2ui-migration`, instaladas pela usuária em 2026-11-24 em `~/.agents/skills/` (via symlink em `~/.claude/skills/`). O caminho está fora da leitura da sandbox; carregar pela ferramenta Skill.
- No canonkit: `docs/tools.md` (como uma ferramenta de projeto se integra: "canonkit integrates, it never installs"), `stack-packs/` (formato dos packs), `agents/pixie.md`, `agents/nova.md`, `agents/gard.md`, `stack-packs/ui-design/SKILL.md`, `stack-packs/ui-review/SKILL.md`, `stack-packs/react/SKILL.md`.

Rede: a sandbox bloqueia hosts fora da allowlist (`github.com` já foi negado). Se um host for negado, registrar qual e por qual ferramenta, sem contornar; a usuária decide liberar.

## Eixos de comparação

- **Segurança:** o A2UI evita que um agente remoto envie código executável (catálogo de componentes confiável). Que regras Gard/`ui-review` deveriam ter para UI gerada por agente?
- **Estados e streaming:** como o A2UI trata carregamento incremental, erro e atualização parcial, comparado com o carregamento progressivo do canonkit (`agents/bob.md:56-58`).
- **Catálogo de componentes:** a ideia de "um componente por tipo de estado" do ui-lean-states parece com o catálogo do A2UI?
- **Acessibilidade:** quem garante WCAG AA na UI gerada, o renderer ou o agente?
- **Custo:** dependências, manutenção da integração e contexto (bloco gerenciado do `AGENTS.md` tem teto de 3.000 palavras).

## Risco e owners

A análise é LOW (só leitura). A decisão que sair dela pode ser MEDIUM/HIGH: uma ferramenta nova ou um pack novo é contrato público do canonkit (**Archie**). Se tocar em UI gerada por agente remoto, entra **Gard**. Se entrar regra de UX, **Pixie**. Implementação fica para outra mudança, com proposta via **Virgo**.

## Entrega

Um relatório curto (veredito na primeira linha, depois os 3 itens da pergunta, com evidência citada por URL ou `arquivo:linha`) salvo como seção "Resultado" neste arquivo, mais as próximas ações propostas. Nada aplicado.

## Resultado (2026-11-24, Archie)

**Veredito: (c), estreito.** Uma regra de segurança no Gard, sem dependência do A2UI. (a) e (b) rejeitadas por ora. A hipótese de categoria se confirma: o A2UI é um conjunto de bibliotecas de runtime nas dependências do produto (`@a2ui/react`, `@a2ui/web_core`, `a2ui_flutter`, `a2ui-agent-sdk`), sem binário nem fluxo de trabalho do time. As ferramentas de projeto do canonkit são binários no PATH que ele só detecta (`docs/tools.md:1-5`, `:56-60`).

**Fontes:** `a2ui.org/llms.txt` e `a2ui.org/specification/v1.0-a2ui/` via WebFetch (lidos os primeiros 100k de 117k caracteres); skills `a2ui` e `a2ui-migration`. Nenhum host negado; `github.com` não foi tentado.

**Fatos verificados:**
- O protocolo atual é a v1.0. Antes vieram v0.9.1 e v0.9; a v0.8 está deprecada. Os nomes das mensagens mudam entre versões, e a skill avisa para não escrever A2UI de memória.
- Mensagens: `createSurface`, `updateComponents`, `updateDataModel` e `deleteSurface`, do agente para o renderer; `action` e `error`, de volta.
- Referência ausente vira placeholder; mensagens chegam na ordem em que foram geradas; o erro leva código, `surfaceId`, caminho JSON-pointer e mensagem, e volta ao modelo para ele se corrigir.
- O catálogo não pode ser buscado pela rede. Funções `requiresUserActivation` só rodam num gesto da pessoa. `sendDataModel` vai só para o agente que criou a superfície.
- Acessibilidade: "enforcement falls to catalog and renderer implementations", via `@accessibility`.
- O trecho lido não orienta sobre prompt injection nem sobre segurança de URL e imagem em `openUrl`/`Image`.

**1. O que inspira (inferência):**
- **Gard:** UI gerada por agente é saída não confiável. Ela só renderiza por uma lista fixa de componentes permitidos, nunca como HTML ou código. Cada ação que ela dispara exige a mesma autorização de uma ação da pessoa, e efeito colateral exige gesto real. URL e imagem vindas do modelo são entrada não confiável, e o estado da UI volta só para o agente que a criou. Estende a linha de fluxos agênticos (`agents/gard.md:20`), sem seção nova.
- **ui-review M3 (opcional, Pixie):** para UI gerada, checar acessibilidade no catálogo de componentes, não em cada payload.
- O "um componente por tipo de estado" do ui-lean-states é só analogia: o catálogo do A2UI é allow-list de segurança, e o lean-states trata de consistência visual. Não misturar os dois.

**2. O que o canonkit já faz melhor (verificado nos arquivos):**
- **Carregamento:** o A2UI diz só "placeholder se faltar". O canonkit espera só o essencial, adia o resto, carrega primeiro as imagens da primeira tela e dá a cada parte fallback próprio, tamanho reservado e erro local (`agents/bob.md:56-58`).
- **Estados:** o canonkit nomeia loading, empty, error, partial, success e permission, cada um com recuperação, e checa ação repetida e atualização fora de ordem (`stack-packs/ui-review/SKILL.md:39-53`). O A2UI só exige entrega em ordem.
- **Erros:** classificados por código, nunca pelo texto (`agents/bob.md:55`).
- **Segurança e revisão:** roteamento por risco e revisão da superfície renderizada.

**3. Relação:** pack (b) rejeitado por ora. Seria um contrato público novo amarrado a um protocolo que mudou quatro vezes, e as skills da usuária já cobrem a implementação. Rever (b) quando um projeto que usa canonkit adotar `@a2ui/*` ou `a2ui_flutter` no manifesto e a v1.x estiver estável há algum tempo. O Archie bloquearia hoje um pack ou uma ferramenta.

**Risco e owners do seguimento:** linha no Gard é MEDIUM (owner Gard; Virgo propõe e aplica; Quinn confere depois). Linha no ui-review, MEDIUM (owner Pixie). Sem ADR.

**Próximas ações propostas:**
1. Perguntar à usuária se a linha do Gard entra como mudança própria, separada de `feat/ui-lean-states`.
2. Opcional: ler o resto da spec (a partir do caractere 100000) para confirmar se não há orientação sobre URL ou prompt injection.

## Pergunta extra: o instalador `npx skills add` como inspiração

A usuária instalou as skills com `npx skills add a2ui-project/a2ui` (CLI `skills@1.9.0`, da Vercel). Comparar com o `canonkit install` (`docs/install.md`), que já tem escopo usuário/projeto, vários harnesses, `--dry-run`, manifesto com IDs estáveis e receipt de segurança por projeto. Pontos do fluxo deles a avaliar:

- **Um diretório canônico com symlinks:** instala uma vez em `~/.agents/skills/<skill>` e liga por symlink a cada harness (opção "Symlink (Recommended)"). O canonkit grava uma cópia por harness, que um reinstall sobrescreve. Pesar: deduplicação e uma fonte única contra o Windows (symlink exige privilégio ou modo desenvolvedor, e a matriz de CI inclui Windows) e o fato de a sandbox não ler `~/.agents` (por isso só a ferramenta Skill conseguiu ler essas skills).
- **Escolha de agentes por nome:** são 79 alvos detectados, com seleção múltipla. O canonkit tem uma lista fixa de harnesses.
- **Avaliação de risco antes de instalar:** mostra Gen, Socket e Snyk por skill (aqui, `a2ui-migration` e `find-skills` vieram com Snyk "Med Risk") e avisa "they run with full agent permissions". Avaliar se specialists, stack packs ou ferramentas de terceiros no canonkit deveriam mostrar algo parecido. Owner: **Gard**.
- **Oferta casada:** no fim, um prompt "uma vez só" oferece instalar `find-skills`, com Yes como padrão. Provavelmente um contra-exemplo: o canonkit não deveria instalar nada que não foi pedido.

Owners: **Archie** para o formato da instalação (é contrato público do canonkit) e **Gard** para a avaliação de risco e para os symlinks. Entrega: a mesma seção de resultado, separada da do A2UI.

## Resultado da pergunta extra (2026-11-24, Archie e Gard)

Os dois rodaram em paralelo, só leitura, em `opus`/`high` por pedido da usuária. O `canonkit models show` indicava Archie em opus/medium e Gard em sonnet/medium. Nenhum host de rede foi negado. Os dois leram `skills.sh` e `raw.githubusercontent.com` via WebFetch. Nenhum montou uma sonda empírica: não havia a ferramenta Write, e a análise vem do código e dos testes existentes.

**Veredito: manter o formato atual do `canonkit install`** (uma cópia por harness, lista fixa de 4 harnesses, sem oferta casada). Não adotar symlink, nem como opção. Nada bloqueia, e nenhum risco urgente ou segredo exposto. O que vale aproveitar do `skills` CLI é pouco e pontual (lista abaixo). As duas skills "Med Risk" são decisão da usuária, com o Gard aconselhando.

### 1. Diretório canônico com symlinks: não adotar (Archie e Gard concordam)

- Recusar link é regra de segurança deliberada e testada. A gravação global faz `lstat` em cada componente do caminho e recusa symlink ou junction (`bin/install-manifest.js:70-81`, `bin/security.js:123-133`). A escrita atômica repete a checagem antes do `rename` (`bin/install-manifest.js:93-106`). Os packs fazem o mesmo (`bin/stack-packs.js:58-59`). Há testes para HOME ligado por link e para junction (`test/e2e/cli-hooks.test.js:626-636`, `test/e2e/uninstall.test.js:374-387`).
- A deduplicação já existe onde ela importa: `~/.agents/skills` é uma entrada só, com donos `[codex, opencode]` (`bin/cli.js:2401-2405`, `:4240`). Claude e Copilot só leem o próprio diretório. Os agentes não admitem link, porque o formato muda por harness (`.md`, `.toml`, `.agent.md`, `bin/cli.js:4232`).
- O manifesto guarda um ID e um hash por arquivo físico (`bin/cli.js:4237-4243`). É isso que detecta cópia editada, gera o `.local.bak` (`bin/install-manifest.js:386-390`) e permite desinstalar por entrada. Com link, o alvo passa a ser controlado por outra ferramenta.
- A sandbox foi verificada: o Bash lê `~/.claude/skills/orchestrate/SKILL.md`, que é cópia real, e não lê `~/.claude/skills/a2ui/SKILL.md`, porque o alvo fica em `~/.agents`. Com link, shell e hooks perderiam a leitura das skills do canonkit.
- No Windows, symlink de diretório exige privilégio ou modo desenvolvedor (https://nodejs.org/api/fs.html#fssymlinktarget-path-type-callback). Os testes já pulam em EPERM. Uma opção a mais dobraria a matriz de CI.
- Sinal para reavaliar (inferência): surgir um harness que só leia um caminho canônico compartilhado.

### 2. Escolha de agentes: não trazer os 79 alvos (Archie)

Lista fixa com o menu desmarcado (`bin/cli.js:452-478`, `docs/install.md:35-41`). O OpenCode fica fora de propósito, por causa do fallback para `~/.claude/CLAUDE.md`. Formatos que ninguém testa virariam promessa falsa. Ideia opcional (MEDIUM; Pixie para o menu, Archie para o contrato): mostrar "(detectado)" ao lado de Claude, Codex e Copilot, **sem pré-marcar**. Pré-marcar mudaria o contrato documentado, e o OpenCode nunca entraria.

### 3. Avaliação de risco antes de instalar (Gard)

- **Seria teatro:** nota Snyk/Socket para specialists e packs, que saem do próprio pacote, publicado com `--provenance --ignore-scripts` (`.github/workflows/release.yml:181`). Não chamar serviço externo no install nem bloquear por nota de terceiro.
- **Ajudaria:**
  - (a) O equivalente útil ao aviso "full agent permissions": mostrar o `access` de cada agente antes de gravar e avisar que no Codex, OpenCode e Copilot o agente é instalado sem restrição (`docs/install.md:621,634`). MEDIUM (saída do install = contrato público): Archie para o formato, Bob implementa, Gard revisa.
  - (b) Ferramentas de terceiros já estão bem cobertas: pin, `--ignore-scripts` e `--only-binary` (`docs/tools.md:64,70,77`), mais comando, locais e confirmação (`docs/install.md:88-96`). No máximo, uma linha sobre rodar um binário de terceiro com os privilégios da usuária e comparar a versão detectada com o pin. LOW, Bob.
  - (c) Documentar `npx canonkit@<versão>` e `npm audit signatures`. LOW, Spencer.

### 4. Oferta casada: contra-exemplo (Archie e Gard)

O CLI deles oferece, dentro de uma instalação já aprovada, um item não pedido com Yes como padrão, e esse item serve para instalar mais itens. O análogo no canonkit é aceitável: Graphify e OpenSpec só vêm pré-marcados se o binário já existe, e uma ferramenta ausente é pulada com instruções, nunca instalada (`bin/cli.js:509`, `:527-529`, `:545-553`). A linha existe no código, mas não está escrita. Regra proposta, a ser redigida pelo Spencer e aprovada pelo Archie (LOW): *"O canonkit instala e executa apenas o que a pessoa escolheu nesta execução; nunca oferece um item fora do pedido, e só pré-seleciona o que já está presente na máquina, sem baixar, instalar ou executar código novo."* Fitness function: um teste de menu afirmando que uma ferramenta ausente nunca vem pré-marcada.

### 5. Convivência com o `skills` CLI (já coberta, com lacunas pequenas)

- **(a) Destino de skill do core é symlink de outra ferramenta:** o preflight valida todos os destinos antes de gravar (`bin/cli.js:922-924`) e aborta; pela leitura do código, `--dry-run` também mostra a recusa. Lacuna: a mensagem é "Security destination contains a symbolic link or junction", sem o caminho (`bin/security.js:130-132`).
- **(b) O mesmo diretório físico:** só ocorre via link e cai em (a). Cenário realista (inferência): `npx skills add erikalira/canonkit -g` criaria `~/.agents/skills/orchestrate` real e `~/.claude/skills/orchestrate` como link. `install --claude` recusaria. `install --codex` sobrescreveria, com `.local.bak`, e deixaria o lock do `skills` CLI divergente.
- **(c) Entradas alheias:** `reference` só grava nomes de `skills/` e `write` recusa caminhos fora do catálogo (`bin/install-manifest.js:356`). `uninstall` só percorre o manifesto e só remove diretório vazio (`:452`, `:482`, `:521-526`). Os links `a2ui*` ficam intactos.
- Lacunas:
  - `reference` não tem preflight (`bin/cli.js:4351-4357`, `2337-2364`): grava os blocos e só depois falha nas skills. Rodar de novo completa.
  - Nenhum teste cobre um symlink no destino de uma skill do core.
  - `doctor` não verifica skills (`bin/cli.js:2828-3141`): uma skill do core trocada por link ou por cópia de terceiro passa despercebida.
  - `docs/install.md:1333` sugere que `~/.agents/skills` é só do canonkit.

### 6. As duas skills "Med Risk" (Gard; a decisão é da usuária)

O achado do Snyk é o mesmo nas duas: W011, "Third-party content exposure (indirect prompt injection risk)", nota 0.10 (https://skills.sh/vercel-labs/skills/find-skills/security/snyk, https://skills.sh/a2ui-project/a2ui/a2ui-migration/security/snyk). Gen e Socket deram "Pass" para a `find-skills`.

- **`find-skills`: recomenda remover** (risco MEDIUM, ação LOW).
  - A descrição dispara com qualquer "how do I do X", então fica ativa em quase toda sessão.
  - O corpo manda rodar `npx skills add <owner/repo@skill> -g -y`: instala no global, pula a confirmação e não fixa versão.
  - Escolhe skill por popularidade, não por revisão.
  - Contorna "não instalar o que não foi pedido" e o roteamento de dependência que executa código para o Gard.
  - Continuam valendo o prompt de permissão do Bash e a allowlist de rede.
- **`a2ui-migration`: manter só se houver uma migração de A2UI em vista**, e de preferência no projeto (LOW). O gatilho é estreito. Mas a seção "Adding a case" manda gravar `references/...` ao lado do próprio arquivo, ou seja, no diretório global compartilhado. O procedimento também instala dependências, roda o CI do repositório alheio e afrouxa pins.

### Seguimentos propostos (nenhum aplicado)

| # | Seguimento | Risco | Owner / quem faz |
|---|---|---|---|
| 1 | Mensagem do preflight passa a citar o caminho e o motivo, mais um teste e2e com `~/.claude/skills/orchestrate` como symlink (status 1, caminho na saída, nada gravado, skip em EPERM) | LOW | Bob; Quinn revisa o teste |
| 2 | `reference` reaproveita o preflight de `planInstall` | LOW | Bob |
| 3 | `doctor` avisa (WARN) quando uma skill do core é link ou diverge do hash do manifesto | MEDIUM | Bob; Gard revisa |
| 4 | Seção de convivência com `npx skills` em `docs/install.md`: corrigir `:1333` e avisar para não instalar o canonkit pelo `skills` CLI | LOW | Spencer |
| 5 | Regra "nunca oferecer item fora do pedido" em `docs/tools.md`/`docs/install.md`, mais um teste de menu | LOW | Spencer redige, Archie aprova; Bob faz o teste |
| 6 | Mostrar o `access` por agente antes de gravar, com aviso de "sem restrição" fora do Claude Code | MEDIUM | Archie (formato), Bob, Gard revisa |
| 7 | Opcional: "(detectado)" no menu de harnesses, sem pré-marcar | MEDIUM | Pixie e Archie |
| 8 | Remover `find-skills`; decidir o destino de `a2ui-migration` | LOW | Usuária |

Sem ADR: registrar a decisão neste handoff basta (Archie).

**O que NÃO fazer:**
- Adotar symlink ou junction.
- Afrouxar `regularPath`/`safePath` para seguir links "conhecidos".
- Abrir `~/.agents` no `allowRead` para compensar (se a usuária quiser auditar pelo Bash, basta `~/.agents/skills`, e a decisão é dela).
- Pré-marcar o OpenCode.
- Oferecer qualquer item não pedido.
- Fazer `uninstall` ou `reference` tocar em entradas fora do catálogo.

### Achados incidentais

- **Links quebrados na `a2ui-migration`:** os relativos `../../../specification/...`, `../natural-writing` e `../pr-hygiene` pressupõem o repositório A2UI e quebram no escopo global. Confiança alta. Owner: upstream.
- **Sem auditoria local das skills de `~/.agents`:** a sandbox não lê o diretório e o Read é barrado por `blockReadsOutsideWorkingDirectories`. Só a ferramenta Skill alcança o conteúdo. Confiança alta.
- **`test/e2e/uninstall.test.js:374` depende do dashboard compilado:** um checkout limpo falha sem `npm run dashboard:build`. Confiança alta na causa, média sobre o CI já fazer esse build.
- **Mensagem genérica do preflight** (`bin/security.js:130-132`): coberta pelo seguimento 1.

### Decisões da usuária (2026-11-24)

- **Linha do A2UI no Gard:** antes de decidir se entra como mudança própria, o Gard lê o resto da spec v1.0 (a partir do caractere 100000) para checar URL, imagem e prompt injection. Resultado no adendo abaixo.
- **Seguimentos 1 a 5:** aprovados para implementar numa mudança separada de `feat/ui-lean-states`, num branch criado a partir do `main` local. O 3 é MEDIUM (Gard revisa depois). Os 6 a 8 ficam só registrados.
  - **Seguimento 4 aplicado** (2026-11-24) no branch `docs/third-party-coexistence` (commit `78a8691`), junto com a mudança D de `docs/plans/tools-overview-handoff.md` (ver "Aplicado" lá). Os seguimentos 1, 2, 3 e 5 continuam pendentes.

## Adendo: resto da spec A2UI v1.0 (2026-11-24, Gard, opus/high)

**Veredito: a linha do Gard fica, com ajustes.** Fontes: `a2ui.org/specification/v1.0-a2ui/` do caractere 100000 até o fim, `llms.txt`, `concepts/catalogs/`, `concepts/actions-and-functions/` e `specification/v1.0-basic-catalog-implementation-guide/`, todos via WebFetch. Nenhum host negado. Os trechos vieram do resumo do WebFetch e são literais só entre aspas.

**Correção do Resultado:** "não orienta sobre URL e imagem" vale só para a spec principal. O guia do catálogo básico tem regras de esquema.

- **(a) Prompt injection:** nada na spec. O mais próximo: o agente envia componentes, "never raw HTML, CSS, or executable scripts" (`concepts/catalogs/`). A spec não trata a UI como não confiável, então a linha do Gard precisa dizer isso.
- **(b) `openUrl`:**
  - O guia exige "Strictly validate that the resolved URL protocol/scheme is either `https:` or `http:`" e gesto físico real.
  - A spec, em "Security Boundaries and Verification", manda declarar funções com `requiresUserActivation` como `rendererOnly`, fora do alcance do agente.
  - Não há lista de origens nem confirmação.
- **(c) Imagem:**
  - Aceita só `http:`, `https:`, `data:` e caminho relativo; rejeita `//host`. `data:` não tem restrição de MIME.
  - Nada sobre origem: uma URL `https://atacante/?d=<dado>` vaza dado e IP sem gesto (inferência).
  - O Text proíbe links e imagens no Markdown, mas pede um parser Markdown "when possible". Um parser padrão reabre (b) e (c) (inferência).
- **(d) Limites:** toda mensagem valida contra esquema; há limites só no regex (256 e 4.096 code points). Não há limite de tamanho de mensagem, de número de componentes nem de profundidade. Um `data:` "can be megabytes long".
- **(e) Outros:**
  - `sendDataModel` vai "exclusively to the agent that created the surface" (confirmado).
  - Novo: `action.metadata.extensions` pode levar "authorization tokens back to the agent". É um fluxo de segredo que não deve cair no prompt.
  - A autorização no backend não está na spec: fica como princípio do Gard.

**Texto proposto** para estender `agents/gard.md:20` (ou um bullet logo abaixo):

> Agent-generated UI (A2UI and the like) is untrusted output even from your own agent: it renders only through a fixed component catalog, never as HTML or code, and Markdown text without raw HTML, links or images; a side-effect function runs only on a real user gesture and is never agent-callable (`rendererOnly`); an action reaching the backend is authorized as the person's own request; every model-supplied URL and media source is untrusted input — scheme allow-list (`http`/`https`; `data:` for media only, never protocol-relative `//`), plus an origin allow-list or proxy wherever the surface shows data an outbound image URL could leak; surface state goes only to the agent that created it, and any token in action metadata stays out of the prompt; set message size, component count and depth limits in the renderer, since the protocol sets none.

**Seguimento:** MEDIUM (muda o comportamento de revisão de um agente). Virgo aplica, Quinn revisa depois e o Gard confere se o sentido mudar.

**Decisão da usuária (2026-11-24):** entra como mudança própria, na **versão condensada** abaixo. O Gard confere se o sentido se manteve, Virgo aplica, Quinn revisa depois. Branch próprio a partir do `main` local; sem commit sem perguntar.

> Agent-generated UI (A2UI and the like) is untrusted output: fixed component catalog only, never HTML/code or Markdown links/images; side effects need a real user gesture and are never agent-callable; backend actions are authorized as the person's own; model-supplied URLs/media need a scheme allow-list plus an origin allow-list or proxy where data could leak; tokens in action metadata stay out of the prompt; the renderer caps message size and depth.

**Incidental (upstream):** `llms.txt` aponta para `v1.0-basic-catalog-implementation-guide.md`, que vem vazio porque a diretiva `--8<--` não resolve. Quem lê a versão para LLM perde as regras de mídia e de `openUrl`. Confiança média.
