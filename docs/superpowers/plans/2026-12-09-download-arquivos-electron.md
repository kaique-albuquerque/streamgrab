# Download de Arquivos no Electron — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar a view “Arquivos” ao Electron para baixar arquivos genéricos por URL direta com download paralelo por HTTP Range, modo Automático adaptativo (Smart Turbo) e modo Manual (conexões/partes), reaproveitando probe/planner/transporte já existentes.

**Architecture:** O main process ganha handlers IPC `file:probe`/`file:start`/`file:cancel` + evento `file:progress`, validados no padrão P8. A execução usa `probeFileDownload` + `planFileDownload`; com `FULL_RANGE` usa `downloadParallelRanges` com `smartTurbo`/`onTurboDecision` (arquivo único pré-alocado + resume), sem Range usa download sequencial com progresso. O renderer ganha template `files.html`, painel `panel-files.js` e estilos `styles-files.css`, sem tocar no fluxo de vídeo.

**Tech Stack:** Electron 37 (main ESM, preload CJS sandboxed), Node ≥20 (`fetch`, `node:test`), transporte Range + adaptive-controller já existentes no repo.

**Spec:** [docs/superpowers/specs/2026-12-09-download-arquivos-electron-design.md](/Users/kaiquealbuquerque/Downloads/streamgrab/docs/superpowers/specs/2026-12-09-download-arquivos-electron-design.md) (cópia de `docs/specs/13-download-arquivos-electron.md`)

## Global Constraints

- Reaproveitar, não reescrever: `probeFileDownload` (`src/transports/file-probe.js`), `planFileDownload` (`src/cli/file-planner.js`), `downloadParallelRanges` (`src/transports/range/download/index.js`), adaptive-controller (`src/transports/adaptive-controller/` via `src/core/smart-turbo.js`).
- Multipart **somente** com capability `FULL_RANGE` e `totalBytes > 0`; caso contrário, sequencial com aviso — nunca forçar partes.
- Bloco mínimo de 8 MB (`minBlockSize` do planner); `concurrency` clampada em 1–32 (teto de `turboChunks` em `src/core/settings/defaults.js`); `blockCount = 0` significa automático.
- Validação P8 obrigatória no main: `isSafeHttpUrl`, `isSafeAbsolutePath`, `sanitizeDownloadFilename`, `sanitizeHeaders` (`electron/security-primitives.js`); payload inválido retorna erro tipado, nunca executa com valores crus.
- Payloads IPC serializáveis (sem funções/objetos não clonáveis) — mesmo cuidado já aplicado ao DASH.
- Não alterar o fluxo de vídeo/HLS/DASH/YouTube, a fila de Vídeos nem o CLI `streamgrab file` nesta versão.
- Conflito de nome existente: política `overwrite`/`rename`/`cancel` já usada no download atual; nunca sobrescrever silenciosamente.
- Testes com `node --test` (padrão de `tests/unit/transports-range.test.js`, servidor HTTP local em `127.0.0.1` porta efêmera).

## Review Focus

- Servidor sem Range (`NO_RANGE`/`PARTIAL_METADATA`) ou sem `Content-Length`: usuário espera aviso + sequencial concluído, nunca erro de multipart nem loop de retries.
- Servidor que aceita Range mas responde `200` (não `206`) numa parte, ou `Content-Range` divergente: esperar `RANGE_UNSUPPORTED`/`INVALID_CONTENT_RANGE` tratado como fallback sequencial, não arquivo corrompido.
- Throttling/429 no meio do download: esperar backoff de conexões + `Retry-After` respeitado, com o motivo visível na UI — não martelar o servidor até bloquear o IP.
- Cancelamento no meio: esperar interrupção imediata da rede, parcial preservado para resume, e retomada sem rebaixar bytes completos.
- Arquivo já existente no destino e URL expirada/403: esperar política de conflito explícita e erro terminal claro, sem sobrescrever nem tentar outro transporte em loop.

---

### Task 1: Validação de payloads `file:*` (P8)

**Files:**
- Create: `electron/security-payloads-file.js`
- Modify: `electron/security-payloads.js` (barrel)
- Test: `tests/unit/security-payloads-file.test.js`

**Interfaces:**
- Consumes: `isSafeHttpUrl`, `isSafeAbsolutePath`, `sanitizeDownloadFilename`, `sanitizeHeaders` de `electron/security-primitives.js`; `isValidJobId` de `electron/security-payloads-queue.js`.
- Produces: `validateFileProbePayload(payload) -> { url, headers } | null`; `validateFileStartPayload(payload) -> { url, outputDir, filename, mode, preset, concurrency, blockCount, headers, overwriteAction } | null`; `validateFileCancelPayload(payload) -> { jobId } | null`. `mode ∈ {'auto','manual'}`, `preset ∈ {'auto','conservative','aggressive','custom'}`, `concurrency` inteiro 1–32, `blockCount` inteiro ≥ 0, `overwriteAction ∈ {'overwrite','rename','cancel'}` (default `'rename'`).

- [ ] **Step 1: Write the failing test**

```js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateFileProbePayload, validateFileStartPayload, validateFileCancelPayload } from '../../electron/security-payloads-file.js';

test('probe aceita URL http valida e sanitiza headers', () => {
  const out = validateFileProbePayload({ url: 'https://example.com/a.zip', headers: { 'X-Test': '1' } });
  assert.equal(out.url, 'https://example.com/a.zip');
});

test('probe rejeita URL nao-http', () => {
  assert.equal(validateFileProbePayload({ url: 'file:///etc/passwd' }), null);
});

test('start clampa concurrency em 1..32 e aceita blockCount 0', () => {
  const out = validateFileStartPayload({
    url: 'https://example.com/a.zip', outputDir: '/tmp/out', filename: 'a.zip',
    mode: 'manual', preset: 'custom', concurrency: 999, blockCount: 0,
  });
  assert.equal(out.concurrency, 32);
  assert.equal(out.blockCount, 0);
});

test('start rejeita caminho inseguro e filename vazio', () => {
  assert.equal(validateFileStartPayload({ url: 'https://e.com/a', outputDir: '../etc', filename: 'a' }), null);
  assert.equal(validateFileStartPayload({ url: 'https://e.com/a', outputDir: '/tmp', filename: '  ' }), null);
});

test('cancel exige jobId valido', () => {
  assert.equal(validateFileCancelPayload({ jobId: '' }), null);
  assert.ok(validateFileCancelPayload({ jobId: 'job-1' }));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/unit/security-payloads-file.test.js`
Expected: FAIL — módulo `security-payloads-file.js` inexistente.

- [ ] **Step 3: Implement validators in `electron/security-payloads-file.js`**

Seguir o padrão de `electron/security-payloads-download.js`: trim de strings, `isSafeHttpUrl(url)`, `isSafeAbsolutePath(outputDir)`, `sanitizeDownloadFilename(filename)` (null se vazio), `sanitizeHeaders`, clamp `concurrency = Math.min(32, Math.max(1, Math.floor(Number(...)||8)))`, `blockCount = Math.max(0, Math.floor(Number(...)||0))`, enums com fallback (`mode:'auto'`, `preset:'auto'`, `overwriteAction:'rename'`). Exportar também pelo barrel `electron/security-payloads.js`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/unit/security-payloads-file.test.js`
Expected: PASS (5 testes).

- [ ] **Step 5: Commit**

```bash
git add electron/security-payloads-file.js electron/security-payloads.js tests/unit/security-payloads-file.test.js
git commit -m "feat(file): valida payloads IPC file:* no padrao P8"
```

### Task 2: Serviço de execução de arquivo (probe → plano → download)

**Files:**
- Create: `electron/ipc/file/download-service.js`
- Test: `tests/unit/file-download-service.test.js`

**Interfaces:**
- Consumes: `probeFileDownload(url, { headers })` de `src/transports/file-probe.js`; `planFileDownload({ totalBytes, capability, userConcurrency, userBlockCount, preset })` de `src/cli/file-planner.js`; `downloadParallelRanges({ url, output, headers, signal, concurrency, blockCount, smartTurbo, onProgress, onTurboDecision, validateMedia })` de `src/transports/range/index.js`.
- Produces: `probeFile(url, { headers }) -> Promise<{ filename, totalBytes, contentType, capability, probeMethod, etag, lastModified, plan }>` (plan serializável de `planFileDownload`); `startFileDownload({ url, output, headers, mode, preset, concurrency, blockCount, signal, onProgress, onTurboDecision }) -> Promise<{ ok, output, mode: 'multipart'|'sequential', bytesDownloaded, totalBytes }>`.

- [ ] **Step 1: Write the failing test**

Servidor local estilo `tests/unit/transports-range.test.js` com handler Range (206 + `Content-Range`) e handler sem Range (200 + `Content-Length`):

```js
test('probeFile retorna FULL_RANGE e plano multipart para servidor com Range', async () => {
  const { server, url } = await startRangeServer(Buffer.alloc(1024 * 1024, 7));
  try {
    const out = await probeFile(url, {});
    assert.equal(out.capability, 'FULL_RANGE');
    assert.equal(out.plan.mode, 'multipart');
  } finally { await stopServer(server); }
});

test('startFileDownload sequencial quando servidor nao aceita Range', async () => {
  const { server, url } = await startPlainServer(Buffer.from('hello-file'));
  const output = tmpOutput();
  try {
    const res = await startFileDownload({ url, output, headers: {}, mode: 'auto', signal: new AbortController().signal });
    assert.equal(res.mode, 'sequential');
    assert.equal(fs.readFileSync(output, 'utf8'), 'hello-file');
  } finally { await stopServer(server); }
});

test('startFileDownload multipart gera arquivo identico ao original', async () => {
  const content = Buffer.alloc(2 * 1024 * 1024, 9);
  const { server, url } = await startRangeServer(content);
  const output = tmpOutput();
  try {
    const res = await startFileDownload({ url, output, headers: {}, mode: 'auto', concurrency: 4, signal: new AbortController().signal });
    assert.equal(res.mode, 'multipart');
    assert.deepEqual(fs.readFileSync(output), content);
  } finally { await stopServer(server); }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/unit/file-download-service.test.js`
Expected: FAIL — `download-service.js` inexistente.

- [ ] **Step 3: Implement `electron/ipc/file/download-service.js`**

- `probeFile`: chama `probeFileDownload`, monta `plan` via `planFileDownload({ totalBytes, capability, userConcurrency: 8, userBlockCount: 0, preset: 'auto' })` e devolve objeto plano serializável.
- `startFileDownload`: re-sonda (não confiar no probe do renderer), planeja com `mode`/`preset`/`concurrency`/`blockCount` recebidos; se `plan.mode === 'multipart'`, chama `downloadParallelRanges({ validateMedia: false, smartTurbo: mode === 'auto' ? true : false, concurrency: plan.concurrency, blockCount: plan.blockCount, onProgress, onTurboDecision, signal })` — `validateMedia:false` porque arquivo genérico não é mídia (evita `NOT_MEDIA` em `.zip`/`.iso`); se o Range falhar com `RANGE_UNSUPPORTED`/`INVALID_CONTENT_RANGE`, cair para sequencial uma única vez. Senão, sequencial: `fetch` GET → `fs.promises.open(output,'w')` → reader loop com `onProgress({ bytesDownloaded, totalBytes, percent, speed, etaSeconds })` no mesmo formato do `fetchChunk`, respeitando `signal` (lançar `CancelledError`).
- Propagar `onTurboDecision` sem alteração (contrato do adaptive-controller: `{ concurrency, action, reason, reasonCode, total, perConn }`).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/unit/file-download-service.test.js`
Expected: PASS (3 testes). Rodar também `node --test tests/unit/transports-range.test.js tests/unit/adaptive-controller.test.js` para garantir que o transporte não regrediu.

- [ ] **Step 5: Commit**

```bash
git add electron/ipc/file/download-service.js tests/unit/file-download-service.test.js
git commit -m "feat(file): servico probe/plano/download reutilizando core existente"
```

### Task 3: Handlers IPC `file:*` + bridge no preload

**Files:**
- Create: `electron/ipc/file-handlers.js`
- Create: `electron/ipc/file/state.js`
- Modify: `electron/main/ipc-registry.js`
- Modify: `electron/preload.cjs`
- Test: `tests/unit/file-handlers.test.js`

**Interfaces:**
- Consumes: validators da Task 1; `probeFile`/`startFileDownload` da Task 2; padrão `broadcast(channel, data)` de `electron/ipc/transcribe/shared.js`.
- Produces: canais `file:probe`, `file:start`, `file:cancel`; evento `file:progress` com payload `{ jobId, downloaded, total, speedBps, avgSpeedBps, etaMs, activeConnections, decision, done, error }`; `window.api.fileProbe(payload)`, `window.api.fileStart(payload)`, `window.api.fileCancel(payload)`, `window.api.onFileProgress(cb)`. `state.js` exporta `createFileJobStore()` com `begin(id)`, `abort(id)`, `end(id)`, `has(id)` sobre um `Map<jobId, AbortController>`.

- [ ] **Step 1: Write the failing test**

```js
test('file:start rejeita payload invalido sem iniciar download', async () => {
  const res = await invokeFileStart({ url: 'file:///etc/passwd' });
  assert.equal(res.ok, false);
});

test('file:cancel de jobId desconhecido retorna erro tipado', async () => {
  const res = await invokeFileCancel({ jobId: 'nao-existe' });
  assert.equal(res.ok, false);
});
```

(O teste injeta `ipcMain.handle` falso capturando os handlers registrados, no padrão dos testes de IPC existentes; se não houver harness, testar `state.js` + validators diretamente e deixar o wiring para verificação manual no Electron.)

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/unit/file-handlers.test.js`
Expected: FAIL — handlers inexistentes.

- [ ] **Step 3: Implement handlers, state e bridge**

- `state.js`: `Map` de `AbortController` por `jobId` (gerado com `crypto.randomUUID()` no handler `file:start`).
- `file-handlers.js`: `registerFileHandlers()` registra os três canais; `file:probe` valida → `probeFile` → `{ ok:true, ...probe }`; `file:start` valida → resolve saída (`path.join(outputDir, filename)`, política de conflito `overwrite`/`rename`/`cancel` simples: `cancel` aborta com erro, `rename` sufixa ` (1)`, `overwrite` segue) → `begin(jobId)` → executa `startFileDownload` em background com `onProgress`/`onTurboDecision` traduzidos para `file:progress` via `broadcast` → retorna `{ ok:true, jobId }` imediatamente; `file:cancel` valida → `abort(jobId)` → `{ ok:true }`.
- `ipc-registry.js`: importar e chamar `registerFileHandlers()` em `registerAllHandlers`.
- `preload.cjs`: adicionar `fileProbe`, `fileStart`, `fileCancel`, `onFileProgress` seguindo o padrão das demais entradas.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/unit/file-handlers.test.js`
Expected: PASS. Verificação manual: abrir Electron, `window.api.fileProbe({url})` no DevTools retorna metadados+plano.

- [ ] **Step 5: Commit**

```bash
git add electron/ipc/file-handlers.js electron/ipc/file/state.js electron/main/ipc-registry.js electron/preload.cjs tests/unit/file-handlers.test.js
git commit -m "feat(file): handlers IPC file:probe/start/cancel e bridge no preload"
```

### Task 4: View Arquivos (template + painel + estilos + navegação)

**Files:**
- Create: `electron/templates/files.html`
- Create: `electron/renderer/panel-files.js`
- Create: `electron/styles-files.css`
- Modify: `electron/index.html` (botão `viewFilesBtn` + `<link>` do CSS)
- Modify: `electron/renderer/panel-constants.js` (`VIEWS` += `'files'`)
- Modify: `electron/renderer/panels.js` (`VIEW_BUTTONS.files`, wire do botão, `createFilesPanel`)
- Modify: `electron/renderer/bootstrap/templates.js` (`'files'` na lista)

**Interfaces:**
- Consumes: `window.api.fileProbe/fileStart/fileCancel/onFileProgress/pickOutputDir` (Task 3); padrão de painel de `electron/renderer/panel-settings.js`/`panel-queue.js`.
- Produces: `createFilesPanel() -> { handleFileEvent(payload) }`; view `#view-files` com campos `#fileUrl`, `#fileOutputDir`, `#fileName`, `#fileMode` (auto/manual), `#filePreset`, `#fileConcurrency`, `#fileBlockCount`, botões `#fileProbeBtn`, `#fileStartBtn`, `#fileCancelBtn`, área de plano `#filePlanInfo` e progresso `#fileProgressBar`, `#fileProgressText`, `#fileDecisionText`.

- [ ] **Step 1: Write the failing test**

```js
test('VIEWS inclui files e template files.html existe com ids do painel', async () => {
  const { VIEWS } = await import('../../electron/renderer/panel-constants.js');
  assert.ok(VIEWS.includes('files'));
  const html = fs.readFileSync(new URL('../../electron/templates/files.html', import.meta.url), 'utf8');
  for (const id of ['view-files', 'fileUrl', 'fileProbeBtn', 'fileStartBtn', 'fileCancelBtn']) {
    assert.ok(html.includes(`id="${id}"`), `template sem #${id}`);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/unit/file-view.test.js`
Expected: FAIL — view inexistente.

- [ ] **Step 3: Implement template, painel, estilos e navegação**

- `files.html`: `<section id="view-files" class="view" hidden>` com header “Arquivos”, formulário (URL, pasta com botão Escolher, nome), modo Automático/Manual (preset + inputs numéricos de conexões 1–32 e partes ≥0, desabilitados no Automático), botões Analisar/Baixar/Cancelar, bloco de plano e bloco de progresso — espelhando a estrutura de `templates/queue.html`/`settings.html`.
- `panel-files.js`: `createFilesPanel()` com `probe()` (chama `fileProbe`, preenche nome/tamanho/plano), `start()` (monta payload conforme modo, chama `fileStart`, guarda `jobId`), `cancel()`, e `handleFileEvent` atualizando barra/velocidade/ETA/conexões/decisão; formatação de bytes/velocidade reaproveitando helpers existentes em `electron/renderer/shared.js` quando disponíveis.
- `styles-files.css`: classes `.files-*` no padrão de `styles-queue.css` (variáveis `--line`, `--muted`, `--accent`, `--danger`).
- `index.html`: botão “Arquivos” após “Vídeos” + link do CSS. `panels.js`: registrar view/botão/painel e rotear `onFileProgress` (via `renderer.js` se necessário, seguindo `setupTranscribeEvents`).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/unit/file-view.test.js`
Expected: PASS. Verificação manual no Electron: trocar para a view Arquivos, analisar URL com Range (plano multipart) e sem Range (plano sequencial), baixar arquivo pequeno nos dois modos, cancelar um download grande e retomar.

- [ ] **Step 5: Commit**

```bash
git add electron/templates/files.html electron/renderer/panel-files.js electron/styles-files.css electron/index.html electron/renderer/panel-constants.js electron/renderer/panels.js electron/renderer/bootstrap/templates.js tests/unit/file-view.test.js
git commit -m "feat(file): view Arquivos no Electron com modo automatico e manual"
```

### Task 5: Verificação final e regressão

**Files:**
- Modify: `docs/specs/13-download-arquivos-electron.md` (marcar critérios atendidos, se aplicável)

**Interfaces:**
- Consumes: Tasks 1–4 completas.
- Produces: evidência de que os critérios de aceite da spec foram exercitados.

- [ ] **Step 1: Run focused tests**

Run: `node --test tests/unit/security-payloads-file.test.js tests/unit/file-download-service.test.js tests/unit/file-handlers.test.js tests/unit/file-view.test.js tests/unit/transports-range.test.js tests/unit/adaptive-controller.test.js tests/unit/smart-turbo.test.js`
Expected: PASS em todos.

- [ ] **Step 2: Run lint + full unit suite**

Run: `npm run lint` e `npm run test:unit`
Expected: sem erros novos de lint; suíte unitária verde (falhas pré-existentes, se houver, devem ser as mesmas de antes da branch — conferir com `git stash` apenas se surgir dúvida).

- [ ] **Step 3: Manual smoke no Electron**

Run: `npm run electron:dev`
Expected: view Arquivos abre; probe de URL com Range mostra `FULL_RANGE`/multipart; download conclui íntegro; servidor sem Range baixa em modo sequencial com aviso; cancelar preserva parcial e retomada conclui sem rebaixar bytes completos; velocidade/ETA/decisão adaptativa visíveis durante o download.

- [ ] **Step 4: Commit**

```bash
git add docs/specs/13-download-arquivos-electron.md
git commit -m "docs(file): registra verificacao dos criterios de aceite da spec 13"
```
