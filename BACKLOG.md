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
