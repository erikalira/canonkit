# Handoff — pendências das melhorias CanonKit

Atualizado em 2026-11-12. Itens 1–9 do plano original foram implementados; este handoff mantém só o que ainda requer acompanhamento. A implementação não comprova eficácia comportamental nem as pontuações-alvo. O histórico detalhado foi removido deste handoff; decisões duráveis estão nas instruções e ADRs do projeto.

Decidido em 2026-11-29: `skills/context-tune` permanece no core (só roda quando chamada; ver `docs/install.md`), e chaves desconhecidas em `.claude/canonkit.json` seguem WARN no doctor, não FAIL (ver `docs/hooks.md`).

## Pendências

- **Eficácia comportamental:** medir learning loop e stack packs; a implementação existe, mas os resultados não foram avaliados. Definir corpus e executar avaliação autorizada antes de afirmar eficácia.
- **Avaliação do corpus de qualidade:** reexecutar o corpus completo atualizado e registrar baseline. Há histórico anterior, mas não substitui uma medição atual.
- **Rubrica:** os ajustes propostos para E1/E3/E4 e a classificação de contexto injetado pelo SessionStart não foram aplicados; só retomar junto a uma nova revisão versionada da rubrica.

## Limites

Avaliações com modelos reais podem consumir crédito e exigem autorização explícita. Não inferir eficácia a partir de implementação, testes sintéticos ou avaliação parcial. Este documento não autoriza publicação, commit ou push.
