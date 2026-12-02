# Handoff — custo de tokens das delegações a subagentes

Atualizado em 2026-11-29. Diagnóstico de 2026-11-18, feito com dados reais do canonkit e do pitakus. Este handoff guarda só os números medidos e as propostas que ainda faltam.

**Já resolvido:** a medição (proposta 1) está no change `openspec/changes/dispatch-cost-metrics/`, confirmada numa dispatch real em 2026-11-28 (tarefa 3.3). A superfície de ferramentas (proposta 2) virou o change `openspec/changes/agent-tool-surface/`, com a linha de base no `design.md`. O cache de 1 hora não vale para subagentes, que gravam 100% em `ephemeral_5m`. O `report_chars` nulo foi corrigido.

## Dados medidos

### canonkit — `~/.claude/canonkit-activity/events.jsonl` (20 eventos `agent_end` com tokens)

Pesos usados (proporções padrão do cache de prompt; preços atuais não conferidos): saída 5×, escrita no cache 1,25×, leitura do cache 0,1×, entrada 1×. Os números estão subestimados, porque a corrida do `report_chars` também tirava dos tokens a última chamada, que é a de maior contexto.

| | Custo ponderado | Contexto médio por chamada | Chamadas |
|---|---|---|---|
| Bob (6 dispatches) | 79% do total, ~730k cada | 59–131k | 12–56 |
| Revisores (14: Gard, Quinn, Spencer, Pixie, Nova, Archie) | ~84k cada | 32–53k | 1–9 |

- Divisão do custo total: leitura do cache 44%, escrita 35%, saída 20%.
- **Piso de partida a frio: 24k a 42k tokens.** Nos revisores, a escrita no cache é 52–98% do custo da dispatch.
- O contexto do Bob cresce com saídas de ferramentas: 164 resultados de Bash dentro dos subagentes (média de 4,5k caracteres, máximo de 23k) contra 11 de Read (`tool-results.jsonl`, `thread: subagent`).
- Relatórios que voltam: 1,4k a 5k caracteres. **Não são uma fonte relevante de custo.**
- Parte do canonkit no piso (estimativa por tamanho de arquivo): `~/AGENTS.md` (~13,8k caracteres), `~/.claude/CLAUDE.md` (~5k), o `AGENTS.md` do projeto (~3k) e o arquivo do agente (5–11k). Total de ~7–9k tokens. O resto vem do Claude Code.

### pitakus — 19 reviews reais (`claude -p`, Opus 5.5)

- Piso (contexto da 1ª chamada): **27,6k a 34,9k**.
- **O piso acompanha o que está instalado:** cerca de **0,5k por skill ou agente listado** (com 35–36 skills e 16 agentes, ~28–29k; com 45 skills e 17 agentes, ~34–35k). Confiança média.
- O pitakus herda o canonkit do nível do usuário. Uma correção do lado dele seria passar `--disable-slash-commands --tools Read,Grep,Glob,Bash` no modo review. Ainda não foi testado.

## Propostas pendentes

3. **Regras de economia de contexto no Bob** (`agents/bob.md`). Maior ganho em volume. Usar busca ou Read com intervalo em vez de ler o arquivo inteiro; rodar testes mostrando só as falhas e só no escopo afetado; não reler arquivo depois de editar. Estimativa (não medida): contexto médio de ~100k para ~70k, cerca de 20–25% do custo total.
4. **Revisar as descrições de skills e agentes.** Cada item listado custa ~0,5k em toda sessão e todo dispatch.
5. **Referência em vez de conteúdo no briefing.** Para revisores, o escopo do diff já vai resolvido no brief (`skills/orchestrate/SKILL.md` › "Briefing a review"). Falta estender a regra aos outros dispatches: mandar caminho ou range e comandos, não conteúdo colado.
7. **Tirar do `~/AGENTS.md` o que só o coordenador usa** (lista de agentes, delegação em paralelo, nova sessão, branches, Laya) e levar para a skill orchestrate. Economia de ~2–3k por dispatch. Mexe no bloco gerenciado, então passa pelo Virgo. Confirmar antes que os subagentes carregam esse arquivo.
8. **Retomar um subagente com SendMessage em vez de criar outro** quando o mesmo revisor precisa revisar de novo depois de uma correção. Já aconteceu 4 vezes no futlens.

Não fazer: mudar o formato dos relatórios (já são pequenos) nem matar o subagente no veredito.

## Classificação e caminho

- As propostas 3, 4, 5 e 7 mudam o comportamento dos agentes e das instruções gerenciadas. São MEDIUM e alteram a configuração do time, então passam pelo Virgo. Seguir o ciclo do OpenSpec no `orchestrate`.
- Em todas, medir antes e depois com o `events.jsonl`; sem medição, não declarar ganho.
