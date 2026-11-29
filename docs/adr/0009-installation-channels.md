# ADR 0009 — Canais de instalação: npm (via `npx` ou global) agora; Homebrew, WinGet e script avulso adiados

- Status: aceita
- Data: 2026-11-28
- Dono: Spencer (registro). Decisão de documentação, sem mudança de código, release
  ou contrato; nenhum canal novo foi publicado. Adotar qualquer canal adiado é uma
  mudança MEDIUM própria: Pipe (workflow de release e manifestos) e Gard (cadeia de
  suprimentos).

## Contexto

O canonkit só documentava `npx canonkit install` e, a partir de um clone,
`scripts/install.sh` / `scripts/install.ps1`, que chamam o mesmo `bin/cli.js`. O
backlog pedia documentar a instalação global via npm e avaliar Homebrew, WinGet e
um script de instalação avulso. A condição era manter todos os canais na mesma
implementação da CLI e no mesmo caminho de versão e atualização.

O que está no disco hoje:

- O pacote npm `canonkit` tem `bin.canonkit`, `engines.node >=22` e uma única
  dependência (`prompts`). Nenhum script roda na instalação: `prepack` só roda ao
  empacotar.
- `.github/workflows/release.yml` publica com `npm publish --provenance` a partir de
  uma tag `v*`, com aprovação no environment. É a única origem de versão.
- A CLI copia hooks, agentes, skills e dashboard para as pastas do usuário a
  partir da raiz do pacote. Por isso o resultado de `install` não depende de onde o
  pacote está (cache do `npx`, prefixo global ou clone), e `uninstall` lê o
  manifesto gravado, não o pacote.

## Decisão

1. **npm global é um canal documentado**
   ([install.md](../install.md#install-globally-with-npm)): `npm install --global
   canonkit`, depois `canonkit install`. É o mesmo tarball do registro, com a mesma
   provenance e a mesma versão. O guia explica como atualizar (atualizar o pacote
   não muda nada instalado até rodar `canonkit install` de novo), como desinstalar
   (`canonkit uninstall` antes de remover o pacote) e como ver qual versão roda
   (`canonkit --version`).
2. **Homebrew, WinGet e script avulso não são oferecidos agora.** Cada um fica
   registrado abaixo com o motivo e o gatilho para reabrir.
3. **As mensagens da CLI continuam dizendo `npx canonkit ...`.** O guia diz que
   valem igual com `canonkit`. Reescrevê-las conforme o canal detectado fica fora
   desta decisão.

## Alternativas avaliadas

Critérios do item do backlog: mesma CLI; mesmo caminho de versão e atualização;
requisitos de plataforma e runtime; custo de manter um manifesto por release.

- **Homebrew (tap próprio ou homebrew-core).** Viável e alinhado à CLI: uma fórmula
  Node depende de `node` e instala o mesmo tarball do npm com o helper de npm do
  Homebrew (o nome dele variou entre versões, então conferir no `brew` atual antes de
  escrever a fórmula). Custo: atualizar a URL e o sha256 a cada release (um job a
  mais no `release.yml`, com token de outro repositório, no caso de um tap) e cobrir
  só macOS e Linux. O homebrew-core exige presença pública independente do Homebrew e
  pode recusar por risco; não achei um limite de popularidade atual para pacotes npm.
  **Adiado**: não há pedido de usuário, e quem tem Homebrew tem Node.
- **WinGet.** Não serve como embrulho do npm: o manifesto aponta para um instalador
  (`msi`, `msix`, `exe`, `zip`, `portable` e afins), e nenhum tipo instala um pacote
  npm. Seria preciso um executável com o Node embutido, um segundo artefato de build
  por release, com assinatura e teste próprios. As Single Executable Applications do
  Node ainda aparecem como "1.1 – Active development", e o mecanismo mudou entre a 24
  e a 26. Isso divergiria do runtime que o CI testa (Node 22 e 24 com `node`
  instalado). **Adiado.**
- **Script de instalação avulso (`curl ... | sh` / `irm ... | iex`).** Não acrescenta
  nada que o npm já não faça (ainda precisaria de Node 22+ e chamaria o npm) e cria
  um ponto de confiança novo: um script servido fora do registro, sem a provenance do
  npm, executado antes de o usuário ver o que ele faz. Contradiz a linha do guia de
  instalação: um instalador que roda antes de você confiar no repositório não deve
  pedir mais confiança do que o mínimo. **Rejeitado enquanto exigir Node**.
  `scripts/install.sh` e `install.ps1` continuam como wrappers para quem já tem o
  clone.

## Consequências aceitas

- Quem usa os dois canais pode rodar versões diferentes. `npx canonkit` pode
  resolver outra cópia que não a global. O guia manda escolher um canal.
- Atualizar o pacote global não atualiza o que já está instalado. O guia pede para
  rodar `canonkit install` de novo.
- Usuários de Windows sem Node continuam sem caminho de instalação.

## Revisitar quando

- Usuários pedirem Homebrew, ou o canonkit passar a ter usuários que não usam Node
  no dia a dia: começar por um tap próprio, com o bump automatizado no
  `release.yml` (Pipe) e revisão do Gard sobre o token.
- O canonkit passar a ser distribuído como executável único (SEA estável na linha
  LTS que o CI testa): então WinGet e um script avulso sem Node passam a fazer
  sentido, nessa ordem.
- A CLI passar a detectar o canal de instalação: então as mensagens podem trocar
  `npx canonkit` pelo comando certo.

## Fontes (consultadas em 2026-11-28)

- Homebrew: [Node for Formula Authors](https://docs.brew.sh/Node-for-Formula-Authors),
  [Acceptable Formulae](https://docs.brew.sh/Acceptable-Formulae),
  [Package Acceptance Policy](https://docs.brew.sh/Package-Acceptance-Policy).
- WinGet: [Manifest](https://learn.microsoft.com/windows/package-manager/package/manifest),
  [Windows Package Manager 1.4 (zip)](https://devblogs.microsoft.com/commandline/windows-package-manager-1-4/).
- Node: [Single executable applications (v26)](https://nodejs.org/download/release/latest/docs/api/single-executable-applications.html),
  [v24](https://nodejs.org/download/release/latest-v24.x/docs/api/single-executable-applications.html).
