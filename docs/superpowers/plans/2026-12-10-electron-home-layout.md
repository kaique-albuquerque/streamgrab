# Electron Home Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reformular o layout da página inicial (view Vídeos/aba) para um fluxo guiado em 3 etapas, sem mudar funcionalidade.

**Architecture:** Templates reorganizados (stepper + boas-vindas com GIF + formulário com URL em destaque + CTA + log recolhido), CSS novo em `styles-home.css`, mapeamento dos estados antigos de steps para o stepper de 3 etapas preservando a API `setActiveStep`/`markAllPreviousAsDone`.

**Tech Stack:** Electron 37 (renderer ESM), templates HTML com includes, i18n próprio (pt/en/es), node:test.

**Spec:** `docs/superpowers/specs/2026-12-10-electron-home-layout-design.md`

## Global Constraints

- Arquivos ≤150 linhas; sem dependência nova; CSP intacta.
- Mesmos campos/eventos/handlers — só layout e ordem visual.
- Tutorial novo fora de escopo; GIFs atuais reutilizados.
- i18n: toda string nova nos 3 dicionários (paridade validada por teste).

## Review Focus

- Aba clonada de `<template>`: stepper/boas-vindas com estado independente por aba.
- `setActiveStep('ffmpeg'|'url'|'variant'|'file'|'dir'|'download')` continua funcionando (mapeia para 1/2/3).
- Boas-vindas some ao digitar URL ou analisar; volta nunca (por aba).
- Log recolhido continua recebendo appendLog normalmente (details fechado não quebra).
- Testes existentes que buscam a sidebar antiga são ajustados de seletor, não de comportamento.

---

### Task 1: Templates + CSS do novo layout

**Files:**
- Modify: `electron/index.html` (topbar sem ASCII)
- Modify: `electron/templates/tab.html` (ordem: stepper, boas-vindas, form, qualities, metadata, tracks, progress)
- Create: `electron/templates/tab/stepper.html`, `electron/templates/tab/welcome.html`
- Delete: `electron/templates/tab/sidebar.html`
- Modify: `electron/templates/tab/form-card.html` (URL destaque, ações)
- Modify: `electron/templates/tab/progress.html` (CTA + log em details)
- Modify: `electron/templates/tab/qualities.html` (começa oculto)
- Create: `electron/styles-home.css`
- Modify: `electron/index.html` (link CSS)
- Test: `tests/unit/home-layout-templates.test.js`

**Interfaces:**
- Produces: campos `data-field="welcome"`, `data-stepper="1|2|3"`, `data-field="logDetails"`; mantém todos os `data-field`/`data-action` existentes.

- [ ] **Step 1: Write the failing test** — templates contêm stepper/welcome/logDetails, não contêm sidebar/ASCII; form mantém data-actions analyze/preview/download/enqueue/cancel.
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement** — templates + CSS (stepper, welcome, CTA, details).
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit**

### Task 2: Lógica — stepper, boas-vindas e coleta de campos

**Files:**
- Modify: `electron/renderer/video-tab-dom.js` (collectTabFields: stepper, welcome)
- Modify: `electron/renderer/shared/progress.js` (mapeamento 6→3 etapas)
- Modify: `electron/renderer/video-tabs/tab-lifecycle.js` (welcome inicial)
- Modify: `electron/renderer/video-tabs/tab-events.js` (ocultar welcome ao digitar/analisar)
- Test: `tests/unit/home-layout-logic.test.js`

**Interfaces:**
- Consumes: campos da Task 1.
- Produces: `STEP_TO_STAGE = { ffmpeg:1, url:1, variant:2, file:2, dir:2, download:3 }`; `syncWelcome(state)` (visível só sem URL e sem análise).

- [ ] **Step 1: Write the failing test** — mapeamento de etapas; welcome visível com aba vazia e oculto com URL.
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit**

### Task 3: i18n das novas strings + limpeza

**Files:**
- Modify: `electron/renderer/i18n/locales/{pt,en,es}/shell.js` (home.*)
- Modify: `electron/renderer/i18n/locales/{pt,en,es}/video.js` (remover steps.* da sidebar)
- Test: `tests/unit/i18n-core.test.js` (paridade — já existe), `tests/unit/i18n-templates.test.js` (já existe)

- [ ] **Step 1: Run i18n tests to verify they fail** (chaves novas faltando)
- [ ] **Step 2: Implement** — adicionar `home.welcomeTitle`, `home.welcomeText`, `home.howToGetUrl`, `home.step1/2/3`, `home.technicalDetails`, `app.tagline`; remover `steps.*`.
- [ ] **Step 3: Run tests to verify they pass**
- [ ] **Step 4: Commit**

### Task 4: Verificação final

- [ ] `npm run test:unit` verde; `npm run lint` 0 errors; relatório ≤150 limpo.
- [ ] Ajustar testes existentes que referenciavam a sidebar (seletores).
- [ ] Teste manual no Electron (pendente de display nesta sessão).
