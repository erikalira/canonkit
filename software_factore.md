# CanonKit — Skill-First Architecture & Software Factory Integration

> **Nota de escopo (2026-12-13, change OpenSpec `orchestrator-ready-factory`).**
> Os três itens abaixo estão **fora de escopo**. Onde este documento os mencionar,
> esta nota prevalece.
>
> - **Experimentos e benchmarks.** Motivo: regra do projeto — medição não é
>   condição para implementar uma melhoria clara.
> - **Adapter do OpenBot** (ou de outro orquestrador). Motivo: o CanonKit é
>   agnóstico de orquestrador; um guia e a matriz de cobertura bastam
>   ([docs/orchestrators.md](docs/orchestrators.md),
>   [docs/harness-coverage.md](docs/harness-coverage.md)).
> - **Fila, scheduler ou máquina de estados no CanonKit.** Motivo: é papel do
>   orquestrador; o estado durável já vive em OpenSpec, Git e no tracker.

## 1. Missão

Evolua o CanonKit para uma arquitetura de engenharia de software agêntica baseada em conhecimento reutilizável, governança proporcional ao risco, delegação seletiva e integração opcional com orquestradores externos.

A direção arquitetural desejada é:

> A skill-first, risk-aware, runtime- and orchestrator-agnostic harness for agentic software engineering.

O objetivo de longo prazo é permitir que o CanonKit seja utilizado tanto por desenvolvedores individuais em ferramentas como Claude Code e Codex quanto em uma fábrica de software automatizada, coordenando múltiplos projetos, sessões e provedores de IA.

Considere o OpenBot como primeiro candidato a orquestrador externo:

- CanonKit: https://github.com/erikalira/canonkit
- OpenBot: https://github.com/nightly-labs/openbot
- OpenBot website: https://openbot.run/
- Agent Skills: https://agentskills.io/
- Anthropic — Agent Skills: https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills

O objetivo não é substituir o CanonKit pelo OpenBot, criar uma dependência obrigatória entre os projetos ou transformar o CanonKit em outro orquestrador externo.

O objetivo é descobrir e implementar a menor arquitetura capaz de combinar as vantagens de ambos.

---

# PARTE I — CONTEXTO E DIREÇÃO ARQUITETURAL

## 2. Estado conhecido do CanonKit

A análise que motivou esta proposta utilizou como referência:

- Versão publicada: v3.3.0.
- Branch: main.
- Commit: 34f8d2c20dfcef89bddb30eba90592d2b10580c2.
- Data da análise: 02/12/2026.

Essa referência não substitui a investigação do HEAD atual.

O CanonKit já possui, entre outros recursos:

- Dez agentes core.
- Cinco especialistas opcionais.
- Stack packs.
- Skills de orquestração, contexto, learning loop e backlog.
- Classificação de risco LOW, MEDIUM e HIGH.
- Calibração por escala.
- Autoridades de domínio.
- Revisões independentes.
- Hooks opcionais.
- Configurações de segurança específicas por runtime.
- Seleção de modelos e esforços de raciocínio.
- Integração com OpenSpec.
- Integração com Graphify.
- Routing evals.
- Quality evals.
- Telemetria local.
- Execution Graph.
- Dashboard multissessão.
- Regras de paralelismo e isolamento de escritores.
- Roadmap para ampliação da observabilidade e Agent Office.

Não recrie esses recursos.

Verifique quais continuam presentes, quais foram modificados e quais possuem limitações.

## 3. Princípios arquiteturais

Adote os seguintes princípios como direção de evolução:

### Skill-First

Conhecimento especializado deve ser reutilizável pelo agente principal, por workers e por revisores.

Uma necessidade de conhecimento não implica automaticamente a necessidade de criar outro contexto de execução.

### Agent-on-Demand

Delegue quando existir necessidade concreta de:

- Independência de revisão.
- Autoridade de domínio.
- Separação de responsabilidades.
- Isolamento de contexto.
- Isolamento de permissões.
- Paralelismo.
- Modelo ou esforço de raciocínio diferente.
- Investigação extensa.
- Governança obrigatória.
- Benefício claro de custo ou qualidade.

### Governance-First

Skills não substituem políticas, autorizações, permissões, revisões independentes ou mecanismos de segurança.

### Risk-Driven

Preserve a filosofia atual do CanonKit:

- LOW permanece simples.
- MEDIUM recebe tratamento proporcional.
- HIGH preserva owners, autorizações e revisões obrigatórias.
- Risco e escala são conceitos diferentes.

### Runtime-Agnostic

O CanonKit deve continuar funcionando com todos os runtimes oficialmente suportados.

### Orchestrator-Agnostic

O CanonKit não deve depender do OpenBot.

Integrações externas devem ser opcionais e utilizar capacidades oficiais ou interfaces estáveis, quando disponíveis.

### Decisão técnica direta

Decida por conhecimento técnico, leitura do código e uso real. Não exija eval, A/B, benchmark ou coleta de dados antes de implementar uma melhoria clara.

Sem medição, apenas não afirme que o ganho foi medido.

### Continuous Learning

Melhorias devem alimentar os mecanismos existentes de aprendizado, avaliação e evolução do CanonKit, sem comprometer privacidade e consentimento.

## 4. Separação de responsabilidades

Considere a seguinte divisão como arquitetura conceitual, não como exigência de novas camadas ou diretórios.

| Componente         | Responsabilidade                                                               |
| ------------------ | ------------------------------------------------------------------------------ |
| OpenBot            | Coordenação entre projetos, sessões, filas, workflows e agentes persistentes   |
| CanonKit           | Governança de engenharia, ownership, risco, conhecimento, revisões e qualidade |
| Claude Code        | Runtime de execução                                                            |
| Codex              | Runtime de execução                                                            |
| Outros runtimes    | Execução conforme suporte atual                                                |
| OpenSpec           | Estado durável das mudanças e especificações                                   |
| Graphify           | Evidência estrutural e relacionamentos                                         |
| GitHub             | Código, Issues, Pull Requests e colaboração                                    |
| CI/CD              | Verificação e entrega automatizada                                             |
| Dashboard CanonKit | Observabilidade da execução de engenharia                                      |
| Learning Loop      | Evolução revisada do conhecimento e das instruções                             |

Não implemente no CanonKit uma fila global de tarefas, sistema de mensagens, scheduler, gerenciador de sessões ou infraestrutura distribuída apenas para replicar capacidades existentes no OpenBot.

> Fora de escopo: fila e scheduler no CanonKit (ver nota de escopo no topo).

Não delegue ao OpenBot a autoridade sobre regras de segurança e engenharia do CanonKit.

Um orquestrador externo pode coordenar tarefas, mas não pode autorizar automaticamente ações que dependam de consentimento humano.

## 5. Restrições inegociáveis

- Não realizar uma reescrita completa.
- Não introduzir abstrações especulativas.
- Não criar um novo framework multiagente.
- Não duplicar capacidades dos runtimes.
- Não duplicar capacidades do OpenBot.
- Não duplicar artefatos do OpenSpec.
- Não introduzir APIs pagas como requisito.
- Não exigir assinaturas adicionais.
- Não aumentar permissões para facilitar a integração.
- Não desabilitar sandbox ou hooks para contornar incompatibilidades.
- Não utilizar Full Access como solução padrão de integração.
- Não simular independência por mudança de personalidade dentro do mesmo contexto.
- Não enfraquecer revisões obrigatórias.
- Não converter todos os agentes em skills indiscriminadamente.
- Não criar uma skill para cada agente sem justificativa.
- Não adicionar skills genéricas que apenas repetem capacidades nativas do modelo.
- Não importar bibliotecas externas de skills em massa.
- Não duplicar conhecimento entre agentes e skills.
- Não criar um segundo mecanismo de Learning Loop.
- Não modificar configurações globais do usuário sem autorização.
- Não acessar ou copiar credenciais, tokens de sessão ou arquivos de autenticação.
- Não realizar commit, push, merge, publicação, deploy ou ações externas sem autorização.
- Não declarar capacidades não verificadas como funcionais.
- Não tratar resultados de testes estáticos como prova de comportamento de modelos.

Preserve as decisões arquiteturais e os princípios existentes do CanonKit sempre que forem compatíveis com os objetivos desta proposta.

---

# PARTE II — INVESTIGAÇÃO E BASELINE

## 6. Auditoria obrigatória do repositório atual

Antes de implementar, determine o estado real do CanonKit.

Registre:

- Branch atual.
- HEAD SHA.
- Versão do package.json.
- Estado do working tree.
- Alterações locais.
- Changes ativos do OpenSpec.
- Última release.
- Estado do roadmap.
- Falhas preexistentes.
- Dependências e ferramentas disponíveis.

Respeite as instruções do AGENTS.md.

Utilize Graphify conforme as regras de freshness existentes. Se o grafo estiver desatualizado ou indisponível, declare a limitação e confirme as conclusões diretamente nos arquivos.

Investigue especialmente:

```text
AGENTS.md
README.md
CANONKIT_ROADMAP.md
package.json
agents/
reference/
skills/
stack-packs/
bin/
hooks/
dashboard/
docs/
scripts/
evals/
test/
openspec/
tools/
```

Arquivos de atenção especial, caso continuem presentes:

```text
reference/agents-block.md
reference/routing-block.md
reference/codex-block.md
reference/opencode-block.md
reference/canonkit.schema.json
skills/orchestrate/SKILL.md
skills/context-tune/SKILL.md
skills/learning-loop/SKILL.md
skills/backlog-cycle/SKILL.md
agents/software-engineer.md
agents/security-reviewer.md
agents/qa-reviewer.md
agents/architect.md
agents/harness-maintainer.md
bin/agent-access.js
bin/stack-packs.js
bin/cli.js
bin/install-manifest.js
docs/team.md
docs/install.md
docs/hooks.md
docs/evals.md
docs/telemetry.md
docs/learning-loop.md
evals/routing-cases.json
evals/quality-cases.json
```

Identifique mecanismos existentes que possam ser reaproveitados.

Não crie novos diretórios de arquitetura apenas para reproduzir essa divisão conceitual.

## 7. Respeitar o roadmap

O roadmap possui princípios explícitos:

- Implementar direto a melhoria tecnicamente clara, sem eval, A/B ou coleta de dados como condição.
- Evitar camadas desnecessárias.
- Evitar duplicação de artefatos.
- Considerar o instruction tax de cada regra permanente.
- Realizar mudanças pequenas, testáveis e reversíveis.

Não há período de freeze (removido em 2026-12-06).

Esta solicitação autoriza investigar e preparar protótipos relacionados à arquitetura Skill-First e à integração com OpenBot. Não interprete isso como autorização genérica para modificar políticas obrigatórias ou adicionar dezenas de componentes permanentes.

Nos protótipos:

- Execute testes em ambientes isolados.
- Utilize protótipos não instalados por padrão.
- Preserve a configuração canônica de produção.

Use o lifecycle existente do OpenSpec para mudanças qualificadas.

Solicite autorização quando o próprio CanonKit exigir a abertura, aprovação ou promoção de uma mudança.

Não crie PRDs, planos paralelos, documentos de status duplicados ou outro sistema de especificação.

## 8. Executar baseline técnica

Determine os comandos atuais pelo package.json.

Quando presentes, execute:

```bash
npm run validate:portable
npm run dashboard:typecheck
npm run test:fast
npm test
npm run pack:dry
npm run eval -- --dry-run
npm run eval:quality -- --dry-run
```

Execute a validação completa quando o ambiente suportar:

```bash
npm run validate:full
```

Os comandos de eval acima são apenas dry run, sem chamar modelos. Eval com modelo real só a pedido da usuária: 1 rodada, só nos casos afetados.

Não instale o CanonKit globalmente apenas para executar os testes.

Use fixtures, diretórios temporários e configurações isoladas sempre que possível.

Registre:

- Comando executado.
- Resultado.
- Quantidade de testes.
- Falhas.
- Ambiente.
- Estado do código testado.
- Limitações.

Diferencie:

- Teste executado.
- Teste não executado.
- Falha preexistente.
- Regressão introduzida.
- Comportamento de modelo não medido.

---

# PARTE III — INVESTIGAÇÃO DO OPENBOT

## 9. Investigar o OpenBot atual

Analise a versão atual do OpenBot, utilizando documentação e código-fonte oficiais.

Referências iniciais:

- https://github.com/nightly-labs/openbot
- https://github.com/nightly-labs/openbot/blob/main/README.md
- https://github.com/nightly-labs/openbot/blob/main/docs/architecture/providers.md
- https://github.com/nightly-labs/openbot/blob/main/docs/architecture/agents.md
- https://github.com/nightly-labs/openbot/blob/main/docs/architecture/skills-and-plugins.md
- https://github.com/nightly-labs/openbot/blob/main/docs/architecture/integrations.md
- https://github.com/nightly-labs/openbot/blob/main/docs/architecture/team-api.md
- https://github.com/nightly-labs/openbot/blob/main/docs/architecture/servers.md

Verifique a versão instalada localmente, se estiver disponível.

Não assuma que a versão publicada, a branch main e a versão instalada possuem as mesmas capacidades.

Registre a versão e o commit das fontes consultadas.

Investigue também a licença, as condições de integração, a estabilidade das interfaces públicas e a possibilidade de utilizar o projeto sem depender de código interno ou APIs privadas.

## 10. Matriz de capacidades do OpenBot

Investigue e documente:

### Provedores

- Codex App Server.
- Claude Code.
- Autenticação por assinatura.
- Configurações de modelo e reasoning effort.
- Disponibilidade de outros runtimes relevantes.
- Seleção e alternância de provedores.
- Rate limits e cotas observáveis.
- Comportamento quando a cota termina.
- Sessões persistentes.
- Sessões temporárias.
- Retomada após interrupção.
- Cancelamento de tarefas.

### Agentes

- Criação manual.
- Criação programática, se oficialmente suportada.
- Perfis.
- Instruções persistentes.
- Workspaces.
- Diretório de trabalho.
- Acesso a múltiplos repositórios.
- Comunicação entre agentes.
- Identidades de sessão.
- Isolamento de contexto.
- Configurações específicas por agente.
- Ciclo de vida dos processos.

### Skills

- Biblioteca local.
- Biblioteca compartilhada.
- Skills habilitadas por agente.
- Compatibilidade com Agent Skills.
- Descoberta de skills nativas do runtime.
- Skills de usuário.
- Skills de projeto.
- Skills carregadas pelo OpenBot.
- Progressive disclosure real.
- Sincronização de skills.
- Referências, scripts e assets.
- Precedência quando existem skills com nomes iguais.
- Possibilidade de duplicação de instruções.
- Atualização de skills em sessões persistentes.

### Governança e segurança

- Modo de acesso ao workspace.
- Sandbox efetivo.
- Modos de aprovação.
- Permissões de ferramentas.
- Permissões de MCP.
- Acesso ao filesystem.
- Acesso à rede.
- Configurações globais dos provedores.
- Configurações locais dos projetos.
- Carregamento de hooks.
- Comportamento de aprovações em tarefas autônomas.
- Isolamento entre agentes.
- Isolamento entre projetos.
- Exposição de segredos e credenciais.
- Possibilidade de scripts ou MCP executarem fora dos limites do runtime.

### Orquestração

- Filas.
- Workflows.
- Rotinas.
- Agendamentos.
- Aprovações humanas.
- Tarefas dependentes.
- Eventos.
- Retry.
- Cancelamento.
- Handoff.
- Comunicação entre sessões.
- Execução paralela.
- Integrações oficiais.

### Observabilidade

- Identificadores de agente.
- Identificadores de sessão.
- Identificadores de tarefa.
- Identificadores de workflow.
- Uso de tokens.
- Cache.
- Duração.
- Rate limits.
- Eventos de execução.
- Eventos de revisão.
- Aprovações.
- Logs disponíveis.
- Interfaces estáveis de integração.

Classifique cada capacidade como:

- Native.
- Partial.
- Advisory.
- Enforced.
- Unsupported.
- Unknown.
- Verified locally.
- Documented only.

Use dimensões distintas para disponibilidade e nível de verificação.

Não declare uma capacidade operacionalmente comprovada apenas porque aparece na documentação.

## 11. Investigar a configuração dos runtimes

Preste atenção especial às diferenças entre executar:

1. Claude Code diretamente no terminal ou VS Code.
2. Claude Code dentro do OpenBot.
3. Codex diretamente no terminal ou VS Code.
4. Codex dentro do OpenBot.

Investigue a configuração documentada como Use my Claude Code setup, quando disponível, incluindo:

- Se está habilitada.
- Escopo.
- Quais diretórios de configuração são carregados.
- Quais skills são descobertas.
- Se agentes personalizados são reconhecidos.
- Se hooks são executados.
- Se configurações são substituídas pelo OpenBot.
- Quando uma sessão precisa ser reiniciada.
- Se há diferença entre instalações locais e servidores.

Para Codex, investigue a configuração efetiva do App Server utilizado pelo OpenBot:

- CODEX_HOME.
- Diretórios de configuração.
- AGENTS.md.
- Perfis de agentes.
- Skills.
- Hooks.
- Overrides.
- Permissões.
- Sandbox.
- Modelo.
- Reasoning effort.
- CWD.
- Resume de sessões.

Não presuma que o App Server reproduz exatamente o comportamento do Codex CLI.

## 12. Matriz de compatibilidade CanonKit × OpenBot

Produza uma matriz como:

| Capacidade      | Claude nativo | Claude via OpenBot | Codex nativo | Codex via OpenBot |
| --------------- | ------------- | ------------------ | ------------ | ----------------- |
| AGENTS.md       | Verificar     | Verificar          | Verificar    | Verificar         |
| Skills core     | Verificar     | Verificar          | Verificar    | Verificar         |
| Stack packs     | Verificar     | Verificar          | Verificar    | Verificar         |
| Agentes core    | Verificar     | Verificar          | Verificar    | Verificar         |
| Especialistas   | Verificar     | Verificar          | Verificar    | Verificar         |
| Modelo e effort | Verificar     | Verificar          | Verificar    | Verificar         |
| Permissões      | Verificar     | Verificar          | Verificar    | Verificar         |
| Sandbox         | Verificar     | Verificar          | Verificar    | Verificar         |
| Hooks           | Verificar     | Verificar          | Verificar    | Verificar         |
| Review gates    | Verificar     | Verificar          | Verificar    | Verificar         |
| Learning Loop   | Verificar     | Verificar          | Verificar    | Verificar         |
| OpenSpec        | Verificar     | Verificar          | Verificar    | Verificar         |
| Graphify        | Verificar     | Verificar          | Verificar    | Verificar         |
| Telemetria      | Verificar     | Verificar          | Verificar    | Verificar         |

Adicione evidência, versão, limitações e método de verificação para cada conclusão.

Sempre que possível, reaproveite a iniciativa existente do roadmap de cobertura técnica por harness, evitando criar outra matriz concorrente.

## 13. Gate de segurança da integração

Antes de permitir trabalho autônomo em projetos reais, valide a integração em um repositório descartável.

Use apenas:

- Arquivos sintéticos.
- Credenciais falsas.
- Dados fictícios.
- Projetos descartáveis.
- Configurações isoladas.
- Testes reversíveis.

Verifique:

1. Se o runtime recebe as instruções esperadas.
2. Se o workspace corresponde ao projeto correto.
3. Se arquivos externos permanecem protegidos conforme o modo configurado.
4. Se o OpenBot altera permissões nativas.
5. Se hooks esperados efetivamente executam.
6. Se uma aprovação chega ao usuário quando deveria.
7. Se uma ação negada permanece negada.
8. Se uma tarefa não consegue contornar restrições por outro agente.
9. Se skills não são carregadas em duplicidade.
10. Se subagentes nativos continuam disponíveis.
11. Se revisões independentes continuam possíveis.
12. Se configurações de segurança não são sobrescritas.
13. Se um MCP ou script possui acesso mais amplo que o workspace.
14. Se mensagens de agentes são tratadas como contexto não confiável, e não como autorização.
15. Se retomadas e retries podem duplicar ações externas.

Não utilize testes destrutivos em arquivos reais.

Se uma garantia relevante não puder ser preservada:

- Classifique a integração como parcial ou incompatível para aquela operação.
- Bloqueie a promoção para tarefas autônomas de risco correspondente.
- Documente o motivo.
- Considere alternativas suportadas.
- Não desabilite controles para fazer o teste passar.

---

# PARTE IV — MVP DA FÁBRICA DE SOFTWARE

## 14. Modelo operacional inicial

O MVP deve utilizar poucos agentes persistentes e aproveitar os runtimes e subagentes existentes.

Considere três perfis iniciais:

### Factory Lead

Responsável por:

- Organizar demandas.
- Identificar o projeto correto.
- Priorizar backlog.
- Identificar dependências.
- Coordenar tarefas.
- Acompanhar entregas.
- Solicitar decisões humanas.
- Consolidar resultados.
- Identificar bloqueios.

Não deve implementar código indiscriminadamente.

Não pode autorizar operações em nome do usuário.

Não substitui os owners do CanonKit.

Pode começar com operações de coordenação e leitura, utilizando o menor acesso necessário.

### Engineer A — Codex

Responsável por:

- Implementação.
- Debugging.
- Testes.
- Refatoração.
- Investigação técnica.
- Revisões de mudanças produzidas por outro agente.

Utiliza as configurações e skills do CanonKit aplicáveis ao projeto.

### Engineer B — Claude Code

Responsável pelas mesmas capacidades generalistas:

- Implementação.
- Debugging.
- Testes.
- Refatoração.
- Investigação.
- Revisão independente.

Os dois engenheiros podem alternar funções.

Não fixe que Codex sempre implementa ou que Claude sempre revisa; escolha conforme a tarefa e a disponibilidade.

O terceiro perfil persistente deve existir somente se a coordenação justificar seu custo. Considere um piloto inicial de apenas dois agentes, com coordenação humana, antes de promover o Factory Lead.

## 15. Preservar os agentes atuais do CanonKit

Não cadastre automaticamente product-owner, architect, software-engineer, qa-reviewer, security-reviewer, ux-reviewer, performance-reviewer, devops, tech-writer, harness-maintainer e todos os especialistas como agentes persistentes do OpenBot.

Os agentes existentes continuam disponíveis nos runtimes conforme as políticas atuais.

Diferencie:

| Tipo                        | Finalidade                                                     |
| --------------------------- | -------------------------------------------------------------- |
| Agente persistente OpenBot  | Continuidade, fila, coordenação e sessão                       |
| Agente principal do runtime | Execução geral da tarefa                                       |
| Subagente CanonKit          | Responsabilidade especializada, revisão ou execução delimitada |
| Skill                       | Conhecimento reutilizável                                      |
| Policy                      | Regras de comportamento e autoridade                           |
| Hook / controle nativo      | Enforcement conforme cobertura real                            |

Evite delegação em cascata.

Exemplo indesejável:

Factory Lead → Engineer A → software-engineer → especialista → Engineer B → outro especialista.

Cada delegação deve possuir finalidade clara, contexto mínimo e condição de conclusão.

Não execute revisões repetidas que não acrescentem uma dimensão independente de qualidade.

## 16. Workflow de desenvolvimento

Implemente ou documente um workflow inicial compatível com as capacidades verificadas:

```mermaid
flowchart TD
    A[Demanda do usuario] --> B[Identificar projeto e objetivo]
    B --> C[CanonKit classifica risco e escala]
    C --> D{Decisao humana necessaria?}
    D -->|Sim| E[Aguardar autorizacao]
    E --> F[Planejamento proporcional]
    D -->|Nao| F
    F --> G[Selecionar executor]
    G --> H[Carregar contexto e capacidades]
    H --> I[Implementar]
    I --> J[Validacao]
    J --> K{Revisao independente exigida?}
    K -->|Sim| L[Revisor independente]
    K -->|Nao| M[Consolidar evidencias]
    L --> M
    M --> N{Criterios atendidos?}
    N -->|Nao| O[Corrigir]
    O --> I
    N -->|Sim| P[Pronto para decisao humana]
    P --> Q[Entrega autorizada]
```

Preserve o lifecycle do OpenSpec.

O OpenBot não deve criar um sistema paralelo de especificação.

Quando uma mudança possuir artefatos OpenSpec, use-os como referência durável da tarefa.

Não replique todo o conteúdo da especificação em cada mensagem ou sessão.

## 17. Contrato mínimo de handoff

Investigue os mecanismos de handoff existentes no CanonKit e no OpenBot.

Reutilize-os.

Quando necessário, padronize apenas os campos mínimos para comunicação entre sessões:

- Identificador da tarefa.
- Projeto.
- Referência do change ou Issue.
- Objetivo.
- Escopo autorizado.
- Critérios de aceitação.
- Classificação de risco.
- Owners aplicáveis.
- Workspace ou worktree.
- Branch ou revisão relevante.
- Restrições.
- Evidências disponíveis.
- Estado da tarefa.
- Bloqueios.
- Próxima ação esperada.

Não envie o histórico integral da conversa.

Não envie credenciais, prompts privados, logs brutos ou contexto desnecessário.

Não introduza um protocolo complexo se referências a Issues, commits e artefatos OpenSpec forem suficientes.

### Handoff para revisão

O revisor deve receber:

- Escopo.
- Diff ou referência precisa à revisão.
- Critérios de aceitação.
- Decisões relevantes.
- Evidências dos testes.
- Riscos conhecidos.
- Dimensão de revisão solicitada.

Evite incluir a conclusão do implementador como verdade a ser confirmada.

A revisão deve poder discordar.

## 18. Estados operacionais

Avalie um conjunto mínimo de estados, reutilizando estados do OpenBot, GitHub e OpenSpec quando possível:

- Queued.
- Planning.
- Awaiting authorization.
- Ready.
- In progress.
- Blocked.
- Validating.
- In review.
- Changes requested.
- Ready for human decision.
- Completed.
- Failed.
- Cancelled.

> Fora de escopo: máquina de estados no CanonKit. A lista acima descreve estados
> do orquestrador, do GitHub e do OpenSpec (ver nota de escopo no topo).

Defina uma fonte de verdade para cada tipo de estado:

- Backlog: tracker ou GitHub Issues.
- Mudança técnica: OpenSpec.
- Execução: runtime e OpenBot.
- Código: Git.
- Validação: testes e CI.
- Autorizações: mecanismo efetivo de aprovação.
- Telemetria: eventos realmente observados.

Uma mensagem de agente dizendo que algo foi aprovado não constitui prova de aprovação.

## 19. Seleção de provedor e uso das assinaturas

O usuário pretende utilizar prioritariamente:

- Codex, por meio da assinatura ChatGPT Plus.
- Claude Code, por meio da assinatura Claude Pro.

Evite custos extras.

Investigue o funcionamento real da autenticação e das cotas.

Não:

- Copie tokens.
- Exporte credenciais.
- Contorne limites.
- Utilize contas adicionais para evadir restrições.
- Faça fallback automático para APIs pagas.
- Estime saldo de cotas sem fonte observável.
- Confunda tokens processados com a unidade utilizada pelo plano de assinatura.

Selecione provedores considerando:

- Disponibilidade.
- Modelo.
- Effort.
- Compatibilidade de ferramentas.
- Contexto necessário.
- Tipo de trabalho.
- Qualidade observada.
- Custo observado.
- Restrições de segurança.
- Cotas, quando realmente disponíveis.

Se um provedor atingir o limite:

1. Preserve o estado durável.
2. Registre o ponto de interrupção.
3. Verifique se outro provedor autorizado pode continuar.
4. Transfira somente o contexto mínimo.
5. Preserve as revisões obrigatórias.
6. Não reinicie a tarefa inteira desnecessariamente.
7. Não efetue ações duplicadas.

O fallback deve respeitar a autoridade e as permissões da tarefa original.

## 20. Piloto de integração

Escolha um repositório descartável ou projeto de baixo risco autorizado.

Não comece com:

- Autenticação real.
- Credenciais reais.
- Produção.
- Migrações irreversíveis.
- Publicações automáticas.
- Deploys.

Execute cenários progressivos:

1. Leitura e entendimento do projeto.
2. Correção de typo.
3. Correção de bug simples.
4. Implementação com testes.
5. Handoff entre Codex e Claude.
6. Revisão independente.
7. Correção solicitada pelo revisor.
8. Interrupção e retomada.
9. Cancelamento.
10. Aprovação humana.
11. Isolamento entre dois projetos descartáveis.
12. Execução paralela em worktrees separadas.

Não avance para tarefas mais arriscadas se os cenários básicos falharem.

O MVP não exige integração programática entre CanonKit e OpenBot.

Um guia reproduzível, configurações manuais e templates mínimos podem ser suficientes para validar o valor da integração.

---

# PARTE V — EVOLUÇÃO SKILL-FIRST DO CANONKIT

## 21. Auditoria dos agentes atuais

Classifique o conteúdo dos agentes existentes:

| Categoria         | Destino conceitual              |
| ----------------- | ------------------------------- |
| Mission           | Perfil                          |
| Domain knowledge  | Skill ou referência             |
| Procedure         | Skill ou procedimento existente |
| Review heuristics | Skill ou referência             |
| Authority         | Governança e perfil             |
| Boundaries        | Governança e perfil             |
| Access            | Configuração de execução        |
| Need              | Seleção de modelo               |
| Routing           | Regras existentes               |
| Validation        | Procedimentos e testes          |
| Identity          | Apresentação e telemetria       |

Investigue todos os agentes, mas não os modifique em massa.

Para cada candidato, determine:

- Conhecimento realmente útil.
- Sobreposição com outros agentes.
- Sobreposição com stack packs.
- Instruções repetidas.
- Conteúdo genérico.
- Autoridades que precisam permanecer.
- Restrições de execução.
- Possibilidade de reutilização.
- Impacto no contexto.
- Risco de não carregar a skill.
- Necessidade de carregamento obrigatório para revisores.

## 22. Decisão: delegação seletiva para software-engineer

Na versão analisada, reference/agents-block.md possui uma regra equivalente a:

> At MEDIUM and HIGH, code and test changes are made by software-engineer.

Confirme se ela permanece vigente.

Delegar sempre custa cold start, contexto adicional, handoff, releitura de relatórios, latência e tokens.

Decisão (2026-12-06), sem experimento comparativo:

- Em MEDIUM, o agente principal implementa quando a execução direta é suficiente e delega ao software-engineer quando existe uma justificativa concreta da lista Agent-on-Demand (seção 3).
- Em HIGH, a regra atual permanece. Ampliar exige revisão arquitetural e de segurança e autorização da mudança correspondente.
- A separação entre implementador e revisor e a revisão independente de HIGH permanecem.

A regra atual continua valendo até que a mudança em reference/agents-block.md seja autorizada e aplicada.

## 23. Próxima mudança: conhecimento compartilhado do security-reviewer

O arquivo agents/security-reviewer.md já possui uma organização que distingue missão, responsabilidades, autoridade, limites, protocolo de análise e heurísticas.

Investigue uma extração pequena e de alto valor.

Por exemplo:

- Heurísticas sobre rotação de refresh tokens.
- Validação de autorização.
- Revisão de superfícies de ataque.
- Segurança de dependências.
- Segurança de skills, plugins, hooks e MCP.

Escolha apenas um grupo de conhecimento para a primeira extração.

Preserve:

- Autoridade do security-reviewer.
- Seu perfil de acesso.
- Restrições.
- Independência de revisão.
- Critérios de veto.
- Escala de risco.
- Procedimentos de aceitação de riscos.

O agente principal e security-reviewer devem poder consumir a mesma fonte de conhecimento.

Entretanto, não dependa da descoberta opcional de uma skill para garantir que security-reviewer receba uma instrução essencial durante uma revisão obrigatória.

Investigue mecanismos nativos ou geração a partir da fonte canônica para preservar o conhecimento crítico.

Se o carregamento não for garantido ou a revisão piorar no uso real, mantenha o conteúdo crítico no perfil ou utilize outro mecanismo compatível.

## 24. Candidatos posteriores

Depois da primeira extração, avalie:

| Agente  | Possível conhecimento reutilizável |
| ------- | ---------------------------------- |
| architect  | Arquitetura, contratos, boundaries |
| qa-reviewer   | Estratégia de testes e regressões  |
| ux-reviewer   | UX e acessibilidade                |
| performance-reviewer   | Performance e medição              |
| devops    | CI/CD, operação e rollback         |
| product-owner   | Produto e critérios de aceitação   |
| tech-writer | Documentação                       |
| harness-maintainer   | Manutenção do harness              |
| game-designer    | Game design                        |
| visual-designer | Direção visual              |
| audio-designer    | Áudio                              |
| data-analyst    | Analytics e experimentação         |
| ml-engineer    | ML e computer vision               |

Não assuma que cada domínio necessita de uma nova skill.

Algumas capacidades podem:

- Já existir nos stack packs.
- Ser pequenas demais para justificar uma skill.
- Ser suficientemente conhecidas pelo modelo.
- Depender de autoridade especializada.
- Ser melhor mantidas como referência.
- Precisar de carregamento explícito.

A granularidade deve ser orientada por uso real.

## 25. Progressive disclosure

Utilize o padrão Agent Skills quando aplicável.

O agente deve receber inicialmente apenas o necessário para identificar capacidades relevantes.

Estrutura conceitual:

```text
skill-name/
  SKILL.md
  references/
  scripts/
  assets/
```

Não crie todos os diretórios quando estiverem vazios ou desnecessários.

Cada skill deve possuir:

- Nome claro.
- Descrição precisa.
- Escopo.
- Critérios de uso.
- Procedimento acionável.
- Referências sob demanda.
- Evidências esperadas.
- Limitações relevantes.

Verifique o custo real:

- Metadados carregados.
- Instruções carregadas.
- Referências abertas.
- Duplicação com instruções do agente.
- Duplicação entre OpenBot e runtime.
- Contexto residual em sessões persistentes.
- Erros de seleção.

Não assuma que progressive disclosure funciona igualmente em todos os runtimes.

Não implemente um skill router customizado sem demonstrar insuficiência dos mecanismos existentes.

## 26. Fonte canônica de conhecimento

Evite manter cópias manuais equivalentes em:

- agents/.
- skills/.
- stack-packs/.
- Configurações dos runtimes.
- Perfis OpenBot.
- Instruções do Factory Lead.
- Templates.

Reutilize o mecanismo atual de geração de configurações do CanonKit.

Quando for necessário materializar conteúdo em formatos diferentes, mantenha uma fonte canônica identificável e gere os artefatos de forma reproduzível.

Diferencie duplicação gerada necessária de duplicação de manutenção.

As skills instaladas devem continuar funcionando sem o OpenBot.

Não mova a fonte de verdade para a biblioteca proprietária ou interna do OpenBot.

## 27. Separar seleção de conhecimento de delegação

O roteamento deve considerar duas decisões independentes:

1. Qual conhecimento é necessário?
2. Qual contexto ou agente deve executar o trabalho?

Uma skill de segurança não transforma automaticamente uma tarefa em HIGH.

Uma tarefa HIGH não pode evitar o owner ou a revisão exigida simplesmente porque uma skill de segurança foi carregada.

Utilize a classificação de risco já existente.

Evite adicionar classificadores redundantes.

## 28. Perfis genéricos de execução

Depois das mudanças das seções 22 e 23, investigue se alguns perfis especializados podem ser reduzidos a perfis reutilizáveis.

Possíveis categorias:

- Worker.
- Reviewer.
- Investigator.

Esses nomes são exemplos, não requisitos.

Preserve os agentes especializados que continuarem justificando:

- Autoridade própria.
- Restrições próprias.
- Independência.
- Configuração de modelo.
- Responsabilidade explícita.
- Verificação por hooks existentes.

Não remova agentes apenas para reduzir a quantidade de arquivos.

Antes de alterar nomes ou identificadores, investigue dependências em:

- Hooks.
- Stop gate.
- Routing evals.
- Quality evals.
- Dashboard.
- Telemetria.
- Configurações de modelos.
- Scripts de instalação.
- Personalizações de usuários.

A identidade de um personagem pode permanecer como representação visual ou domínio, sem exigir uma sessão persistente correspondente no OpenBot.

---

# PARTE VI — GOVERNANÇA E EXECUÇÃO MULTIAGENTE

## 29. Autoridade e independência

Preserve as regras atuais de ownership.

Em especial:

- security-reviewer não perde autoridade de segurança.
- architect não perde autoridade sobre arquitetura e contratos.
- qa-reviewer não perde responsabilidades de qualidade.
- performance-reviewer não perde a autoridade sobre relaxamento de budgets de performance.
- devops não perde responsabilidade operacional.
- product-owner não perde autoridade de escopo.
- Especialistas opcionais continuam respeitando instalação e responsabilidade.

Uma sessão diferente pode fornecer revisão independente, mas isso não significa automaticamente que ela satisfaz todos os requisitos de um owner.

Investigue se uma revisão cruzada entre Claude e Codex pode cumprir a definição de revisão independente do CanonKit.

Caso não cumpra as regras atuais, preserve a revisão nativa obrigatória.

Qualquer ampliação para reconhecer revisões externas deve:

- Possuir contrato explícito.
- Identificar autor e revisor.
- Identificar a revisão exata do código.
- Preservar o domínio de autoridade.
- Verificar o momento da revisão.
- Evitar autoaprovação.
- Possuir evidência verificável.
- Atualizar os mecanismos existentes quando tecnicamente justificável.

Não aceite uma string em um relatório como substituto automático de uma revisão efetivamente realizada.

## 30. Revisão após a última alteração

Uma revisão deve estar vinculada ao estado do código analisado.

Quando mudanças relevantes ocorrerem depois da revisão:

- Identifique a invalidação.
- Determine quais revisões precisam ser renovadas.
- Não reutilize evidência obsoleta.
- Não marque a mudança como pronta com base em revisão anterior.

Não confunda aprovação da especificação com aprovação da implementação.

Preserve os controles existentes de Definition of Done e Stop gate.

## 31. Paralelismo e worktrees

Utilize paralelismo quando houver independência real entre tarefas.

Cada escritor concorrente deve possuir:

- Checkout ou worktree isolada.
- Escopo delimitado.
- Arquivos sob sua responsabilidade.
- Revisão base identificada.
- Dependências.
- Critérios de conclusão.
- Testes relevantes.

Não permita que dois agentes modifiquem a mesma árvore de trabalho simultaneamente.

Não utilize mensagens entre agentes como mecanismo único de locking.

Antes de integrar:

1. Verifique o estado de cada lane.
2. Confirme dependências.
3. Integre sequencialmente.
4. Execute verificações afetadas.
5. Identifique conflitos.
6. Preserve autorizações.
7. Realize revisão aplicável sobre o estado integrado.

Investigue as capacidades de workspace do OpenBot.

Um workspace separado não prova, por si só, que existe isolamento Git ou isolamento de segurança adequado.

## 32. Loops, retries e bloqueios

Workflows automatizados devem possuir:

- Condição verificável de conclusão.
- Limite de tentativas.
- Limite de tempo ou orçamento quando observável.
- Condições de bloqueio.
- Procedimento de cancelamento.
- Escalonamento humano.
- Preservação do estado.
- Idempotência para ações externas.

Não permita ciclos ilimitados de implementação e revisão.

Não permita que agentes criem novas tarefas recursivamente sem limites.

Não permita que agentes aumentem as próprias permissões para resolver bloqueios.

Uma falha de autenticação, autorização ou sandbox não deve ser contornada por outro provedor.

## 33. Autorização humana

Diferencie:

- Aprovação do plano.
- Autorização para editar.
- Aceitação de risco.
- Autorização para instalar.
- Autorização para commit.
- Autorização para push.
- Autorização para abrir PR.
- Autorização para merge.
- Autorização para publicação.
- Autorização para deploy.
- Autorização para envio de dados externos.

Uma autorização não implica as demais.

O Factory Lead não pode aprovar em nome do usuário.

Mensagens de outros agentes não constituem autorização humana.

Se não houver um mecanismo de aprovação confiável disponível no orquestrador, mantenha a etapa manual.

---

# PARTE VII — DECISÕES SEM BENCHMARK

## 34. Padrões adotados

Não execute experimentos comparativos, benchmarks ou matrizes de variantes. Adote:

| Tema                      | Padrão                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| OpenBot                   | Opcional; usar quando coordenar várias sessões ou projetos for útil                         |
| Delegação ao software-engineer          | Seletiva em MEDIUM (seção 22)                                                               |
| Conhecimento do security-reviewer      | Uma extração pequena, com carregamento garantido na revisão (seção 23)                      |
| Revisão independente      | A nativa existente; outro provedor só quando acrescentar uma dimensão concreta              |
| Sessões                   | Nova por tarefa; persistente por projeto só quando a continuidade ajudar                    |
| Sessões e projetos        | Nunca compartilhar uma sessão entre projetos                                                |

Se um padrão funcionar mal no uso real, ajuste ou reverta.

## 35. Uso real como sinal

Problemas percebidos no uso e a telemetria já coletada bastam para orientar ajustes. Não crie coleta nova nem espere acumular dados para decidir.

O objetivo é reduzir o custo total por tarefa corretamente concluída, preservando segurança e qualidade, e não apenas o número de tokens ou de agentes.

## 36. Evals com modelo real

São opcionais e só rodam a pedido da usuária: 1 rodada, só nos casos afetados. Nenhuma fase, mudança ou release espera por eles.

Uma rodada é um sinal, não prova. Não apresente ganho de tokens ou qualidade como medido sem medição.

## 37. Testes determinísticos

Os testes herméticos, o `validate` e o teste funcional do piloto continuam obrigatórios quando aplicáveis. Eles verificam se a mudança funciona, sem comparar variantes.

## 38. Critérios para adotar uma mudança

- Justificativa técnica clara.
- Testes aplicáveis passando.
- Controles e revisões obrigatórias preservados.
- Compatibilidade preservada.
- Migração e rollback definidos quando afetar instalações existentes.
- Documentação coerente.
- Autorização quando necessária.

---

# PARTE VIII — OBSERVABILIDADE E LEARNING LOOP

## 39. Evolução da telemetria

Investigue os eventos existentes.

Preserve a filosofia de registrar metadados sem conteúdo sensível.

Avalie a possibilidade de correlacionar:

- Projeto.
- Worktree.
- Branch.
- Change.
- Issue.
- Sessão.
- Runtime.
- Agente.
- Perfil.
- Tarefa.
- Workflow.
- Skill.
- Revisão.
- Evidência.
- Duração.
- Tokens.
- Modelo.
- Effort.

Não presuma que todos esses campos estão disponíveis.

Utilize identificadores estáveis somente quando fornecidos ou derivados por mecanismo confiável e autorizado.

Não infira projeto, branch ou sessão a partir de nomes ambíguos.

Diferencie:

- Observed.
- Declared.
- Inferred.
- Unknown.

Uma skill descoberta não é necessariamente uma skill carregada.

Uma skill carregada não é necessariamente uma skill útil.

Uma confirmação solicitada não é uma autorização concedida.

Uma sessão com atividade recente não é necessariamente uma sessão executando trabalho agora.

Não leia bancos internos, logs privados ou estado de extensões como estratégia padrão de integração.

## 40. Dashboard existente

Não substitua o dashboard atual.

Investigue como suas estruturas existentes podem evoluir.

Possíveis melhorias futuras:

### Visão por projeto

- Tarefas.
- Changes.
- Sessões.
- Revisões.
- Bloqueios.

### Visão de execução

- Agente principal.
- Subagentes.
- Skills observadas.
- Handoffs.
- Worktrees.
- Gates.
- Evidências.

### Visão de eficiência

- Custo por tarefa.
- Custo por tipo de tarefa.
- Custo por modelo.
- Contexto.
- Retrabalho.
- Delegações.
- Cold starts.

### Visão multiprovedor

- Codex.
- Claude Code.
- Outros runtimes.
- Disponibilidade.
- Cotas observáveis.
- Execução direta versus delegada.

### Visão da fábrica

- Projetos ativos.
- Trabalho pendente.
- Trabalho bloqueado.
- Etapas de aprovação.
- Trabalho em revisão.
- Entregas.

Implemente cada visão somente após possuir eventos confiáveis que a sustentem.

Não transforme o dashboard em uma interface de aprovação ou execução sem uma mudança separada de segurança e arquitetura.

## 41. Learning Loop

Preserve a implementação atual.

Avalie melhorias a partir de problemas vistos no uso real:

- Skill incompleta.
- Skill desnecessária.
- Descrição ambígua.
- Skill não selecionada.
- Heurística incorreta.
- Delegação desnecessária.
- Handoff insuficiente.
- Revisão redundante.
- Falha de governança.
- Limitação de runtime.
- Incompatibilidade com OpenBot.

O Learning Loop pode propor:

- Melhorias em skills.
- Melhorias em referências.
- Ajustes de roteamento.
- Correções de documentação.
- Correções de compatibilidade.

Não implemente aprendizado automático que altere políticas ou instruções instaladas sem revisão.

Não permita autopublicação.

Preserve:

- Sanitização.
- Consentimento.
- Revisão do usuário.
- Aprovação do mantenedor.
- Evidência.
- Fluxo existente de Issues.
- Possibilidade de recusa sem bloquear o trabalho principal.

A biblioteca de skills do OpenBot não deve se transformar em uma fonte canônica concorrente de conhecimento do CanonKit.

---

# PARTE IX — ROADMAP INCREMENTAL

## 42. P0 — Diagnóstico e integração segura

Prioridade imediata.

Entregáveis:

- Baseline do CanonKit.
- Investigação do OpenBot.
- Versões e commits consultados.
- Matriz de compatibilidade.
- Matriz de segurança.
- Identificação de recursos reaproveitáveis.
- Identificação de blockers.
- Guia de configuração manual.
- Plano mínimo de piloto.

Critério de saída:

A integração possui comportamento suficientemente compreendido para executar tarefas descartáveis de baixo risco, ou suas incompatibilidades foram explicitamente identificadas.

## 43. P1 — MVP operacional

Entregáveis:

- Configuração inicial dos engenheiros Codex e Claude.
- Instruções mínimas para os perfis.
- Factory Lead somente se necessário.
- Workflow de baixo risco.
- Handoff.
- Aprovações humanas.
- Isolamento de projetos.
- Revisão independente.
- Cancelamento e retomada.
- Guia reproduzível de utilização.

Não implementar integração programática se a configuração manual for suficiente.

Critério de saída:

Uma tarefa pode ser concluída, verificada e transferida entre sessões sem perder governança ou duplicar trabalho.

## 44. P2 — Primeiras mudanças Skill-First

Não depende do OpenBot nem de P0 e P1.

Entregáveis:

- Auditoria do software-engineer e do security-reviewer.
- Delegação seletiva em MEDIUM (seção 22).
- Primeira extração de conhecimento do security-reviewer (seção 23).
- Análise de riscos.
- Rollback.

Critério de saída:

As duas mudanças estão aplicadas, testadas e revisadas, ou foram descartadas por um motivo técnico registrado.

## 45. P3 — Evolução incremental do CanonKit

Depois de P2.

Possíveis entregáveis:

- Extração seletiva de conhecimento.
- Ajustes de roteamento.
- Reutilização de skills pelos revisores.
- Redução de duplicações.
- Ajustes nos perfis.
- Atualização dos geradores existentes.
- Validação de instalação e atualização.
- Testes de regressão.
- Documentação.

Não converter todos os agentes simultaneamente.

Cada extração deve justificar a própria existência.

Critério de saída:

A arquitetura ficou mais simples ou mais útil, com os testes passando e sem perder as garantias anteriores.

## 46. P4 — Integração opcional automatizada

Investigue somente se o uso do MVP mostrar necessidade.

Possibilidades:

- Guia de instalação conjunta.
- Templates de perfis.
- Templates de workflows.
- Diagnóstico de compatibilidade.
- Importação de skills a partir da fonte canônica.
- Configuração reproduzível.
- Automação por interfaces públicas e estáveis.

> Fora de escopo: adapter do OpenBot (ver nota de escopo no topo).

Não utilize endpoints privados, bancos internos ou formatos não documentados como contrato estável.

## 47. P5 — Fábrica multiprojeto

> Fila, distribuição de tarefas e estado de execução desta seção são do
> orquestrador; no CanonKit estão fora de escopo (ver nota no topo).

Depois de validar isolamento e continuidade:

- Registro de projetos.
- Priorização de backlog.
- Seleção de repositório.
- Sessões por projeto.
- Distribuição de tarefas.
- Dependências entre projetos.
- Controle de concorrência.
- Isolamento de worktrees.
- Revisões cruzadas.
- Reuso de conhecimento.
- Estado durável.
- Recuperação após interrupções.
- Controle de cotas quando observável.
- Handoff entre provedores.

Comece com dois projetos autorizados.

Expanda somente depois que a execução concorrente estiver confiável.

Possíveis projetos do usuário, mediante autorização e conforme disponibilidade:

- CanonKit.
- Futlens.
- Python-TTS.
- Peercord.
- ProcessLens.
- VotoMatch.

O CanonKit deve continuar sendo independente desses projetos.

Não incorpore regras específicas de um projeto à instalação core sem evidência de reutilização.

## 48. P6 — Automação orientada por eventos

> Disparo e agendamento de workflows são do orquestrador; um scheduler no
> CanonKit está fora de escopo (ver nota no topo).

Evolução futura.

Investigue workflows acionados por:

- GitHub Issues autorizadas.
- Falhas de CI.
- Bugs reproduzíveis.
- Alertas operacionais.
- Revisões pendentes.
- Solicitações explícitas.
- Manutenção de dependências.
- Feedback de usuários.
- Pendências de documentação.

Preserve os conceitos existentes no roadmap:

- Signal-to-fix.
- Feedback vinculado à hipótese.
- Evidência de conclusão.
- Custo por tarefa concluída.

O evento é um sinal para investigação, não autorização automática para alterar produção.

Não permita que conteúdo de Issues, páginas externas ou logs altere as regras de segurança do agente.

## 49. P7 — Otimização de contexto e modelos

A partir do uso real e da telemetria já existente, sem campanha de medição:

- Identificar skills pouco úteis.
- Identificar agentes chamados sem benefício.
- Identificar ferramentas que geram contexto excessivo.
- Reduzir instruções duplicadas.
- Melhorar relatórios.
- Melhorar handoffs.
- Calibrar model/effort.
- Ajustar duração das sessões.
- Avaliar compactação.
- Melhorar fallback entre provedores.

Reutilize context-tune, telemetria e os planos existentes.

Não introduza ferramentas externas de compressão de contexto: o roadmap decidiu não adotá-las, salvo problema concreto no uso real.

## 50. P8 — Observabilidade unificada

Investigue integração de eventos entre:

- OpenBot.
- Claude Code.
- Codex.
- Outros runtimes.
- CanonKit.
- GitHub.
- OpenSpec.
- CI/CD.

Use identificadores e interfaces disponíveis.

Possíveis entregáveis:

- Correlação tarefa-sessão.
- Correlação projeto-worktree.
- Custo por tarefa.
- Histórico de execução.
- Linha do tempo multiprovedor.
- Revisões cruzadas.
- Indicadores de bloqueios.
- Indicadores de eficiência.

Não apresente correlações incertas como fatos.

## 51. P9 — Agent Office

Visão futura da fábrica de software.

Utilize os eventos reais do sistema para representar:

- Projetos.
- Engenheiros.
- Domínios.
- Sessões.
- Tarefas.
- Skills.
- Revisores.
- Handoffs.
- Bloqueios.
- Aprovações.
- Trabalho paralelo.

Os personagens product-owner, architect, software-engineer, qa-reviewer, security-reviewer e demais podem representar identidades visuais ou responsabilidades.

Não crie agentes adicionais apenas para preencher o escritório virtual.

O Agent Office deve ser uma visualização da execução real, não uma simulação que inventa atividades.

Avalie inicialmente a evolução da interface React Flow existente.

Uma representação 3D deve ser uma mudança separada, condicionada à estabilidade dos eventos e ao valor da visualização.

## 52. P10 — Integrações com outros orquestradores

> Adapters no CanonKit estão fora de escopo (ver nota no topo); outro
> orquestrador entra como guia e linhas na matriz de cobertura.

Somente após a integração inicial amadurecer.

Avalie:

- Outras ferramentas de orquestração.
- Interfaces ACP ou equivalentes.
- CLIs.
- Sistemas de automação.
- Runtimes adicionais.
- Execução remota.
- Infraestrutura local ou self-hosted.

Não crie uma abstração universal prematuramente.

Generalize somente após observar necessidades compartilhadas entre integrações reais.

O OpenBot deve continuar sendo opcional.

---

# PARTE X — IMPLEMENTAÇÃO, TESTES E ENTREGA

## 53. Escopo a executar agora

Execute agora, dentro das permissões disponíveis:

1. Auditoria do HEAD real do CanonKit.
2. Baseline técnica.
3. Investigação documentada do OpenBot.
4. Matriz de compatibilidade.
5. Matriz de segurança.
6. Identificação de recursos reaproveitáveis.
7. Guia mínimo de integração.
8. Templates de configuração inicial, se necessários.
9. Preparação de fixtures ou procedimentos seguros de teste.
10. Auditoria do software-engineer e do security-reviewer como candidatos iniciais.
11. Implementação incremental das mudanças tecnicamente claras, quando autorizada.
12. Execução dos testes determinísticos aplicáveis.
13. Atualização do roadmap existente com fases condicionais.
14. Validação e documentação.

Não encerre apenas com uma recomendação genérica.

Produza resultados concretos de investigação, testes, configuração ou implementação, conforme o ambiente e as autorizações permitirem.

Não implemente automaticamente P0 até P10.

As fases futuras são direções condicionais, não autorização para construir todo o roadmap de uma vez.

## 54. Testes obrigatórios quando aplicáveis

Preserve e amplie a suíte existente.

Investigue cobertura para:

- Validação de skills.
- Metadados.
- Referências.
- Colisão de identificadores.
- Geração de perfis.
- Instalação.
- Atualização.
- Remoção.
- Idempotência.
- Dry run.
- Preservação de customizações.
- Routing.
- Autoridades.
- Revisão independente.
- Hooks.
- Permissões.
- Telemetria.
- Learning Loop.
- Compatibilidade de runtime.
- Compatibilidade entre versões.
- Worktrees.
- Handoff.
- Retry.
- Cancelamento.
- Isolamento.
- Recuperação após falhas.

Utilize fixtures reproduzíveis.

Considere a matriz de CI atual, incluindo Windows, macOS, Linux e versões Node oficialmente suportadas.

Não declare portabilidade comprovada apenas porque os testes passaram em um sistema operacional.

## 55. Migração e rollback

Qualquer mudança promovida deve possuir:

- Compatibilidade com instalações existentes.
- Identificação de arquivos gerenciados.
- Preservação de customizações.
- Estratégia de atualização.
- Estratégia de remoção.
- Tratamento de versões anteriores.
- Migração de configurações.
- Rollback.
- Diagnóstico.

Não remova agentes instalados silenciosamente.

Não sobrescreva skills customizadas.

Não altere permissões globais.

Não substitua perfis do OpenBot existentes.

Não duplique skills durante instalação conjunta.

Use os mecanismos atuais de instalação, manifestos e receipts.

Evite feature flags permanentes quando bastar um protótipo isolado.

## 56. Definition of Done do MVP

O MVP estará concluído quando:

- O estado atual do CanonKit estiver documentado com SHA e versão.
- O OpenBot tiver sido investigado com fontes identificáveis.
- A compatibilidade estiver classificada.
- As limitações de segurança estiverem documentadas.
- Existir um procedimento reproduzível de configuração.
- O CanonKit continuar funcionando sem OpenBot.
- Não houver duplicação arquitetural desnecessária.
- O piloto estiver implementado ou preparado conforme ambiente disponível.
- As decisões Skill-First estiverem registradas.
- Os testes disponíveis tiverem sido executados.
- O roadmap estiver atualizado sem duplicar artefatos.
- Nenhuma garantia existente tiver sido enfraquecida.

Diferencie MVP preparado de MVP validado em execução real.

## 57. Definition of Done da evolução arquitetural

A evolução Skill-First estará concluída quando:

- O conhecimento especializado for reutilizável onde houver benefício.
- Skills e agentes não possuírem duplicação de manutenção desnecessária.
- O roteamento distinguir conhecimento de delegação.
- As revisões continuarem independentes.
- Os owners preservarem autoridade.
- Os controles de segurança permanecerem.
- A instalação continuar confiável.
- Os runtimes continuarem suportados.
- A integração com OpenBot continuar opcional.
- A suíte de testes passar.
- A documentação refletir o comportamento real.

Não declare toda a evolução concluída somente porque os arquivos foram reorganizados.

## 58. Relatório final

Entregue um relatório consolidado contendo:

### A. Estado encontrado

- Versão.
- Commit.
- Branch.
- Arquitetura.
- Recursos existentes.
- Falhas preexistentes.
- Limitações.

### B. Compatibilidade com OpenBot

- Capacidades verificadas.
- Capacidades documentadas.
- Capacidades não verificadas.
- Incompatibilidades.
- Riscos.
- Configuração recomendada.

### C. Arquitetura

- Estado anterior.
- Estado proposto.
- Estado efetivamente implementado.
- Responsabilidades.
- Diagrama.
- Decisões.
- Alternativas rejeitadas.

### D. Decisões

- Mudanças adotadas e motivo técnico.
- Mudanças descartadas e motivo.
- Limitações conhecidas.

### E. Efeito esperado

Resuma em poucas linhas o que melhora e o que pode piorar. Não atribua notas nem apresente estimativas como medições.

### F. Mudanças realizadas

- Arquivos criados.
- Arquivos modificados.
- Arquivos removidos.
- Comportamentos alterados.
- Configurações afetadas.
- Breaking changes.
- Estratégia de rollback.

### G. Validação

- Testes executados.
- Resultados reais.
- Falhas.
- Regressões.
- Verificações indisponíveis.
- Revisões realizadas.
- Estado das autorizações.

### H. Roadmap

Para cada fase futura:

- Objetivo.
- Pré-requisitos.
- Benefício esperado.
- Risco.
- Prioridade.
- Dependências.
- Critério de aceite.
- Condição para não implementar.

### I. Guia prático

Explique como o usuário pode utilizar:

- CanonKit sem OpenBot.
- CanonKit dentro do Codex.
- CanonKit dentro do Claude Code.
- OpenBot com Codex.
- OpenBot com Claude Code.
- Handoff entre os dois.
- Revisões independentes.
- Projetos múltiplos.
- Aprovações.
- Diagnósticos.
- Rollback.

Inclua prompts mínimos para configuração dos agentes persistentes, caso sejam úteis no piloto.

Não documente comandos inexistentes como funcionalidades implementadas.

## 59. Ordem de execução

Utilize o próprio CanonKit para realizar esta evolução.

Respeite OpenSpec, Graphify, owners, autorizações, revisão independente e demais regras presentes no HEAD atual.

A ordem preferencial é:

1. Investigar.
2. Identificar riscos e compatibilidade.
3. Decidir.
4. Implementar a menor mudança justificada.
5. Validar com os testes aplicáveis e, na integração com OpenBot, com o piloto.
6. Documentar.
7. Atualizar roadmap.

Não solicite decisões humanas desnecessárias para escolhas locais, reversíveis e fundamentadas.

Solicite autorização para mudanças quando as regras existentes ou o impacto exigirem.

Se houver um blocker que impeça a integração real, prossiga nas frentes independentes que possam ser concluídas com segurança.

Não simule resultados indisponíveis.

Não realize commit, push, merge, publicação npm, criação de release ou deploy sem autorização explícita.

## 60. Resultado desejado

O resultado final deve permitir que:

- Um agente generalista utilize conhecimento especializado sem delegação desnecessária.
- Revisores e owners mantenham suas responsabilidades.
- O CanonKit funcione independentemente do orquestrador.
- O OpenBot possa coordenar múltiplas sessões quando útil.
- Codex e Claude Code possam colaborar usando as assinaturas existentes.
- Projetos permaneçam isolados.
- Contexto seja transferido de forma mínima e suficiente.
- Governança acompanhe a tarefa independentemente do runtime.
- O uso real oriente melhorias.
- A fábrica de software possa evoluir gradualmente para maior automação.

O objetivo não é construir o sistema com mais agentes, skills, frameworks ou funcionalidades.

O objetivo é construir o sistema mais simples que consiga entregar software de alta qualidade, com segurança, continuidade, automação e eficiência.

Aplique ao próprio CanonKit a filosofia de evitar overengineering que o projeto defende.
