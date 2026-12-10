# Electron Tools Tabs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Separar a view Transcrever em sub-guias (Transcrever · Traduzir · Converter) e permitir conversão MP4↔MKV nos dois sentidos.

**Architecture:** Pills de sub-guias no topo da view com painéis `<section>` independentes (só a ativa visível), reutilizando os painéis JS existentes; `convertToMkv` generalizado com `targetContainer` (`mkv|mp4`, default `mkv`).

**Tech Stack:** Electron 37 (renderer ESM), templates HTML, i18n próprio, node:test.

**Spec:** `docs/superpowers/specs/2026-12-10-electron-tools-tabs-design.md`

## Global Constraints

- Arquivos ≤150 linhas; sem dependência nova; CSP intacta.
- Menu principal continua com 6 itens; painéis/jobs/modelos não mudam de lógica.
- Conversão continua remux (`-c copy`), nunca sobrescreve o original.
- i18n: toda string nova nos 3 dicionários.

## Review Focus

- Painel inativo não perde eventos de progresso (handlers continuam registrados; só o refresh inicial é sob demanda).
- Sub-guia ativa persiste em localStorage com leitura defensiva (try/catch).
- Conversão para o mesmo contêiner da entrada retorna sem rodar FFmpeg (`alreadyInTarget`).
- Payload antigo sem `targetContainer` continua válido (default `mkv`).
- Testes existentes de convert/transcribe continuam verdes (compatibilidade).

---

### Task 1: Conversão bidirecional no core (`targetContainer`)

**Files:**
- Modify: `src/convert/index.js` (parâmetro `targetContainer`, guarda simétrica, alias `convertVideo`)
- Test: `tests/unit/convert-target-container.test.js`

**Interfaces:**
- Produces: `convertToMkv({ inputPath, targetContainer = 'mkv', ... })` → `{ outputPath, size, durationMs, alreadyInTarget, alreadyMkv }` (`alreadyMkv` = alias de `alreadyInTarget` quando alvo é mkv).

- [ ] **Step 1: Write the failing test** — alvo mp4 gera `.mp4`; entrada já no alvo retorna sem chamar `run`; alvo inválido cai para `mkv`.
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement** — normalizar alvo (`mp4|mkv`, default `mkv`), saída `<base>.<alvo>`, guarda por extensão.
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit**

### Task 2: Payload IPC + handler + painel de conversão

**Files:**
- Modify: `electron/security-payloads-convert.js` (valida `targetContainer`)
- Modify: `electron/ipc/convert-handlers.js` (repassa alvo)
- Modify: `electron/renderer/panel-convert.js` (lê direção do select)
- Test: `tests/unit/convert-payload-target.test.js`

**Interfaces:**
- Consumes: `targetContainer` da Task 1.
- Produces: payload limpo `{ inputPath, targetContainer }`.

- [ ] **Step 1: Write the failing test** — `mp4` aceito; inválido → default `mkv`; ausente → `mkv`.
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit**

### Task 3: Sub-guias na view (template + controller + CSS + i18n)

**Files:**
- Modify: `electron/templates/transcribe.html` (pills + 3 seções)
- Modify: `electron/renderer/panel-transcribe/controller.js` (alternância + persistência)
- Modify: `electron/styles-transcribe.css` (pills)
- Modify: `electron/renderer/i18n/locales/{pt,en,es}/transcribe.js` (`tools.*`, `convert.direction/toMkv/toMp4`)
- Test: `tests/unit/tools-tabs.test.js`

**Interfaces:**
- Consumes: painéis existentes (`createConvertPanel`, `createTranslatePanel`, modelos/jobs).
- Produces: `switchToolTab(name)`; seções `tool-panel-transcribe|translate|convert`; botões `data-tool-tab`.

- [ ] **Step 1: Write the failing test** — template tem as 3 sub-guias e seções; controller alterna visibilidade/aria; localStorage lembrado.
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit**

### Task 4: Verificação final

- [ ] `npm run test:unit` verde; `npm run lint` 0 errors; relatório ≤150 limpo.
- [ ] Teste manual no Electron (pendente de display nesta sessão).
