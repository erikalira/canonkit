# ADR 0010 — Nomes de papel como identificadores públicos dos agentes; migração sem apagar o que a pessoa escreveu

- Status: aceita em 2026-12-22, depois da revisão independente da tarefa 5.2 (architect, security-reviewer, qa-reviewer) sobre a última edição de código.
- Data: 2026-12-22
- Dono: tech-writer (registro). A decisão de contrato é do architect; a remoção de arquivos da pasta do usuário e o reconhecimento no gate são do security-reviewer.
- Mudança: [`openspec/changes/archive/2026-12-22-rename-agents-to-role-names`](../../openspec/changes/archive/2026-12-22-rename-agents-to-role-names/proposal.md) (design, spec delta e tarefas com evidência na mesma pasta); spec principal: [`openspec/specs/agent-naming`](../../openspec/specs/agent-naming/spec.md). Aviso ao usuário: [release notes 4.0.0](../release-notes/4.0.0.md).

## Contexto

Os agentes eram chamados por persona (`scott`, `bob`, `gard`, ...). Quem instala não
sabe pelo nome o que cada um faz, num dispatch, num relatório, numa mensagem do gate
ou na lista de agentes. O nome é o identificador em todo lugar: o arquivo-fonte
`agents/<name>.md` tem de bater com o `name`, os arquivos instalados (Claude, Codex
TOML, OpenCode, Copilot `.agent.md`) derivam dele, `models.json` indexa por ele, o
hook reconhece revisores por ele e o dashboard o usa para agrupar. Trocar o nome é,
portanto, quebrar um contrato público (**BREAKING**, versão 4.0.0), e a troca é
difícil de desfazer: instalações, recibos, `models.json` e telemetria de pessoas
reais já usam os nomes antigos.

Restrições que moldam a migração:

- `InstallManifest.validate` rejeita um recibo com id desconhecido. Se o 4.0 deixasse
  de conhecer os ids antigos, nenhum recibo 3.x poderia ser lido.
- `manifest.write` faz backup e sobrescreve um arquivo sem registro.
- Um recibo `observed` registra que o arquivo já existia com aqueles bytes
  (instalado antes da 2.3.0 e nunca alterado): não prova que o CanonKit o escreveu.
- Especialistas são adicionados por projeto com `add` e não têm recibo.
- O hook e o dashboard são distribuídos isolados e não importam `bin/`.

## Decisão

1. **O nome de papel é o identificador público.** Arquivo-fonte, `name`, arquivo
   instalado, tipo de dispatch, chave de `models.json`, argumento de `add`/`remove`,
   mensagem do gate e telemetria usam `product-owner`, `architect`,
   `software-engineer`, `qa-reviewer`, `security-reviewer`, `ux-reviewer`,
   `performance-reviewer`, `devops`, `tech-writer`, `harness-maintainer` e, nos
   especialistas, `data-analyst`, `game-designer`, `visual-designer`,
   `audio-designer`, `ml-engineer`. A persona sobrevive só como rótulo de exibição no
   dashboard (`software-engineer (Bob)`), porque ele é o único consumidor: nenhum
   campo novo no frontmatter. Textos e corpos dos agentes também deixam de usar
   persona, para que instrução e identificador não divirjam. Autoridade, acesso,
   níveis e roteamento não mudam.
2. **Uma tabela, um módulo.** O mapa antigo→novo mora em `bin/renames.js` e serve
   limpeza, `add`/`remove`, escolha de modelo, doctor e o relatório de cópias antigas.
   O hook, o dashboard (`graph-model.js`, `activity.html`) e `dashboard/serve.js` têm
   uma cópia cada, e `test/dashboard.test.js` confere as quatro contra a tabela.
3. **Descritores aposentados ficam no catálogo.** Regra geral: **aposentar qualquer
   arquivo distribuído exige manter o descritor dele** (id, root, caminho, dono,
   marcadores), porque recibos antigos precisam continuar legíveis; o caminho de um
   manifesto nunca é fonte de autoridade. O código já diz isso acima de
   `RETIRED_GLOBAL_ARTIFACTS` (o caso do `canonkit-dashboard/index.html`). Aqui
   `bin/install-catalog.js` gera, a partir da tabela, os descritores dos agentes
   globais nos quatro formatos, das sobreposições Codex de projeto
   (`scopedSecurityManifest`) e dos três arquivos renomeados de
   `skills/orchestrate/roles/` (`bob-screens.md`, `perry-measurement.md`,
   `pipe-operations.md`). Todos levam `preserveModified` e `replacedBy`. Um fixture com
   todos os ids do catálogo 3.4.0 (`test/fixtures/catalog-ids-3.4.0.json`) impede que
   um deles se perca.
4. **Apagar exige recibo e hash inalterado.** Um arquivo de nome antigo só é removido
   quando o recibo é `created` ou `modified` e o conteúdo bate com o hash gravado.
   `observed` nunca conta como posse: `retire()` detém a posse (apaga o registro, não o
   arquivo) e o arquivo fica. Comparar com a fonte atual não serviria, pois todo
   arquivo renomeado difere ao menos no `name`. Os novos são escritos antes dos
   antigos, e o dry run não escreve nem apaga nada; cada arquivo mantido é nomeado com
   o seu substituto.
5. **Especialistas não têm recibo.** `add` e `remove` apagam as cópias de nome antigo
   do papel no projeto, editadas ou não (como `remove` já fazia com as suas), e as
   listam, também no dry run. `install` não toca nelas. Aceitam o nome antigo como
   argumento e dizem qual é o nome de papel.
6. **Sem agentes-alias.** Um segundo agente por papel carregaria duas descrições a cada
   turno e dividiria o roteamento. Os arquivos antigos mantidos são da pessoa e são
   reportados.
7. **Alias de leitura para escolhas de modelo.** Uma chave antiga em `models.json`
   continua valendo para o papel, em `models show`, no install e, por uma frase em
   `skills/orchestrate/SKILL.md`, no dispatch. A entrada de nome novo substitui a
   antiga inteira. Ler nunca reescreve o arquivo (no escopo de projeto seria editar
   arquivo do repositório); definir ou limpar a escolha de um papel grava o nome novo e
   remove a chave antiga, senão a escolha limpa voltaria.
8. **O gate e a telemetria reconhecem os dois nomes.** `REVIEWER` aceita o nome novo e
   o antigo, com a mesma regra de sufixo; nomes parecidos (`gardener`,
   `security-reviewers`) continuam recusados. O dashboard agrupa histórico antigo e
   novo num papel sem reescrever eventos.

### Decisões de implementação

Cada uma com a razão que está no código ou no design.

- **Um arquivo antigo é mantido quando o substituto não foi instalado**
  (`retireRenamed` em `bin/upgrade.js`: "kept ...: CanonKit's X was not installed").
  Apagá-lo deixaria a pessoa sem o agente: o novo pode faltar porque um arquivo da
  pessoa ocupa o lugar, ou porque a execução não copia skills.
- **`add`/`remove` de outro especialista mantém listado um de nome antigo no bloco do
  `AGENTS.md` do projeto, com a nota de renome** (`rebuildProjectBlock` em
  `bin/cli.js`: "Still installed under its old name; `npx canonkit add <name>` renames
  it"). Ele ainda pode ser despachado; mexer em outro não pode desregistrá-lo.
- **Sobras de 2.0 em `~/.agents/<old>.md` só são reportadas, nunca removidas**
  (`reportAgentsLeftovers` em `bin/cli.js`). Nada as registra e nenhuma fonte atual
  casa com o nome antigo, então não há prova de posse; apagar é decisão da pessoa. É
  uma mudança deliberada em relação ao 3.x, que apagava se idênticas (task 2.6).
- **`olderCopies` continua**, agora com casamento exato do radical do arquivo, sobre os
  nomes novos e os antigos. Continua não casando por similaridade; o que muda é a
  lista de nomes, que vem da tabela (task 2.6).
- **Aceito: `retire()` também solta as entradas `observed` das aposentadorias Codex de
  projeto com nome atual.** É a direção segura, igual à do `uninstall`: perder o registro
  nunca apaga arquivo.
- **Aceito: `add`/`remove` de um especialista apagam as cópias de nome antigo desse papel
  sem recibo nem backup**, como o `remove` do 3.x já fazia. Os arquivos de projeto
  costumam estar sob git, e a lista do que saiu é impressa.
- **Aceito: o regex de revisor do Stop gate mantém a regra de prefixo.** Um agente
  chamado `architect-<qualquer coisa>` conta como revisor, como `gard-strict` já
  contava. Não foi introduzido aqui; um aperto posterior é possível.
- **Um arquivo de nome de papel sem recibo só é pulado se o conteúdo difere do que
  seria escrito** (`isUnowned` em `bin/upgrade.js`). Um arquivo igual ao que o CanonKit
  escreveria não tem nada da pessoa a proteger e passa a ser registrado; um link ou
  não-arquivo conta sempre como da pessoa.

## Alternativas avaliadas

- **Campo `formerly:` no frontmatter.** Não chegaria ao hook nem ao dashboard e
  levaria histórico para dentro de todo arquivo de agente.
- **Instalar agentes-alias com o nome antigo.** Rejeitado: descrição em dobro a cada
  turno e roteamento dividido (decisão 6).
- **Apagar o arquivo antigo se for igual à fonte atual.** Inviável: todo arquivo
  renomeado difere da fonte ao menos no `name`.
- **Reescrever `models.json` ao ler.** Rejeitado: editaria arquivo do repositório no
  escopo de projeto.
- **Casar nomes antigos por similaridade.** `olderCopies` separa nomes de arquivo em
  palavras e não casa um nome com hífen; os antigos são achados pela tabela.
- **Substituição global de texto.** Corromperia palavras comuns (`pipe` de stdio,
  `echo` de shell, `bob` em exemplo de sudo, `nova`); a troca foi por ocorrência
  revisada.

## Consequências aceitas

- **Limite aceito.** Um arquivo registrado como `observed` (instalado antes da 2.3.0 e
  nunca alterado) não é apagado: o agente antigo e o novo ficam lado a lado até a
  pessoa apagar o antigo à mão. O doctor os lista e o install os nomeia.
- Instruções, scripts e agentes próprios que dizem "chame Gard" ou despacham `bob`
  ficam por conta de quem os escreveu; o CanonKit não edita fora dos seus marcadores.
  Os avisos estão nas release notes.
- Um projeto compartilhado carrega os dois nomes até todos atualizarem, e um projeto
  com sobreposições Codex não pode ser lido pelas duas versões ao mesmo tempo.
- O 3.4 também rejeita recibos com ids novos, então voltar exige ordem. Rollback:
  com o 4.0, `uninstall --project` em cada projeto com sobreposições Codex (o
  `uninstall` global preserva recibos de projeto), depois `uninstall`, depois instalar
  o 3.4.x. Os comandos exatos estão em "Rolling back" das release notes 4.0.0.
- Quatro cópias da tabela (hook, dois arquivos do dashboard, `serve.js`) para manter em
  sincronia, protegidas só por teste.
- Os ids dos casos de avaliação mantêm o prefixo de persona (`gard-guarded-sort-bait`);
  os casos nomeiam o papel.

## Revisitar quando

- Os descritores aposentados deixarem de ter recibo 3.x a ler (nenhuma versão
  suportada o produz): avaliar remover os de agentes e o fixture 3.4.0, na própria
  ordem inversa da regra da decisão 3.
- Surgirem relatos de pares `observed` duplicados: considerar um comando explícito de
  limpeza que peça confirmação, nunca apagar por palpite.
- Um terceiro consumidor precisar do rótulo de persona ou do nome antigo: então um
  campo de frontmatter passa a se justificar.
- Uma nova troca de nomes: esta ADR e a regra da decisão 3 são o roteiro.

## Lacunas registradas

- A versão em `package.json` continua 3.4.0 (task 4.2 pendente); as release notes já
  dizem 4.0.0.
- `.claude/agents/dana.md` do próprio repositório não pôde ser removido no sandbox
  (task 1.3).
- Os overrides Codex de projeto (task 2.2) só têm teste unitário e de link no `install`,
  sem fixture de CLI com ids antigos; o `uninstall --project` já tem (task 2.7).
