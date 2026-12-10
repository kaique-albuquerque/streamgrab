# Electron Custom Select Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir os `<select>` nativos do Electron por um dropdown customizado elegante (progressive enhancement), sem mudar a lógica dos painéis.

**Architecture:** `enhanceSelect(select)` envolve o select nativo (fonte da verdade, visualmente oculto) com botão + lista customizados; seleção escreve no select e dispara `change`. Opções dinâmicas via `MutationObserver`. CSS em arquivo próprio usando as variáveis de tema existentes.

**Tech Stack:** Electron 37 (renderer ESM), CSS com variáveis `--panel/--line/--accent/--shadow`, node:test com DOM fake.

**Spec:** `docs/superpowers/specs/2026-12-10-electron-select-design.md`

## Global Constraints

- Arquivos ≤150 linhas (regra do projeto, `scripts/analyze-large-files.mjs`).
- Sem dependência nova; CSP atual (`script-src 'self'`) intacta; ícones SVG inline.
- O `<select>` nativo continua no DOM e continua sendo a fonte da verdade.
- Temas claro/escuro só via variáveis CSS existentes.

## Review Focus

- Select dentro de `<template>` clonado (abas de vídeo): enhancement por clone, sem duplicar listeners.
- Select com opções dinâmicas (modelos/faixas): lista customizada acompanha via MutationObserver.
- Troca de idioma: botão customizado ressincroniza o rótulo a partir da option selecionada.
- Teclado: setas/Enter/Esc/Tab funcionam; foco volta ao botão ao fechar.
- Select desabilitado (`disabled`): botão customizado reflete o estado e não abre.

---

### Task 1: Componente custom-select + CSS

**Files:**
- Create: `electron/renderer/custom-select.js`
- Create: `electron/styles-select.css`
- Modify: `electron/index.html` (link do CSS)
- Test: `tests/unit/custom-select.test.js`

**Interfaces:**
- Produces: `enhanceSelect(select, doc?)` → `{ button, list, sync(), destroy() }`; `enhanceAllSelects(root?)` → lista de handles. Marca o select com `data-enhanced="1"` (idempotente).

- [ ] **Step 1: Write the failing test** — DOM fake mínimo: select com 3 options; assertar botão criado com rótulo da selecionada, lista com 3 itens, clique no item 2 atualiza `select.value` e dispara `change`, re-enhance é no-op.
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement** — `custom-select.js` (criação do DOM, abertura/fechamento, seleção, teclado, clique-fora, MutationObserver nas options, sync de disabled/rótulo) + `styles-select.css` (botão pill, lista flutuante com blur/sombra/animação, item selecionado com check, scroll).
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit**

### Task 2: Ligar em todos os selects + ressync no idioma

**Files:**
- Modify: `electron/renderer.js` (enhanceAllSelects após loadTemplates)
- Modify: `electron/renderer/video-tabs/tab-lifecycle.js` (enhance no clone da aba)
- Modify: `electron/renderer/i18n/dom.js` (após applyI18n, ressincronizar botões)
- Test: `tests/unit/custom-select.test.js` (caso template/clone + ressync)

- [ ] **Step 1: Write the failing test** — clone de template com select: enhance funciona no clone; troca de idioma atualiza o rótulo do botão.
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement** — chamadas nos pontos acima; `sync()` chamado em `applyI18n`.
- [ ] **Step 4: Run test to verify it passes** + suíte completa verde
- [ ] **Step 5: Commit**

### Task 3: Verificação final

- [ ] `npm run test:unit` verde; `npm run lint` 0 errors; relatório ≤150 linhas limpo.
- [ ] Teste manual no Electron (temas claro/escuro, pt/en/es, teclado) — pendente de display nesta sessão; deixar instrução ao usuário.
