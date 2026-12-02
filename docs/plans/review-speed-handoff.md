# Handoff — velocidade das revisões por subagente

Atualizado em 2026-11-29. Não fazer commit sem autorização.

## Estado

O objetivo é deixar mais rápidos os dispatches de revisão (Quinn, Gard, Archie, Perry) sem mexer no modo de permissão nem no roteamento por risco. Duas propostas foram entregues: o escopo do diff vai resolvido no brief (commit 60243b8, `skills/orchestrate/SKILL.md` › "Briefing a review") e a leitura econômica está no corpo dos revisores (3.2.1).

A comparação antes/depois é impossível: o primeiro evento de telemetria (2026-11-16 21:43 UTC) é posterior ao merge da 3.2.1 (`f1d65a3`, 18:29 UTC). O efeito das duas propostas fica **UNMEASURED** de vez. A usuária decidiu guardar os números atuais como linha de base para a próxima mudança nos revisores.

## Linha de base pós-3.2.1

Medida em 2026-11-29 com o procedimento abaixo, de 2026-11-16 a 2026-11-29. Foram 66 dispatches (Perry 20, Gard 17, Quinn 16, Archie 13), 52 com `complete: true`. Projetos: futlens 34, canonkit 20, python-tts 6, live-development-observatory 5, web 1. Os diffs não foram pareados por tamanho, então os números servem como referência, não como controle.

| Métrica por dispatch | Mediana | Máximo |
|---|---|---|
| `duration_ms` | 112.701 (~1 min 53 s) | 34.326.589 (~9,5 h; provavelmente uma retomada depois de horas parada) |
| `tokens.total` | 348.457 | 16.934.616 |
| `tokens.output` | 5.810 | 73.508 |
| `tokens.api_calls` | 8 | 155 |
| `report_chars` | 3.949 | 19.134 |
| soma de `chars` de tool_result do subagente | 22.646 | 92.415 |
| maior `chars` de um tool_result | 8.290 | 29.990 |

`tool_uses` não veio numérico no `agent_end` e ficou de fora.

## Procedimento de medição

- **Fonte:** `~/.claude/canonkit-activity/events.jsonl` (`agent_start`/`agent_end`, ligados por `id`) e `tool-results.jsonl` (`thread: "subagent"`, ligado por `agent_id`). Campos em `docs/telemetry.md`.
- **Filtro:** agentes `quinn`, `gard`, `archie` e `perry`; corte pela data de instalação da mudança (`ts` em ms).
- **Deduplicação:** guardar só o último `agent_end` de cada `id`, porque os valores são cumulativos.
- **Métricas:** as da tabela, em mediana e máximo (com poucos dispatches, o p90 não diz nada). O maior `chars` mostra se alguma saída ainda passa do ponto em que o harness a salva em arquivo.
- **Leitura:** prefira dispatches com `complete: true` e diffs de tamanho parecido, cinco ou mais de cada lado; com menos, o resultado é indício, não medição. Confira também se a qualidade se manteve (o mesmo tipo de achado e o mesmo veredito).
- **Acesso:** por padrão, a sessão do Claude Code não lê `~/.claude/canonkit-activity/`. O script roda fora da sessão, ou a pasta é liberada com `/add-dir`. O script fica no scratch e só imprime agregados.

## Próximo passo

Nenhum até a próxima mudança na forma como Quinn, Gard, Archie ou Perry revisam. Quando ela sair, compare os dispatches depois da instalação com a linha de base acima. Este handoff pode ser removido depois dessa comparação.
