# CanonKit — Roadmap de Evolução

**Stack:** CanonKit + OpenSpec + Graphify
**Objetivo:** reduzir custo/contexto, aumentar previsibilidade do roteamento e qualidade dos agentes, com melhorias diretas e sem camadas desnecessárias.

**Revisado em 2026-12-06:** este arquivo lista só o que ainda falta fazer.
Fases 1–7 concluídas (telemetria de tool results e "Context contributors",
routing eval com model/effort, quality evals dos 10 core, OpenSpec lifecycle na
`orchestrate`, freshness do Graphify, hooks Git opt-in — [ADR 0002](docs/adr/0002-graphify-git-hooks-opt-in.md) —
e solution ladder testada sem instrução nova no software-engineer). O Execution Graph (P6) e o
multi-session overview estão implementados e arquivados em `openspec/changes/archive/`.
O histórico completo das fases está no Git.

**Decidido em 2026-12-06:** Caveman, Shunt e Ponytail não serão adotados (antiga
Fase 8); só reabrir se o uso real mostrar um problema concreto de contexto. O período
de freeze (antiga Fase 10) foi removido.

---

## Princípios

1. **Melhoria clara entra direto.** Se o conhecimento técnico já mostra que a mudança é boa, implementar sem eval, A/B, baseline ou espera por dados. Eval com modelo real é opcional e só roda a pedido da usuária: 1 rodada, só nos casos afetados. Sem medição, apenas não afirmar que o ganho foi medido.
2. **CanonKit continua sendo a fonte de governança.** OpenSpec = estado durável; CanonKit = ownership, risco, roteamento, gates e revisão; Graphify = evidência estrutural.
3. **Evitar duplicação de artefatos.** Nada de PRD, plano do software-engineer ou spec paralela ao change OpenSpec.
4. **Toda instrução permanente paga "instruction tax".** Uma regra nova precisa ser útil, curta e não repetir outra; preferir reescrever ou remover a acrescentar. Não precisa de eval.
5. **Observabilidade sem conteúdo sensível.** Tamanho, duração, contagens e metadados; nunca prompts, resultados, código, paths completos ou segredos.
6. **Pequenos passos, testáveis e reversíveis.** Uma fase por vez.

---

# P4 — maturação

## Fase 9 — Dashboard de eficiência por agente e por tipo de trabalho

**Já existe:** tabela por model · effort (tokens, cache, API calls, report, duração) e context contributors por ferramenta e por agente.

**Falta responder:**

- quais agentes são chamados e quase nunca encontram blocker?
- quais tipos de tasks geram cold start sem ganho?
- quanto do contexto da sessão veio de tools vs subagents?
- qual combinação model/effort entrega melhor custo por decisão?

Evitar "score de agente" simplista: os números apoiam perguntas, não ranking de vaidade.

---

# P5 — evidência de resultado: do sinal à correção

Mede se o trabalho dos agentes **fecha o ciclo** nos projetos: um sinal real
(alerta, erro, feedback) vira correção comprovada, com custo por entrega visível.

Regras do bloco:

- não criar agentes, skills ou documentos obrigatórios novos; usar devops, data-analyst, product-owner, `orchestrate`, OpenSpec, `doctor` e a telemetria existente;
- toda instrução nova segue os princípios 1 e 4;
- métricas de projeto vivem nas ferramentas do projeto (tracker, CI, deploy); o CanonKit define o contrato e a pergunta, não coleta dados de produção.

| Ordem | Fase | Onde encaixar | Prioridade |
|---|---|---|---|
| 1 | 14 — Cobertura técnica por harness | `doctor` + documentação | Alta |
| 2 | 13 — Evidência de conclusão consolidada | `orchestrate` + OpenSpec | Alta |
| 3 | 11 — Signal-to-fix | devops + data-analyst, por projeto | Média |
| 4 | 12 — Feedback vinculado à hipótese | product-owner + data-analyst + Issues | Média |
| 5 | 15 — Latência e custo por tarefa concluída | Telemetria existente | Média |

## Fase 11 — Definir e medir signal-to-fix

**Problema:** ninguém responde quanto tempo passa entre um sinal real de problema e a correção em produção; "corrigido" pode significar "mergeado" em vez de "o sinal parou".

**Definição:** `signal-to-fix` = tempo entre o **primeiro sinal acionável** (alerta, erro agrupado, issue de usuário) e o **deploy da correção confirmado pelo desaparecimento ou redução do sinal**.

- **devops:** quais fontes contam como sinal e onde está o timestamp; o que conta como correção entregue (deploy, não merge); como confirmar que o sinal parou.
- **data-analyst:** denominador e janela; mediana e p90, não média; exclusões explícitas; o que não pode ser concluído com a instrumentação existente.

**Implementação provável:** critério curto em `agents/devops.md` (alerta sem caminho até correção medível não está pronto) e em `agents/data-analyst.md` (início, fim, janela e exclusões antes de comparar).

**Critério de aceite:** definição escrita uma vez, sem duplicar entre devops e data-analyst; nenhum projeto sem usuários ou produção recebe a exigência.

## Fase 12 — Capturar feedback real e vinculá-lo à hipótese de produto

**Problema:** feedback real chega como issue solta e não volta para a hipótese que deveria confirmar ou derrubar.

**Fluxo desejado:**

```text
product-owner registra a hipótese (no change OpenSpec ou na decisão existente)
→ data-analyst define o sinal quantitativo que a testa, quando houver volume
→ feedback qualitativo chega como issue com referência à hipótese
→ product-owner revisita: confirmada, refutada ou ainda sem evidência
```

**Implementação provável:** convenção mínima (label ou campo) ligando issue → hipótese no tracker do projeto, sem template obrigatório; product-owner cita o feedback vinculado e declara o estado da hipótese ao revisitar; data-analyst separa sinal quantitativo de relato qualitativo.

**Privacidade:** o vínculo guarda referência e resumo, não o texto bruto do usuário; security-reviewer revisa quando houver dado pessoal.

**Critério de aceite:** uma hipótese lista o feedback que a afeta sem busca manual ampla; nenhum artefato novo obrigatório.

## Fase 13 — Consolidar evidências de conclusão

**Já existe:** `orchestrate` classifica a conclusão (VERIFIED / PARTIALLY VERIFIED / UNVERIFIED) e manda o software-engineer manter progresso e evidência em `tasks.md`.

**Falta:**

- deixar explícito que, com change OpenSpec, `tasks.md` guarda estado de verificação, comandos, resultados, critérios sem evidência e revisão/estado de Git em que a evidência foi produzida; sem change (LOW), o relatório final, como hoje;
- o relatório final referencia essa evidência em vez de reescrevê-la;
- archive só depois de VERIFIED ou de pendências explicitamente aceitas.

**Critério de aceite:** nenhum documento novo obrigatório; relatório e change não divergem sobre o estado de conclusão; evidência obsoleta é detectada ou rebaixada para PARTIALLY VERIFIED.

## Fase 14 — Explicitar a cobertura técnica por harness

**Problema:** o CanonKit instala para Claude Code, Codex, OpenCode e Copilot, mas em alguns harnesses gates viram texto e Stop gate, lembrete de contexto ou telemetria podem não existir. Isso está espalhado em comentários dos hooks e no README; o `doctor` não mostra.

**Já existe:** [`docs/harness-coverage.md`](docs/harness-coverage.md), com as linhas de orquestrador × runtime (OpenBot + Claude Code e OpenBot + Codex) e o vocabulário de status.

**Implementação provável:**

- estender essa matriz, sem criar outra: capacidade × harness com `enforced` / `advisory` / `absent` — gates de segurança, Stop gate, lembrete de contexto, telemetria de dispatch e de tool results, access levels, seleção de modelo/effort, skills;
- `doctor` exibe, para os harnesses instalados, o que é `advisory` ou `absent`, com link para a matriz;
- teste hermético garantindo que matriz e `doctor` usam a mesma fonte.

**Critério de aceite:** um usuário de Codex/OpenCode/Copilot sabe pelo `doctor` o que **não** está protegido; capacidade nova exige atualizar uma única fonte.

## Fase 15 — Medir latência da interação e custo por tarefa concluída

**Problema:** a telemetria mede duração e tokens por dispatch, mas não quanto o usuário espera por turno nem quanto custa uma tarefa **concluída**. `docs/telemetry.md` já proíbe custo em moeda sem preços verificados; esta fase mantém a regra.

**Implementação provável:**

- latência: tempo entre `UserPromptSubmit` e `Stop` no mesmo turno, reaproveitando eventos já tratados pelo hook; só números;
- custo por tarefa concluída: somar tokens, dispatches e duração até um fechamento VERIFIED da Fase 13; moeda só com tabela de preços versionada e verificada, senão tokens;
- dashboard: mediana / p90, sem ranking de agente (alinhado à Fase 9);
- tarefas não concluídas aparecem como contagem separada, nunca descartadas.

**Critério de aceite:** testes herméticos com payloads incompletos, fora de ordem e fail-open; compatibilidade com eventos antigos do dashboard; "custo" nunca em moeda sem fonte de preço verificada.

---

# P6 — Live Development Observatory

**Já existe:** Execution Graph (`/execution.json` versionado, UI React Flow, timeline, inspector, servidor loopback com CSP), validado em navegador e com sessão real em 2026-11-16, e o painel multi-session com lanes por sessão e preservação de nós no polling (2026-11-28). Codex, OpenCode e Copilot ainda não têm adaptadores.

**Contrato que continua valendo:** uma fonte normalizada de observações para todas as visualizações; só afirmar atividade, identidade, relação ou conclusão com evidência observável e correlacionável; não correlacionar homônimos por basename de cwd (`unknown`/`null` é comportamento válido); sem chaves pagas, chamadas extras de modelo, sessões espelho ou analytics externos; servidor no loopback e logs sem prompts.

## Fase P6.1 — Fechar lacunas do Execution Graph

1. Investigar uma fonte estável para project/worktree/branch/session. Especificar correlação para worktrees simultâneas e projetos homônimos; sem identidade do runtime, manter as dimensões desconhecidas.
2. Acrescentar marcos de workflow, classificação e verificação/aprovação apenas quando artifacts/events tiverem identificadores e evidência suficientes. Cobrir ausência, duplicatas, rotação, eventos fora de ordem e associação ambígua.
3. Ligar OpenSpec/Graphify a sessões somente quando a correlação for comprovada; mostrar existência, origem e freshness separadamente. O polling nunca inicializa, valida, sincroniza, arquiva ou atualiza esses sistemas.
4. Pendências menores da validação: teste com leitor de tela real; teste de UI renderizada para conexão/retry; `npm audit` (não verificado por DNS `EAI_AGAIN`); sessão real com dispatches de subagentes.

**Gate de saída:** aceite demonstrado por sessão real e testes determinísticos de UI/modelo; incógnitas nomeadas e não inferidas. Revisar contratos e UX se novos identificadores ou relações se tornarem públicos.

## Fase P6.2 — Observabilidade multi-runtime

Investigar, em changes separados, interfaces oficiais ou estáveis para Codex, OpenCode, GitHub Copilot e outros runtimes. Para cada adapter, documentar session/dispatch/agent IDs, lifecycle, retenção, duplicatas, ordenação, privacidade, worktree identity e limitações no VS Code. Reutilizar o read model versionado. Não iniciar sessão paralela para espelhar editor, não acessar estado privado de extensões, não exigir API paga.

**Gate de saída:** adapter só é suportado com fonte sustentável, fixtures reais anonimizadas/locais, testes de correlação e documentação de lacunas.

## Fase P6.3 — Agent Office 2D (opcional)

Visualização 2D em pixel art com assets originais ou licenças verificadas. Separar identidade do agente, dispatch e execução atual; mesas, salas e personagens mapeiam só presença observada; working/waiting/blocked/finished/unknown são categorias de apresentação. Clique abre evidência no inspector. Teclado, alternativa textual, movimento reduzido e uso fluido com múltiplas sessões. Consome o mesmo snapshot do grafo, sem segunda API/estado.

**Gate de saída:** a usuária experimenta o protótipo e decide se vale implementar.

## Fase P6.4 — Estudo Agent Office 3D

Só se a usuária quiser ir além do 2D. Comparar Three.js, React Three Fiber ou alternativas em manutenção, bundle, GPU/CPU, acessibilidade, fallback sem WebGL e escala. Nunca fabricar atividade para preencher animação.

**Gate de saída:** decisão da usuária registrada; manter só 2D/grafo é resultado válido. Sem dependência 3D no CLI nem visualização padrão sem decisão explícita.

## Fase P6.5 — Replay e análise histórica (condicional)

Após política explícita de retenção: replay estritamente sobre eventos retidos; gaps de retenção aparecem como lacunas, nunca reconstruídos. Métricas de etapa/espera/retrabalho só quando eventos definirem os intervalos. Não inferir qualidade a partir de tokens.

**Gate de saída:** metodologia, privacidade e custo definidos; custo financeiro só com preços atuais e entradas completas, identificado como estimativa.

## Fase P6.6 — Interações controladas (fora do MVP)

Avaliar em change separado, após análise de abuso: abrir a sessão/runtime correspondente, navegar a um change ou diff, abrir um PR. Responder aprovações, executar comandos, deploy ou alterar permissões fica fora até haver integração oficial, fronteira de segurança, confirmação explícita e revisão independente.

**Gate de saída:** contrato de ação explícito, autorização por ação, validação de destino, proteção contra CSRF/DNS rebinding, auditoria sem conteúdo sensível e revisão de segurança. Aprovação automática não é objetivo.

---

# Ordem recomendada

```text
1. Cobertura por harness (Fase 14: doctor + docs)
2. Evidência de conclusão consolidada (Fase 13: orchestrate + OpenSpec)
3. Signal-to-fix (Fase 11: devops + data-analyst)
4. Feedback vinculado à hipótese (Fase 12: product-owner + data-analyst + Issues)
5. Latência e custo por tarefa concluída (Fase 15)
6. Completar o dashboard de eficiência (Fase 9)
7. P6.1 → P6.2; P6.3–P6.6 só com gate de saída cumprido
```

---

# Definition of Done (restante)

- signal-to-fix tem definição única em devops e data-analyst;
- feedback real é rastreável até a hipótese de produto que afeta;
- a evidência de conclusão mora em um único lugar existente;
- o `doctor` mostra o que cada harness instalado não protege;
- latência por turno e custo por tarefa concluída são medidos sem conteúdo sensível.

---

# Não objetivos

- criar mais agentes;
- transformar CanonKit em framework de workflow genérico;
- substituir OpenSpec ou Graphify;
- implementar compressão própria de LLM ou proxy de modelos;
- adicionar RAG/vector DB;
- centralizar todo contexto do projeto dentro do CanonKit;
- automatizar decisões de veto;
- maximizar número de hooks ou gates.

---

# Prompt para continuar

```text
Continue o roadmap em CANONKIT_ROADMAP.md.

Leia o estado atual do repositório e implemente SOMENTE a próxima fase ainda não concluída.

Antes de editar:
- confirme qual fase é a próxima, pela "Ordem recomendada";
- não proponha eval, A/B ou coleta de dados como condição para implementar;
- use os testes herméticos existentes como contrato;
- mantenha a menor solução suficiente;
- não crie novo agente ou plugin;
- não duplique artefatos do OpenSpec;
- não faça commit/push sem autorização.

Ao terminar, valide, reporte resultados e pare antes da fase seguinte.
```
