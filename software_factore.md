# CanonKit — Skill-First Architecture & Software Factory Integration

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

Adote os seguintes princípios como hipóteses de evolução, sujeitos à validação:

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
- Benefício comprovado de custo ou qualidade.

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

### Evidence-Driven

Nenhuma hipótese arquitetural deve ser considerada superior sem evidências.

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
agents/bob.md
agents/gard.md
agents/quinn.md
agents/archie.md
agents/virgo.md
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

## 7. Respeitar o roadmap e o freeze

O roadmap analisado possui princípios explícitos:

- Medir antes de otimizar.
- Evitar novas camadas sem evidência.
- Evitar duplicação de artefatos.
- Considerar o instruction tax de cada regra permanente.
- Introduzir regras quando houver falha relevante demonstrada.
- Realizar mudanças pequenas, testáveis e reversíveis.

Também prevê um período de freeze para adição de agentes, skills e plugins.

Verifique se o freeze continua vigente.

Esta solicitação autoriza investigar e preparar experimentos relacionados à arquitetura Skill-First e à integração com OpenBot. Não interprete isso como autorização genérica para ignorar o freeze, modificar políticas obrigatórias ou adicionar dezenas de componentes permanentes.

Se o freeze estiver ativo:

- Priorize investigação.
- Execute testes em ambientes isolados.
- Utilize protótipos não instalados por padrão.
- Preserve a configuração canônica de produção.
- Registre evidências.
- Proponha a promoção das mudanças somente quando houver justificativa.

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

Não utilize os comandos de eval com modelos reais sem verificar se haverá consumo de créditos ou cotas e obter a autorização necessária.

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

Não determine permanentemente que Codex implementa melhor ou Claude revisa melhor sem medir.

O terceiro perfil persistente deve existir somente se a coordenação justificar seu custo. Considere um piloto inicial de apenas dois agentes, com coordenação humana, antes de promover o Factory Lead.

## 15. Preservar os agentes atuais do CanonKit

Não cadastre automaticamente Scott, Archie, Bob, Quinn, Gard, Pixie, Perry, Pipe, Spencer, Virgo e todos os especialistas como agentes persistentes do OpenBot.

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

Factory Lead → Engineer A → Bob → especialista → Engineer B → outro especialista.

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

Não implemente uma máquina de estados concorrente no CanonKit sem necessidade demonstrada.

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

## 22. Hipótese prioritária: a delegação para Bob

Na versão analisada, reference/agents-block.md possui uma regra equivalente a:

> At MEDIUM and HIGH, code and test changes are made by Bob.

Confirme se ela permanece vigente.

Investigue se essa regra proporciona benefícios suficientes para justificar:

- Cold start.
- Contexto adicional.
- Handoff.
- Relatórios.
- Releitura de relatórios.
- Latência.
- Consumo de tokens.
- Necessidade de coordenação.

Considere três variantes experimentais:

### Variante A — Baseline

Preservar a implementação delegada ao Bob conforme as regras atuais.

### Variante B — Execução direta

O agente principal implementa tarefas MEDIUM, utilizando o conhecimento relevante e preservando os owners e revisões exigidos.

### Variante C — Delegação seletiva

O agente principal implementa quando a execução direta é suficiente e delega quando existe justificativa concreta.

Não altere automaticamente a política de produção.

A separação entre implementador e revisor deve permanecer.

A revisão independente de HIGH continua obrigatória quando prevista.

Investigue primeiro tarefas MEDIUM reversíveis e isoladas.

Só considere ampliar o modelo para HIGH após revisão arquitetural e de segurança, evidências favoráveis e autorização da mudança correspondente.

## 23. Hipótese prioritária: conhecimento compartilhado do Gard

O arquivo agents/gard.md já possui uma organização que distingue missão, responsabilidades, autoridade, limites, protocolo de análise e heurísticas.

Investigue uma extração pequena e de alto valor.

Por exemplo:

- Heurísticas sobre rotação de refresh tokens.
- Validação de autorização.
- Revisão de superfícies de ataque.
- Segurança de dependências.
- Segurança de skills, plugins, hooks e MCP.

Escolha apenas um grupo de conhecimento para o primeiro experimento.

Preserve:

- Autoridade do Gard.
- Seu perfil de acesso.
- Restrições.
- Independência de revisão.
- Critérios de veto.
- Escala de risco.
- Procedimentos de aceitação de riscos.

O agente principal e Gard devem poder consumir a mesma fonte de conhecimento.

Entretanto, não dependa da descoberta opcional de uma skill para garantir que Gard receba uma instrução essencial durante uma revisão obrigatória.

Investigue mecanismos nativos ou geração a partir da fonte canônica para preservar o conhecimento crítico.

Se a extração piorar a confiabilidade da revisão, mantenha o conteúdo crítico no perfil ou utilize outro mecanismo compatível.

## 24. Hipóteses posteriores

Somente após os experimentos iniciais, avalie:

| Agente  | Possível conhecimento reutilizável |
| ------- | ---------------------------------- |
| Archie  | Arquitetura, contratos, boundaries |
| Quinn   | Estratégia de testes e regressões  |
| Pixie   | UX e acessibilidade                |
| Perry   | Performance e medição              |
| Pipe    | CI/CD, operação e rollback         |
| Scott   | Produto e critérios de aceitação   |
| Spencer | Documentação                       |
| Virgo   | Manutenção do harness              |
| Maya    | Game design                        |
| Nova    | Direção visual                     |
| Echo    | Áudio                              |
| Dana    | Analytics e experimentação         |
| Iris    | ML e computer vision               |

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

Após validação das hipóteses anteriores, investigue se alguns perfis especializados podem ser reduzidos a perfis reutilizáveis.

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

- Gard não perde autoridade de segurança.
- Archie não perde autoridade sobre arquitetura e contratos.
- Quinn não perde responsabilidades de qualidade.
- Perry não perde a autoridade sobre relaxamento de budgets de performance.
- Pipe não perde responsabilidade operacional.
- Scott não perde autoridade de escopo.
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

# PARTE VII — EXPERIMENTAÇÃO E BENCHMARKS

## 34. Desenho experimental

Não misture os efeitos da arquitetura Skill-First com os efeitos de executar dentro do OpenBot.

Avalie separadamente:

### Experimento E1 — Overhead do OpenBot

Compare:

- CanonKit atual em runtime nativo.
- CanonKit atual no mesmo runtime via OpenBot.

### Experimento E2 — Delegação ao Bob

Compare:

- Implementação delegada.
- Implementação direta.
- Delegação seletiva.

Mantenha o restante das condições equivalente.

### Experimento E3 — Conhecimento compartilhado

Compare:

- Perfil especializado atual.
- Perfil com conhecimento extraído para skill.
- Agente principal com a mesma skill.
- Variante sem a instrução especializada, somente em ambiente experimental e quando útil para medir seu valor.

### Experimento E4 — Revisão cruzada

Compare:

- Revisão nativa existente.
- Revisão independente em outra sessão do mesmo provedor.
- Revisão independente por outro provedor.

Não substitua revisões obrigatórias durante o experimento.

### Experimento E5 — Persistência de sessão

Compare:

- Sessão nova por tarefa.
- Sessão persistente por projeto.
- Sessão persistente compartilhada entre projetos, exclusivamente com dados sintéticos para investigar riscos.

Avalie:

- Continuidade.
- Contexto residual.
- Informações obsoletas.
- Contaminação entre projetos.
- Consumo.
- Latência.
- Necessidade de handoff.

### Experimento E6 — Fábrica híbrida

Compare quatro combinações:

| Variante | CanonKit                 | Execução |
| -------- | ------------------------ | -------- |
| A        | Atual                    | Nativa   |
| B        | Experimental Skill-First | Nativa   |
| C        | Atual                    | OpenBot  |
| D        | Experimental Skill-First | OpenBot  |

Essa comparação permite investigar separadamente os efeitos do orquestrador e da mudança de arquitetura.

Não considere necessário executar toda a matriz imediatamente.

Comece com os experimentos de maior valor e menor custo.

## 35. Controle de variáveis

Quando viável, utilize:

- Mesmas tarefas.
- Mesmos repositórios.
- Mesmo commit inicial.
- Mesmo modelo.
- Mesmo effort.
- Mesmas ferramentas.
- Mesmas permissões.
- Mesmo conjunto de testes.
- Mesmo estado de cache ou registro explícito das diferenças.
- Contexto inicial equivalente.
- Número de repetições justificável.
- Ordem de execução alternada quando útil.

Registre limitações.

Separe:

- Resultados determinísticos.
- Resultados observados com modelos.
- Avaliações humanas.
- Hipóteses.
- Estimativas.
- Resultados não medidos.

Não atribua pontuações numéricas fictícias.

## 36. Métricas

Reutilize a telemetria e os evals existentes.

Considere:

### Qualidade

- Correção funcional.
- Critérios de aceitação atendidos.
- Regressões.
- Defeitos encontrados.
- Falsos positivos de revisão.
- Falsos negativos.
- Segurança.
- Qualidade da solução.
- Manutenibilidade.

### Eficiência

- Tokens de entrada.
- Tokens de saída.
- Cache, quando observável.
- Contexto inicial.
- Crescimento de contexto.
- Metadados de skills.
- Conteúdo de skills carregadas.
- Relatórios de subagentes.
- Cold starts.
- Tool results.
- Quantidade de delegações.
- Delegações sem benefício observável.
- Tempo total.
- Retrabalho.

### Automação

- Intervenções humanas necessárias.
- Aprovações humanas necessárias, sem tratá-las automaticamente como desperdício.
- Handoffs.
- Falhas de retomada.
- Duplicação de tarefas.
- Perda de contexto.
- Erros de projeto.
- Conflitos de execução.
- Tarefas concluídas corretamente.

### Governança

- Revisões exigidas efetivamente realizadas.
- Autorizações preservadas.
- Violações de escopo.
- Tentativas de bypass.
- Confiabilidade dos gates.
- Isolamento entre projetos.
- Evidências de conclusão.

A métrica central deve ser:

> Custo total por tarefa corretamente concluída, preservando segurança e qualidade.

Não otimize apenas número de tokens ou quantidade de agentes.

## 37. Aproveitar os evals atuais

Investigue:

```text
evals/routing-cases.json
evals/quality-cases.json
scripts/eval-routing.mjs
scripts/eval-quality.mjs
docs/evals.md
```

Confirme as limitações da versão atual.

Na versão anteriormente analisada:

- O routing eval utilizava Claude Code.
- O dispatch era interceptado antes da execução.
- Os resultados mediam a decisão de roteamento, não toda a entrega.
- Os evals com modelo real consumiam recursos.
- Testes herméticos não comprovavam obediência de modelos.

Reutilize esses mecanismos para o que efetivamente medem.

Amplie somente quando existir uma lacuna concreta.

Para comparar execução direta versus delegada, utilize um teste comportamental de entrega quando autorizado.

Não transforme o routing eval existente em prova fictícia de economia de tokens ou qualidade de implementação.

## 38. Critérios de promoção

Uma variante experimental somente deve se tornar padrão quando:

- Não introduzir regressões relevantes.
- Preservar controles obrigatórios.
- Preservar revisões independentes.
- Preservar compatibilidade.
- Apresentar benefício observável.
- Reduzir manutenção ou custo, ou melhorar qualidade de forma justificável.
- Possuir estratégia de migração.
- Possuir estratégia de rollback.
- Possuir documentação coerente.
- Possuir autorização quando necessária.

Defina critérios quantitativos antes dos experimentos quando houver dados suficientes para isso.

Não invente percentuais arbitrários de economia como requisito universal.

Se os resultados forem inconclusivos, mantenha o estado atual e registre a hipótese como não comprovada.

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

Avalie melhorias decorrentes das evidências dos experimentos:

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
- Novos casos de avaliação.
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
- Revisão independente experimental.
- Cancelamento e retomada.
- Guia reproduzível de utilização.

Não implementar integração programática se a configuração manual for suficiente.

Critério de saída:

Uma tarefa pode ser concluída, verificada e transferida entre sessões sem perder governança ou duplicar trabalho.

## 44. P2 — Experimentos Skill-First

Entregáveis:

- Auditoria dos agentes.
- Experimento de execução direta versus Bob.
- Experimento de conhecimento compartilhado do Gard.
- Casos de avaliação.
- Medição disponível.
- Análise de riscos.
- Critérios de promoção.
- Rollback.

Critério de saída:

Existem evidências suficientes para decidir se cada hipótese deve ser adotada, rejeitada ou continuar experimental.

## 45. P3 — Evolução incremental do CanonKit

Condicionada aos resultados de P2.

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

A arquitetura evoluída apresenta benefício demonstrável sem perder as garantias anteriores.

## 46. P4 — Integração opcional automatizada

Investigue somente após o MVP comprovar necessidade.

Possibilidades:

- Guia de instalação conjunta.
- Templates de perfis.
- Templates de workflows.
- Diagnóstico de compatibilidade.
- Importação de skills a partir da fonte canônica.
- Configuração reproduzível.
- Automação por interfaces públicas e estáveis.
- Adapter opcional do OpenBot.

Não introduza um adapter apenas por antecipar integrações futuras.

Antes de implementá-lo, demonstre:

- Processo manual repetitivo.
- Interface suportada.
- Benefício operacional.
- Compatibilidade de licença.
- Custo de manutenção aceitável.
- Segurança.
- Capacidade de remoção.
- Ausência de dependência obrigatória.

Não utilize endpoints privados, bancos internos ou formatos não documentados como contrato estável.

## 47. P5 — Fábrica multiprojeto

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

Utilizando dados reais:

- Identificar skills pouco úteis.
- Identificar agentes chamados sem benefício.
- Identificar ferramentas que geram contexto excessivo.
- Reduzir instruções duplicadas.
- Melhorar relatórios.
- Melhorar handoffs.
- Calibrar model/effort.
- Ajustar duração das sessões.
- Avaliar compactação.
- Comparar sessões persistentes e temporárias.
- Melhorar fallback entre provedores.

Reutilize context-tune, telemetria e os planos existentes.

Não introduza ferramentas externas de compressão de contexto sem demonstrar necessidade.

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

Os personagens Scott, Archie, Bob, Quinn, Gard e demais podem representar identidades visuais ou responsabilidades.

Não crie agentes adicionais apenas para preencher o escritório virtual.

O Agent Office deve ser uma visualização da execução real, não uma simulação que inventa atividades.

Avalie inicialmente a evolução da interface React Flow existente.

Uma representação 3D deve ser uma mudança separada, condicionada à estabilidade dos eventos e ao valor da visualização.

## 52. P10 — Integrações com outros orquestradores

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
10. Preparação e execução dos experimentos determinísticos disponíveis.
11. Auditoria do Bob e do Gard como candidatos iniciais.
12. Implementação de protótipos isolados, quando autorizada e compatível com o freeze.
13. Preparação dos benchmarks comportamentais.
14. Execução dos benchmarks autorizados e possíveis.
15. Implementação incremental das mudanças que já possuírem evidência suficiente.
16. Atualização do roadmap existente com fases condicionais.
17. Validação e documentação.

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

Evite feature flags permanentes quando bastar uma variante experimental isolada.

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
- As hipóteses Skill-First estiverem formalizadas.
- A baseline estiver registrada.
- Os testes disponíveis tiverem sido executados.
- Os experimentos não executados estiverem marcados como pendentes.
- O roadmap estiver atualizado sem duplicar artefatos.
- Nenhuma garantia existente tiver sido enfraquecida.

Diferencie MVP preparado de MVP validado em execução real.

## 57. Definition of Done da evolução arquitetural

A evolução Skill-First só estará comprovada quando:

- O conhecimento especializado for reutilizável onde houver benefício.
- Skills e agentes não possuírem duplicação de manutenção desnecessária.
- O roteamento distinguir conhecimento de delegação.
- A eficiência tiver sido medida.
- As revisões continuarem independentes.
- Os owners preservarem autoridade.
- Os controles de segurança permanecerem.
- A instalação continuar confiável.
- Os runtimes continuarem suportados.
- A integração com OpenBot continuar opcional.
- Houver evidência de não regressão.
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

### D. Experimentos

- Hipóteses.
- Métodos.
- Resultados.
- Limitações.
- Evidências.
- Custos.
- Decisão de promoção.

### E. Comparação

Compare antes e depois em:

- Qualidade.
- Segurança.
- Governança.
- Precisão.
- Consumo de contexto.
- Consumo de tokens.
- Delegação.
- Latência.
- Retrabalho.
- Manutenção.
- Automação.
- Paralelismo.
- Portabilidade.
- Observabilidade.
- Complexidade.

Não atribua notas sem metodologia ou evidência.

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
- Evidência necessária.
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

Inclua prompts mínimos para configuração dos agentes persistentes, caso os experimentos confirmem sua utilidade.

Não documente comandos inexistentes como funcionalidades implementadas.

## 59. Ordem de execução

Utilize o próprio CanonKit para realizar esta evolução.

Respeite OpenSpec, Graphify, owners, autorizações, revisão independente e demais regras presentes no HEAD atual.

A ordem preferencial é:

1. Investigar.
2. Medir baseline.
3. Validar compatibilidade.
4. Identificar riscos.
5. Preparar piloto.
6. Validar piloto.
7. Experimentar.
8. Medir.
9. Decidir.
10. Implementar a menor mudança justificada.
11. Validar novamente.
12. Documentar.
13. Atualizar roadmap.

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
- Evidências orientem melhorias.
- A fábrica de software possa evoluir gradualmente para maior automação.

O objetivo não é construir o sistema com mais agentes, skills, frameworks ou funcionalidades.

O objetivo é construir o sistema mais simples que consiga entregar software de alta qualidade, com segurança, continuidade, automação e eficiência demonstráveis.

Aplique ao próprio CanonKit a filosofia de evitar overengineering que o projeto defende.
