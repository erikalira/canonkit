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
- [ ] Trava contra falha de pasta temporária no macOS. Lá a pasta temporária é
      um link (`/var` -> `/private/var`), e um teste que usa o caminho do
      `mkdtemp` sem `realpath` passa no Linux e só falha na CI (`1884d50`,
      `37aea2f`). Criar `test/temp-folders.test.js`, que lê os arquivos de
      `test/` e falha, com arquivo e linha, quando surgir um `mkdtemp` ou
      `mkdtempSync` em `os.tmpdir()` sem `realpath`. As chamadas que já existem
      passam no macOS: não reescreva; registre a contagem atual por arquivo,
      que só pode diminuir. Não altere scripts do package.json nem o AGENTS.md
      (a fábrica bloqueia os dois). Pronto quando desfazer o `realpath` do
      `37aea2f` em `test/branch-protection.test.js` fizer o teste novo falhar no
      Linux; refaça o `realpath` antes de terminar.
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
