# Catálogo de Agent Skills e ferramentas para desenvolvimento de software

Referência organizada a partir das recomendações anteriores para Codex, Claude Code e outros agentes de programação.

**Critério de seleção:** autoridade da fonte, utilidade prática, especialização técnica e complementaridade. A prioridade é uma avaliação qualitativa, não um benchmark. Os links e comandos abaixo foram compilados da resposta anterior; não foram revalidados nem executados nesta compilação.

## 1. Google

| Skill ou coleção | Finalidade | Prioridade | Link |
|---|---|---|---|
| Modern Web Guidance | APIs modernas, compatibilidade e modernização da web | Essencial | [GitHub](https://github.com/GoogleChrome/modern-web-guidance) |
| Chrome DevTools MCP | Debugging, rede, inspeção e performance no navegador | Essencial para web | [GitHub](https://github.com/ChromeDevTools/chrome-devtools-mcp) |
| Stitch Skills | Design, interfaces e design systems | Alta | [GitHub](https://github.com/google-labs-code/stitch-skills) |
| Google Agent Skills | Conhecimento sobre tecnologias e serviços Google | Conforme a stack | [GitHub](https://github.com/google/skills) |
| Firebase Agent Skills | Firebase, Auth, Firestore e hosting | Conforme a stack | [GitHub](https://github.com/firebase/agent-skills) |
| A2UI | Interfaces dinâmicas geradas por agentes de IA | Projetos com IA | [GitHub](https://github.com/a2ui-project/a2ui) |

### Instalação e descoberta

```bash
npx modern-web-guidance@latest install
npx skills add a2ui-project/a2ui
npx skills add google/skills --list
npx skills add google-labs-code/stitch-skills --list
npx skills add firebase/agent-skills --list
```

Scanner de padrões legados do Modern Web Guidance:

```bash
npx modern-web-guidance@latest legacy-scan .
```

## 2. Skills oficiais de outras empresas

### Frontend, design e acessibilidade

| Skill ou coleção | Mantenedor | Finalidade | Prioridade | Link |
|---|---|---|---|---|
| React Best Practices | Vercel | Performance e renderização React/Next.js | Essencial | [GitHub](https://github.com/vercel-labs/agent-skills) |
| Composition Patterns | Vercel | Arquitetura e composição de componentes React | Alta | [GitHub](https://github.com/vercel-labs/agent-skills) |
| Web Design Guidelines | Vercel | UX, acessibilidade e auditoria de interfaces | Essencial | [GitHub](https://github.com/vercel-labs/web-interface-guidelines) |
| Frontend Design | Anthropic | Design visual e interfaces menos genéricas | Essencial | [GitHub](https://github.com/anthropics/skills/tree/main/skills/frontend-design) |

```bash
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices
npx skills add vercel-labs/agent-skills --skill vercel-composition-patterns
npx skills add vercel-labs/agent-skills --skill web-design-guidelines
npx skills add anthropics/skills --skill frontend-design
```

### Backend e banco de dados

| Skill ou coleção | Mantenedor | Finalidade | Prioridade | Link |
|---|---|---|---|---|
| PostgreSQL Best Practices | Microsoft | Arquitetura, queries e otimização PostgreSQL | Essencial para PostgreSQL | [GitHub](https://github.com/microsoft/postgres-skills) |
| Supabase Postgres Best Practices | Supabase | Índices, RLS, migrations, concorrência e performance | Essencial para Supabase | [GitHub](https://github.com/supabase/agent-skills) |
| NestJS Agent Skills | NestJS | Boas práticas e APIs do framework | Alta | [GitHub](https://github.com/nestjs/agent-skills) |

```bash
npx skills add microsoft/postgres-skills --skill postgresql-best-practices --full-depth
npx skills add supabase/agent-skills --skill supabase-postgres-best-practices
npx @nestjs/skills@latest add
```

### Segurança

| Skill | Mantenedor | Finalidade | Prioridade | Link |
|---|---|---|---|---|
| Security Audit | Cloudflare | Auditoria de vulnerabilidades | Essencial | [GitHub](https://github.com/cloudflare/security-audit-skill) |
| Security Best Practices | OpenAI | Revisão de segurança por linguagem e framework | Alta | [GitHub](https://github.com/openai/skills/tree/main/skills/.curated/security-best-practices) |

```bash
npx skills add cloudflare/security-audit-skill --skill security-audit
```

### Testes, automação e descoberta

| Skill ou ferramenta | Mantenedor | Finalidade | Prioridade | Link |
|---|---|---|---|---|
| Playwright CLI | Microsoft | Automação de navegador e testes funcionais | Essencial para web | [GitHub](https://github.com/microsoft/playwright-cli) |
| Agent Browser | Vercel | Navegação e automação de navegador para agentes | Alta | [GitHub](https://github.com/vercel-labs/agent-browser) |
| Find Skills | Vercel | Descoberta de skills pelos agentes | Alta | [GitHub](https://github.com/vercel-labs/skills/tree/main/skills/find-skills) |
| JetBrains Skills | JetBrains | Coleção curada de skills | Alta | [GitHub](https://github.com/JetBrains/skills) |

```bash
npm install -g @playwright/cli@latest
playwright-cli install --skills
```

## 3. Skills e ferramentas da comunidade

| Skill ou coleção | Finalidade | Nota qualitativa anterior | Link |
|---|---|---|---|
| Web Quality Skills — Addy Osmani | Lighthouse, SEO, WCAG e Core Web Vitals | 10/10 | [GitHub](https://github.com/addyosmani/web-quality-skills) |
| Agent Skills — Addy Osmani | Engenharia de software orientada à produção | 9,5/10 | [GitHub](https://github.com/addyosmani/agent-skills) |
| Superpowers | TDD, debugging, planejamento e revisão | 9,5/10 | [GitHub](https://github.com/obra/superpowers) |
| Impeccable | Qualidade visual e refinamento de interfaces | 9/10 | [GitHub](https://github.com/pbakaus/impeccable) |
| UI/UX Pro Max | Design systems e decisões de UI/UX | 9/10 | [GitHub](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) |
| Matt Pocock Skills | Arquitetura, qualidade de código e TDD | 9/10 | [GitHub](https://github.com/mattpocock/skills) |
| Graphify | Grafos de conhecimento e compreensão de codebases | 9/10 | [GitHub](https://github.com/Graphify-Labs/graphify) |
| Andrej Karpathy Skills | Simplicidade, precisão e controle de escopo | 8,5/10 | [GitHub](https://github.com/multica-ai/andrej-karpathy-skills) |
| Emil Kowalski Skills | Animações, transições e microinterações | 8,5/10 | [GitHub](https://github.com/emilkowalski/skills) |

A coleção Andrej Karpathy Skills é comunitária; o nome não implica manutenção ou endosso pessoal de Karpathy.

```bash
npx skills add addyosmani/web-quality-skills
npx skills add addyosmani/agent-skills
```

Para as demais coleções, consulte o README e o método de instalação indicado no repositório. Nem toda ferramenta é uma skill instalável pelo Skills CLI; algumas são frameworks de workflow, plugins, servidores MCP ou CLIs.

## 4. Checklist de seleção inicial (must-have)

Marcadas as duas que já foram mencionadas como instaladas.

- [x] [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance)
- [x] [A2UI](https://github.com/a2ui-project/a2ui) — quando houver interfaces generativas
- [ ] [React Best Practices](https://github.com/vercel-labs/agent-skills)
- [ ] [Composition Patterns](https://github.com/vercel-labs/agent-skills)
- [ ] [Frontend Design](https://github.com/anthropics/skills/tree/main/skills/frontend-design)
- [ ] [Web Design Guidelines](https://github.com/vercel-labs/web-interface-guidelines)
- [ ] [Web Quality Skills](https://github.com/addyosmani/web-quality-skills)
- [ ] [PostgreSQL Best Practices](https://github.com/microsoft/postgres-skills)
- [ ] [Supabase Postgres Best Practices](https://github.com/supabase/agent-skills)
- [ ] [Security Audit](https://github.com/cloudflare/security-audit-skill)
- [ ] [NestJS Skills](https://github.com/nestjs/agent-skills)
- [ ] [Playwright CLI](https://github.com/microsoft/playwright-cli)

## 5. Catálogos e fontes para descoberta

| Catálogo | Finalidade | Link |
|---|---|---|
| Skills.sh | Descoberta e ranking de instalações | [Site](https://skills.sh/) |
| Skill Leaderboard | Popularidade e crescimento | [Site](https://www.skillleaderboard.com/) |
| Vercel Skills CLI | Instalador e gerenciador de skills | [GitHub](https://github.com/vercel-labs/skills) |
| Google Skills | Coleção oficial Google | [GitHub](https://github.com/google/skills) |
| Anthropic Skills | Coleção oficial Anthropic | [GitHub](https://github.com/anthropics/skills) |
| OpenAI Skills | Catálogo de skills para Codex | [GitHub](https://github.com/openai/skills) |
| Vercel Agent Skills | Engenharia frontend e web | [GitHub](https://github.com/vercel-labs/agent-skills) |
| JetBrains Skills | Curadoria de skills | [GitHub](https://github.com/JetBrains/skills) |

## 6. Gerenciamento com Skills CLI

Instalar globalmente para Codex e Claude Code:

```bash
npx skills add anthropics/skills --skill frontend-design -g -a codex claude-code
```

Listar skills disponíveis em uma coleção antes de instalar:

```bash
npx skills add <owner/repository> --list
```

Listar instalações e gerenciar atualizações:

```bash
npx skills list
npx skills list -g
npx skills check
npx skills update
```

Descobrir skills por assunto:

```bash
npx skills find
npx skills find kubernetes
npx skills find spring-boot
npx skills find docker
npx skills find accessibility
```

## 7. Complementaridade com CanonKit

| Categoria | Exemplos | Estratégia |
|---|---|---|
| Conhecimento especializado | Modern Web Guidance, React Best Practices, NestJS, PostgreSQL | Combinar conforme a stack |
| Capacidade operacional | Playwright, Chrome DevTools MCP, Agent Browser, Graphify | Usar quando complementar |
| Design e auditoria | Frontend Design, Stitch, Web Quality Skills, Impeccable | Selecionar por necessidade e evitar redundância |
| Metodologia de trabalho | CanonKit, Superpowers, Addy Osmani Agent Skills, Matt Pocock Skills | Avaliar conflito com planejamento, revisão, TDD e governança existentes |

### Fluxo de referência

1. Requisitos e especificação: CanonKit + OpenSpec ([GitHub](https://github.com/Fission-AI/OpenSpec)).
2. Design: Frontend Design e Stitch.
3. Implementação: React Best Practices, Composition Patterns e Modern Web Guidance.
4. Backend: NestJS e PostgreSQL/Supabase, conforme a stack.
5. Segurança: Cloudflare Security Audit e OpenAI Security Best Practices.
6. Testes: Playwright e Chrome DevTools.
7. Qualidade: Web Quality Skills e Web Design Guidelines.
8. Governança e entrega: CanonKit, Graphify e CI/CD.

### Possível evolução do CanonKit

- Catálogo curado de skills por tecnologia e tipo de projeto.
- Detecção de stack no `canonkit init`.
- Sugestão e instalação opcionais, com consentimento explícito.
- Controle de versões, procedência e integridade.
- Detecção de duplicidade e conflitos metodológicos.
- Separação entre skills de conhecimento, ferramentas operacionais e metodologias.

## 8. Cuidados antes de instalar

- Leia o `SKILL.md`, scripts e dependências; skills de terceiros podem conter instruções ou código não confiáveis.
- Verifique procedência, manutenção, permissões e versões antes de instalação global.
- Prefira instalação por projeto quando o conhecimento for específico da stack.
- Evite múltiplas skills metodológicas com instruções conflitantes.
- Considere o custo de contexto e a sobreposição entre skills de PostgreSQL, design, performance ou segurança.
- Consulte o README atual para confirmar os comandos e os nomes das skills antes de executá-los.
