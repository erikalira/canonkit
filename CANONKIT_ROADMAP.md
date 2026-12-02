# CanonKit — Roadmap de Evolução

**Stack:** CanonKit + OpenSpec + Graphify
**Objetivo:** reduzir custo/contexto, aumentar previsibilidade do roteamento e qualidade dos agentes, sem adicionar novas camadas antes de existir evidência de que elas são necessárias.

**Revisado em 2026-11-29:** este arquivo lista só o que ainda falta fazer.
Fases 1–7 concluídas (telemetria de tool results e "Context contributors",
routing eval com model/effort, quality evals dos 10 core, OpenSpec lifecycle na
`orchestrate`, freshness do Graphify, hooks Git opt-in — [ADR 0002](docs/adr/0002-graphify-git-hooks-opt-in.md) —
e solution ladder testada sem instrução nova no Bob). O Execution Graph (P6) e o
multi-session overview estão implementados e arquivados em `openspec/changes/archive/`.
O histórico completo das fases está no Git.

Os casos de roteamento e qualidade com modelo real continuam sendo medição manual
paga; os testes herméticos validam o contrato dos evals, não o comportamento dos modelos.

---

## Princípios

1. **Medir antes de otimizar.** Caveman, Shunt, Ponytail ou qualquer outra camada só entram se métricas do próprio CanonKit mostrarem um gap concreto.
2. **CanonKit continua sendo a fonte de governança.** OpenSpec = estado durável; CanonKit = ownership, risco, roteamento, gates e revisão; Graphify = evidência estrutural.
3. **Evitar duplicação de artefatos.** Nada de PRD, plano do Bob ou spec paralela ao change OpenSpec.
4. **Toda instrução permanente paga "instruction tax".** Uma regra nova só entra quando um eval demonstrar falha relevante do comportamento atual.
5. **Observabilidade sem conteúdo sensível.** Tamanho, duração, contagens e metadados; nunca prompts, resultados, código, paths completos ou segredos.
6. **Pequenos passos, testáveis e reversíveis.** Uma fase por vez.

---

# P3 — decidir se ferramentas externas ainda são necessárias

## Fase 8 — Gate quantitativo para Caveman / Shunt

Depois de acumular sessões reais com a telemetria da Fase 1 (`tool-results.jsonl`, "Context contributors"):

- **Se o principal custo for `Read`/`Grep`/`Glob`** (especialmente full-file reads grandes e repetidos): protótipo controlado do Shunt. Mesmas tasks com e sem bulk-reader; comparar custo total, latência, qualidade, re-reads e falhas em debugging/refactor. Não adotar só pelo benchmark de terceiros.
- **Se o principal custo for `Bash`, logs, JSON e test output:** primeiro melhorar `context-tune`. Se ainda sobrar output imprevisível que não pode ser silenciado na origem, testar Caveman proxy: contexto reduzido, recoverability, false negatives da compressão, overhead, custo real por tarefa.
- **Se o problema for sessão longa:** não adicionar nada. Ajustar as bandas de ~100k/150k/200k com evidência real.
- **Ponytail:** não instalar como camada global. Comportamento útil confirmado por eval entra na menor instrução possível no owner existente.

**Critério de aceite:** Caveman/Shunt rejeitados ou adotados com A/B real.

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

## Fase 10 — Período de freeze

Não adicionar agentes, skills ou plugins por algumas semanas, salvo bug ou risco.
Usar o sistema em projetos reais e coletar: dispatch rate, model/effort, tokens,
duração, report size, tool-result volume, context growth, gates acionados e
false positive/negative percebidos. Ao final, abrir uma revisão do CanonKit baseada em dados.

---

# P5 — evidência de resultado: do sinal à correção

Mede se o trabalho dos agentes **fecha o ciclo** nos projetos: um sinal real
(alerta, erro, feedback) vira correção comprovada, com custo por entrega visível.

Regras do bloco:

- não criar agentes, skills ou documentos obrigatórios novos; usar Pipe, Dana, Scott, `orchestrate`, OpenSpec, `doctor` e a telemetria existente;
- toda instrução nova segue o princípio 4;
- métricas de projeto vivem nas ferramentas do projeto (tracker, CI, deploy); o CanonKit define o contrato e a pergunta, não coleta dados de produção;
- Fases 11–13 alteram instruções; respeitar o freeze da Fase 10 se estiver em vigor.

| Ordem | Fase | Onde encaixar | Prioridade |
|---|---|---|---|
| 1 | 11 — Signal-to-fix | Pipe + Dana, por projeto | Alta |
| 2 | 12 — Feedback vinculado à hipótese | Scott + Dana + Issues | Alta |
| 3 | 13 — Evidência de conclusão consolidada | `orchestrate` + OpenSpec | Alta |
| 4 | 14 — Cobertura técnica por harness | `doctor` + documentação | Média |
| 5 | 15 — Latência e custo por tarefa concluída | Telemetria existente | Média |

## Fase 11 — Definir e medir signal-to-fix

**Problema:** ninguém responde quanto tempo passa entre um sinal real de problema e a correção em produção; "corrigido" pode significar "mergeado" em vez de "o sinal parou".

**Definição:** `signal-to-fix` = tempo entre o **primeiro sinal acionável** (alerta, erro agrupado, issue de usuário) e o **deploy da correção confirmado pelo desaparecimento ou redução do sinal**.

- **Pipe:** quais fontes contam como sinal e onde está o timestamp; o que conta como correção entregue (deploy, não merge); como confirmar que o sinal parou.
- **Dana:** denominador e janela; mediana e p90, não média; exclusões explícitas; o que não pode ser concluído com a instrumentação existente.

**Implementação provável:** critério curto em `agents/pipe.md` (alerta sem caminho até correção medível não está pronto) e em `agents/dana.md` (início, fim, janela e exclusões antes de comparar); quality evals de Pipe recusando "alerta configurado" como prontidão, Dana rejeitando média sem janela, e caso LOW (projeto sem produção não ganha métrica).

**Critério de aceite:** definição escrita uma vez, sem duplicar entre Pipe e Dana; evals novos falham sem a instrução e passam com ela; nenhum projeto sem usuários ou produção recebe a exigência.

## Fase 12 — Capturar feedback real e vinculá-lo à hipótese de produto

**Problema:** feedback real chega como issue solta e não volta para a hipótese que deveria confirmar ou derrubar.

**Fluxo desejado:**

```text
Scott registra a hipótese (no change OpenSpec ou na decisão existente)
→ Dana define o sinal quantitativo que a testa, quando houver volume
→ feedback qualitativo chega como issue com referência à hipótese
→ Scott revisita: confirmada, refutada ou ainda sem evidência
```

**Implementação provável:** convenção mínima (label ou campo) ligando issue → hipótese no tracker do projeto, sem template obrigatório; Scott cita o feedback vinculado e declara o estado da hipótese ao revisitar; Dana separa sinal quantitativo de relato qualitativo; quality evals de Scott (feature sem evidência externa tratada como hipótese; hipótese com feedback contraditório).

**Privacidade:** o vínculo guarda referência e resumo, não o texto bruto do usuário; Gard revisa quando houver dado pessoal.

**Critério de aceite:** uma hipótese lista o feedback que a afeta sem busca manual ampla; nenhum artefato novo obrigatório; evals de Scott cobrem os dois cenários.

## Fase 13 — Consolidar evidências de conclusão

**Já existe:** `orchestrate` classifica a conclusão (VERIFIED / PARTIALLY VERIFIED / UNVERIFIED) e manda o Bob manter progresso e evidência em `tasks.md`.

**Falta:**

- deixar explícito que, com change OpenSpec, `tasks.md` guarda estado de verificação, comandos, resultados, critérios sem evidência e revisão/estado de Git em que a evidência foi produzida; sem change (LOW), o relatório final, como hoje;
- o relatório final referencia essa evidência em vez de reescrevê-la;
- archive só depois de VERIFIED ou de pendências explicitamente aceitas;
- routing/quality cases: change marcado como concluído com evidência só no relatório; evidência obsoleta após nova edição; caso LOW sem OpenSpec.

**Critério de aceite:** nenhum documento novo obrigatório; relatório e change não divergem sobre o estado de conclusão; evidência obsoleta é detectada ou rebaixada para PARTIALLY VERIFIED.

## Fase 14 — Explicitar a cobertura técnica por harness

**Problema:** o CanonKit instala para Claude Code, Codex, OpenCode e Copilot, mas em alguns harnesses gates viram texto e Stop gate, lembrete de contexto ou telemetria podem não existir. Isso está espalhado em comentários dos hooks e no README; o `doctor` não mostra.

**Implementação provável:**

- matriz única (por exemplo `docs/harness-coverage.md`): capacidade × harness com `enforced` / `advisory` / `ausente` — gates de segurança, Stop gate, lembrete de contexto, telemetria de dispatch e de tool results, access levels, seleção de modelo/effort, skills;
- `doctor` exibe, para os harnesses instalados, o que é `advisory` ou `ausente`, com link para a matriz;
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

Visualização 2D em pixel art com assets originais ou licenças verificadas. Separar identidade do agente, dispatch e execução atual; mesas, salas e personagens mapeiam só presença observada; working/waiting/blocked/finished/unknown são categorias de apresentação. Clique abre evidência no inspector. Teclado, alternativa textual, movimento reduzido e desempenho medido com múltiplas sessões. Consome o mesmo snapshot do grafo, sem segunda API/estado.

**Gate de saída:** protótipo avaliado contra o grafo em clareza, acessibilidade, manutenção e CPU/memória antes de decidir implementar.

## Fase P6.4 — Estudo Agent Office 3D

Só após evidência de valor do 2D. Comparar Three.js, React Three Fiber ou alternativas em manutenção, bundle, GPU/CPU, acessibilidade, fallback sem WebGL e escala. Nunca fabricar atividade para preencher animação.

**Gate de saída:** decisão registrada com medições; manter só 2D/grafo é resultado válido. Sem dependência 3D no CLI nem visualização padrão sem decisão explícita.

## Fase P6.5 — Replay e análise histórica (condicional)

Após política explícita de retenção: replay estritamente sobre eventos retidos; gaps de retenção aparecem como lacunas, nunca reconstruídos. Métricas de etapa/espera/retrabalho só quando eventos definirem os intervalos. Não inferir qualidade a partir de tokens.

**Gate de saída:** metodologia, privacidade e custo definidos; custo financeiro só com preços atuais e entradas completas, identificado como estimativa.

## Fase P6.6 — Interações controladas (fora do MVP)

Avaliar em change separado, após análise de abuso: abrir a sessão/runtime correspondente, navegar a um change ou diff, abrir um PR. Responder aprovações, executar comandos, deploy ou alterar permissões fica fora até haver integração oficial, fronteira de segurança, confirmação explícita e revisão independente.

**Gate de saída:** contrato de ação explícito, autorização por ação, validação de destino, proteção contra CSRF/DNS rebinding, auditoria sem conteúdo sensível e revisão de segurança. Aprovação automática não é objetivo.

---

# Ordem recomendada

```text
1. Coletar dados reais com a telemetria existente
2. Decidir Caveman / Shunt com A/B (Fase 8)
3. Completar o dashboard de eficiência (Fase 9)
4. Freeze e revisão baseada em dados (Fase 10)
5. Signal-to-fix (Pipe + Dana)
6. Feedback vinculado à hipótese (Scott + Dana + Issues)
7. Evidência de conclusão consolidada (orchestrate + OpenSpec)
8. Cobertura por harness (doctor + docs)
9. Latência e custo por tarefa concluída
10. P6.1 → P6.2; P6.3–P6.6 só com gate de saída cumprido
```

---

# Definition of Done (restante)

- Caveman/Shunt foram rejeitados ou adotados com A/B real;
- houve um período de uso sem adicionar novas camadas;
- signal-to-fix tem definição única e evals em Pipe e Dana;
- feedback real é rastreável até a hipótese de produto que afeta;
- a evidência de conclusão mora em um único lugar existente;
- o `doctor` mostra o que cada harness instalado não protege;
- latência por turno e custo por tarefa concluída são medidos sem conteúdo sensível;
- qualquer nova instrução permanente foi justificada por eval.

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
- confirme qual fase é a próxima e se ela depende de dados reais ainda não coletados;
- use os evals/testes existentes como contrato;
- mantenha a menor solução suficiente;
- não crie novo agente ou plugin;
- não duplique artefatos do OpenSpec;
- não faça commit/push sem autorização.

Ao terminar, valide, reporte resultados e pare antes da fase seguinte.
```
