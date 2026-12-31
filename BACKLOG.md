# Backlog da fábrica

Regras:
- Um item por execução, na ordem. Não puxe itens de todo.md nem do roadmap.
- Se faltar node_modules, rode `npm ci`.
- Pronto quando: critérios do item atendidos, `npm run validate` e `npm test` verdes.
- Não rode evals pagos, não publique no npm e não altere versão.
- Se precisar de decisão da Erika, pare e registre a pergunta no PR.

## Itens
- [x] Implementar o change `openspec/changes/doctor-stale-git-config-lock`,
      seguindo o tasks.md. O código do doctor saiu de bin/cli.js: veja
      bin/doctor.js e bin/sandbox-files.js. Não arquive o change.
- [ ] Doctor lê o recibo de instalação duas vezes (todo.md, P4). Confirme em
      bin/doctor.js se ainda ocorre. Se sim, leia uma vez e reutilize, sem mudar
      a saída. Se não, só marque o item como feito no todo.md.
- [ ] Fase 14 do CANONKIT_ROADMAP.md: criar SOMENTE a proposta OpenSpec
      (proposal, design, specs, tasks). Não implementar.
- [ ] Acesso da fábrica por GitHub App: criar SOMENTE a proposta OpenSpec
      `factory-github-app` (proposal, design, specs, tasks). Não implementar.
      Uma opção no config.json escolhe o acesso ao GitHub: `gh` (padrão, como
      hoje) ou a App, pelo broker que já existe no histórico do git
      (`git show cd0facc:prototipo-fabrica/broker/factory_broker.py`; a pasta
      `prototipo-fabrica/` foi removida).
      Com a App, os PRs saem em nome do robô, a chave fica só com o broker e uma
      falha dele para a rodada, sem voltar ao login do `gh`. Manter a mesma pasta
      e o mesmo cron, sem conta separada, Docker nem systemd para a fábrica.
      Pronto quando `openspec validate factory-github-app --strict` passar.
