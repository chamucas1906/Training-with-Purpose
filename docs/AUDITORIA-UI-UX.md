# Auditoria UI/UX — RC·HPPA (protótipo)

**Data:** 2026-11-30 (Europe/Lisbon) · **Âmbito:** app React/Vite, 8 ecrãs de topo percorridos em runtime (Dashboard, Clientes, Avaliações, Motor de Testes, Evolução, Relatórios, Exercícios, Definições) + leitura de `App.tsx`, `index.css`, `tailwind.config.js`, `components/ui.tsx`, `Clientes.tsx`, `Avaliacoes.tsx`.
**Confiança:** 🟢 Alta (código + DOM real). **Estágio assumido:** dev handoff · **WCAG:** AA.
**Método:** instruções das skills `design-auditor`, `fixing-accessibility` e `make-interfaces-feel-better` aplicadas ao código e a medições no DOM (nomes acessíveis, tamanhos de texto, contraste calculado, alvos, headings).

## Skills usadas e não usadas

| Skill | Uso nesta auditoria |
|---|---|
| design-auditor | Estrutura, severidades e pontuação do relatório. |
| fixing-accessibility | Nomes acessíveis, teclado, foco/diálogos, anúncios. |
| make-interfaces-feel-better | Detalhes de superfície, tipografia, animação, hit areas. |
| dark-pattern-audit | **Não executada:** só pode ser invocada pelo utilizador (`/dark-pattern-audit`). Nos ecrãs vistos não há padrões enganosos evidentes (ferramenta interna, sem checkout, consentimentos ou urgência). Não pontuado. |
| Restantes (algorithmic-art, canvas-design, p5js, shader-dev, remotion-best-practices, wiggle, css-animation, animate, brandkit, format-storybook, extract-design-md, taste-design, design-taste-frontend, impeccable, mobile-app-design, user-research-cookiy, product-position, copywriting, web-perf, color-expert, design-tokens, work-with-design-systems, ux-journey-architect, ux-writing, information-architecture-and-navigation, search-ux, content-strategy, design-brief, design-debt-audit, design-impact-reporting, design-system-governance, interfaces-that-feel, fixing-accessibility) | Não carregadas integralmente: são geradoras ou de outro âmbito. Os pontos relevantes (cor/contraste, tokens, navegação, microcopy) foram cobertos pelas categorias do design-auditor. Podem ser corridas depois, uma a uma, sobre um ecrã concreto. |

## Pontuações

```
Overall        100 − (2 × 🚫 12) − (4 × 🔴 8) − (8 × 🟡 4) − (3 × 🟢 1) = 9/100
Accessibility  100 − (2 × 🚫 12) − (2 × 🔴 8) − (6 × 🟡 4)            = 36/100  ⚠️ falhas de conformidade
```

A fórmula é dura e conta cada **causa raiz** uma vez. A nota baixa vem de poucos problemas sistémicos (rótulos, teclado, diálogos, responsivo). Resolvidos os 6 itens da "Ordem de correção", a nota sobe de forma substancial. A identidade visual é forte e não pesa na nota.

## 🚫 Blockers (violam WCAG AA)

1. **Campos de formulário sem rótulo programático** (WCAG 1.3.1 / 4.1.2). O componente `L` (`src/components/ui.tsx`) renderiza `<label>` sem `htmlFor`, e os `input`/`select` não têm `id`. Medido: 3 campos em Clientes, 1 em Avaliações, 2 em Motor, 3 em Evolução, 4 em Exercícios. O campo de pesquisa (`Clientes.tsx:39`) só tem placeholder.
   Correção: `useId()` num wrapper `Field` que liga `label htmlFor` ↔ `id`, ou `aria-label` nos filtros.
2. **Linhas de tabela e cartões clicáveis sem teclado** (WCAG 2.1.1). `Clientes.tsx:52`, `Avaliacoes.tsx:35` (`<tr onClick>`) e cartões kanban `Clientes.tsx:125` (`<div onClick>`) não são focáveis nem ativáveis por Tab/Enter.
   Correção: `<button>`/`<a>` no nome do cliente, ou `role="button" tabIndex={0}` + `onKeyDown` Enter/Espaço.

## 🔴 Críticos

3. **Modal e Drawer sem semântica de diálogo** (`ui.tsx`): sem `role="dialog"`, `aria-modal`, `aria-labelledby`; sem foco ao abrir, sem prender o foco e sem o devolver ao gatilho. Escape e clique no fundo já funcionam.
   Correção: atributos de diálogo, foco no primeiro campo, `inert` no resto da página, restaurar foco ao fechar (ou `<dialog>` nativo com `showModal()`).
4. **Indicador de foco dos campos fraco:** `.field { outline-none }` + borda dourada `#C9A961` sobre branco = **2,25:1** (mínimo 3:1, WCAG 1.4.11/2.4.11), calculado por luminância.
   Correção: `.field:focus-visible { outline: 2px solid #8A6A1F; outline-offset: 1px }` (o `goldink` já existe, 5:1) e `:focus-visible` em `.btn`/`.chip`.
5. **Controlos só visíveis em hover:** setas ← → do kanban (`Clientes.tsx:131`, `opacity-0 group-hover:opacity-100`) ficam invisíveis ao teclado.
   Correção: `group-focus-within:opacity-100` ou mostrar sempre.
6. **Sem layout responsivo:** `body { min-width: 1280px }`, nenhum prefixo `sm:/md:/lg:`, sidebar fixa de 240px. Em tablet há scroll horizontal, o que importa para avaliações em sala.
   Correção: sidebar colapsável abaixo de ~1024px, remover `min-width`, tabelas com scroll interno.
7. **Texto abaixo de 12px:** 93 ocorrências de `text-[11px]`/`text-[11.5px]` (labels, chips, botões, tabelas), 50 a 143 nós por ecrã com fonte < 12px, eixos de gráficos a 10–10,5px. O contraste está bom, o tamanho é que é pequeno.
   Correção: subir `.label`, `.btn`, `.chip` para 12–13px e eixos para 11–12px.

## 🟡 Avisos

- **Navegação por estado, sem URL:** Voltar do browser sai da app, sem deep links nem refresh no mesmo ecrã. Falta também `aria-current="page"` no item ativo da sidebar (`App.tsx`).
- **Toasts sem anúncio:** sem `role="status"`/`aria-live="polite"`.
- **Alvos pequenos:** 34 controlos < 24px no Motor de Testes e 2 em Exercícios (AA 2.5.8).
- **Estado dos toggles não exposto:** `Seg`, `TriToggle`, `chip` sem `aria-pressed`/`role="radiogroup"`.
- **Gráficos sem alternativa:** 7 SVG em Evolução sem `aria-label`/`<title>`; dois rótulos a 10px com 2,3:1 ("Perímetro da cintura/coxa").
- **Movimento:** só `.demo-peak` respeita `prefers-reduced-motion`; `fade-in` (páginas, modais, toasts) e `grow` não.
- **Dicas só por `title`:** 58 usos, sem equivalente em teclado/toque.
- **Headings:** Relatórios tem 2 `h1`; Clientes, Avaliações, Motor e Exercícios não têm `h2`.

## 🟢 Dicas

- `.btn` sem feedback de clique: `active:scale-[0.96]` + `transition-transform`.
- `transition-all` em 2 sítios: trocar por propriedades explícitas.
- Números dinâmicos (métricas do dashboard): confirmar `tabular-nums` (não verificado).

## ✅ O que funciona bem

- Identidade forte e consistente: paleta navy/ouro/osso, Oswald + Inter + JetBrains Mono, raio 0 e numeração 01–07.
- Tokens semânticos (`navy/off/slate/goldink`) com tema claro e sidebar escura; `goldink` ajustado para 5:1.
- Contraste de texto verificado por cálculo: 0 falhas em 7 dos 8 ecrãs.
- Base semântica boa: `lang="pt-PT"`, um `h1` por ecrã, `aria-label` nos fechar, Escape fecha modais, estados vazios desenhados (`Empty`), indicador de gravação, sem imagens sem `alt`.
- Hierarquia do Dashboard clara e ações primárias (ouro) distintas das secundárias.

## Ordem de correção recomendada

1. `Field` com `useId` (Blocker 1).
2. Linhas/cartões clicáveis com botão/link real (Blocker 2).
3. `:focus-visible` com `goldink` em `.field/.btn/.chip` + setas do kanban acessíveis.
4. Modal/Drawer com `role=dialog` e gestão de foco.
5. `aria-live` nos toasts, `aria-current` na sidebar, `aria-pressed` nos toggles.
6. Tamanhos mínimos 12–13px e remover `min-width: 1280px`.

## Correções aplicadas (2026-11-30)

- **Blocker 1 resolvido:** `L` em `src/components/ui.tsx` liga-se sozinho ao campo seguinte (`htmlFor`/`id`, ou `role="group"` + `aria-labelledby` para grupos de botões), o que cobre os 58 usos. Os 13 filtros e pesquisas sem `<L>` ganharam `aria-label` (Clientes, Avaliações, Motor, Evolução, Exercícios). Medido no browser: 0 campos sem nome nos 8 ecrãs e no modal "Novo cliente".
- **Blocker 2 resolvido:** nome do cliente em `<button>` nas tabelas de Clientes e Avaliações (o Enter borbulha para o `onClick` da linha) e nos cartões do kanban. Testado: Enter na primeira linha abriu o perfil do cliente.
- **Crítico 5 resolvido:** setas do kanban com `aria-label` e visíveis em `group-focus-within`.
- `tsc --noEmit` sem erros.
- **Segunda ronda (2026-11-30), verificada no browser:**
  - **Crítico 3:** `Modal`/`Drawer` com `role="dialog"`, `aria-modal`, `aria-labelledby`, foco para dentro ao abrir, Tab preso e foco devolvido ao gatilho (testado com Escape).
  - **Crítico 4:** `:focus-visible` global em `goldink` (medido `rgb(138,106,31)`, 5:1) e `.field:focus-visible`.
  - **Crítico 6:** `min-width: 1280px` removido; sidebar colapsável abaixo de 1024px com cabeçalho e botão de menu; a 820px sem scroll horizontal da página.
  - **Crítico 7:** texto < 12px passou a 0 em todos os ecrãs (incluindo o 8,5px do Motor e os eixos dos gráficos).
  - **Avisos:** `aria-live` nos toasts, `aria-current` + `aria-label` na navegação, `aria-pressed` em `Seg`/`TriToggle`, `accessibilityLayer` nos 3 gráficos, `prefers-reduced-motion` para `fade-in`/`grow`/transições, 1 `h1` por ecrã, alvos ≥ 24px em Avaliações e Motor.
  - **Dicas:** `.btn:active` com `scale(0.96)`, `transition-all` removido, `tabular-nums`, `text-wrap: balance/pretty`, destaque da linha em `:focus-within`.
- **Por fazer:** 34 alvos pequenos nos controlos de ordenação do Motor e 2 em Exercícios; `title` como única dica (58); `aria-pressed` nos `chip` das páginas; abaixo de ~820px as grelhas de várias colunas (ex. Motor) ainda não reorganizam; rótulos de `Execucao` e do fluxo de avaliação não abertos um a um.

## Não verificado

- Percurso por teclado real (Tab) e leitor de ecrã: conclusões vêm do código e do DOM.
- `AvaliacaoFlow`, `Execucao`, `ClientePerfil` e modais abertos: só lidos em código nos pontos citados.
- Vista mobile/tablet renderizada: `min-width` e ausência de breakpoints confirmados no código.
- As capturas apanharam o `fade-in` a meio, por isso o contraste foi medido por cálculo e não pelas imagens.
