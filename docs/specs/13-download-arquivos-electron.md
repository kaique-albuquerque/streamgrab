# Spec 13 — Download de arquivos genéricos no Electron (view Arquivos)

## Intenção

Adicionar ao Electron uma opção dedicada para baixar **arquivos genéricos por URL direta** (além de vídeos), com velocidade maior via download paralelo por HTTP Range e controle adaptativo de conexões. O usuário pode deixar no modo **Automático** (o sistema sonda o servidor e sobe/desce conexões conforme a velocidade suportada) ou no modo **Manual** (escolhe conexões e partes/blocos).

## Estado atual (reaproveitar, não reescrever)

- Probe genérico: `src/transports/file-probe.js` — `probeFileDownload()` tenta `HEAD` + `GET Range: bytes=0-0`, classifica `FULL_RANGE` / `PARTIAL_METADATA` / `NO_RANGE` / `HOSTILE`, extrai nome via `Content-Disposition`/URL, total via `Content-Range`, `etag`/`lastModified`.
- Planejamento: `src/cli/file-planner.js` — `planFileDownload()` com presets `auto`/`conservative`/`aggressive`/`custom`, bloco mínimo 8 MB, multipart só com `FULL_RANGE`.
- Download em partes com resume/manifesto/merge: `src/cli/file-download-parts/download-parts.js` (`downloadPartFiles`), hoje só via CLI `streamgrab file <url>`.
- Controle adaptativo: `src/transports/adaptive-controller/` (fachada `src/core/smart-turbo.js`) — janela de 1,2 s, $v_{total} = \text{bytes}/\Delta t$, $v_{conn} = v_{total}/N$; sobe se o total cresce >5% por 2 janelas, desce (backoff ×0,5 + cooldown) se $v_{conn}$ cai >30% ou há 429/timeout/5xx, respeitando `Retry-After`. Já usado pelo pool Range em `src/transports/range/download/pool.js`.
- Transporte Range com resume por arquivo único pré-alocado: `downloadParallelRanges()` em `src/transports/range/download/index.js`.
- Electron: views Vídeos/Fila/Histórico/Transcrever/Configurações (`electron/renderer/panels.js`, `electron/renderer/panel-constants.js`), templates em `electron/templates/*.html` carregados por `electron/renderer/bootstrap/templates.js`, IPC registrado em `electron/main/ipc-registry.js`, bridge em `electron/preload.cjs`. Não existe canal `file:*`.

## Abordagens consideradas

1. **Nova view “Arquivos” reutilizando o core (escolhida).** Novo painel + IPC `file:*` chamando probe/planner/transporte existentes. Não mistura com preview/ffmpeg/yt-dlp de vídeo; o Auto fica consistente com o Smart Turbo atual.
2. Job `file` dentro da fila de Vídeos — menos UI nova, mas mistura preview, histórico e estratégias de mídia com download genérico.
3. Binário externo `aria2c` — rápido de plugar, mas adiciona dependência de empacotamento por SO e duplica a lógica adaptativa já existente.

## Desenho

### UI — view Arquivos

- Botão `viewFilesBtn` (“Arquivos”) na navegação, ao lado de Vídeos/Fila/Histórico/Transcrever/Configurações; entrada `files` em `VIEWS`/`VIEW_BUTTONS` e template `electron/templates/files.html` (`<section id="view-files">`), incluído em `loadTemplates()`.
- Campos: URL do arquivo, pasta de saída (reusa `app:pick-output-dir` / `defaultDir` das settings), nome do arquivo (pré-preenchido pelo probe, editável).
- Modo **Automático** (padrão): botão “Analisar” roda o probe e mostra tamanho, tipo, nome sugerido, capability (`FULL_RANGE` etc.) e o plano (multipart × sequencial, conexões iniciais, blocos). Botão “Baixar” inicia.
- Modo **Manual**: seletor de preset (`auto`/`conservative`/`aggressive`/`custom`) + sliders numéricos de **conexões** (1–32, teto alinhado a `turboChunks`) e **partes/blocos** (0 = automático por tamanho, mínimo 8 MB/bloco). São conceitos distintos: partes = granularidade/resume; conexões = workers simultâneos.
- Progresso ao vivo: barra, bytes baixados/total, velocidade atual e média, ETA, conexões ativas e motivo da última decisão adaptativa (ex.: “throttling: por-conexão caiu 42% → backoff para 4”). Botões cancelar/pausar quando aplicável.
- Estilos em `electron/styles-files.css` seguindo o padrão das demais views, linkado em `electron/index.html`.

### IPC (main → renderer)

Novos canais em `electron/ipc/file-handlers.js`, registrados em `electron/main/ipc-registry.js`, validados em `electron/security-payloads-download.js` (ou módulo `security-payloads-file.js` seguindo o padrão) e expostos em `electron/preload.cjs`:

- `file:probe` `{ url, headers? }` → `{ filename, totalBytes, contentType, capability, probeMethod, etag, lastModified, plan }` (serializável, sem funções — mesmo cuidado do DASH).
- `file:start` `{ url, outputDir, filename, mode: 'auto'|'manual', preset, concurrency, blockCount, headers? }` → `{ jobId }`.
- `file:cancel` `{ jobId }` → aborta via `AbortController`.
- Evento `file:progress` `{ jobId, downloaded, total, speedBps, avgSpeedBps, etaMs, activeConnections, decision? }` via `webContents.send` (padrão de `transcribe:progress`/`convert:progress`).

Validação obrigatória (padrão P8): `isSafeHttpUrl`, `isSafeAbsolutePath` para saída, `sanitizeDownloadFilename`, clamp de `concurrency` 1–32 e `blockCount` ≥ 0; rejeitar payload inválido com erro tipado, nunca executar com valores crus do renderer.

### Execução (main/core)

- Orquestrador fino em `electron/ipc/file/` (ou `src/cli/file-download/` adaptado) que: sonda com `probeFileDownload` → planeja com `planFileDownload` → executa.
- Se `FULL_RANGE`: download paralelo. Duas opções de motor já existentes:
  - `downloadPartFiles` (partes em arquivos `.sgpart` + manifesto + merge) — resume por parte, mas o pool atual só **diminui** concorrência em erro.
  - `downloadParallelRanges` (arquivo único pré-alocado + estado de resume) — já integra o adaptive-controller com `smartTurbo`/`onTurboDecision`.
  - **Decisão do desenho:** usar `downloadParallelRanges` como motor do modo Automático (adaptativo nativo + decisões já emitidas via `onTurboDecision`), mantendo `downloadPartFiles` como está para o CLI. Se a unificação mostrar atrito (ex.: validação de mídia), cair para adaptar o worker-pool de partes para consumir o mesmo adaptive-controller.
- Se não-`FULL_RANGE` (sem Range ou tamanho desconhecido): download sequencial único com progresso, avisando o usuário de que o servidor não aceita partes — nunca forçar multipart.
- Modo Manual: `concurrency`/`blockCount` do usuário viram teto/piso do plano; no modo `custom` com Smart Turbo desligado, pool fixo nesse número; com Smart Turbo ligado, o adaptativo varia entre `min=1` e o teto manual.
- Cancelamento: `AbortSignal` propagado ao probe, ao pool e a cada `fetch`; limpeza de parciais apenas quando o usuário confirmar descartar (resume preservado por padrão, como no Range atual).
- Conflito de nome existente: reutilizar a política atual (`overwrite`/`rename`/`cancel`) em vez de sobrescrever silenciosamente.

### Velocidade e cálculo exibidos

- Velocidade instantânea por janela do adaptive-controller e média desde o início; ETA = $(total - downloaded)/v_{atual}$ (oculto quando $v = 0$ ou total desconhecido).
- Decisão adaptativa exposta na UI a partir de `onTurboDecision` (`action`, `reasonCode`, `concurrency`, `total`, `perConn`).

## Fora de escopo

- Download de vídeos/HLS/DASH/YouTube (fluxo atual intacto).
- `aria2c` ou qualquer binário externo novo.
- Fila global compartilhada com Vídeos nesta primeira versão (jobs de arquivo têm progresso/cancelamento próprios; integração à Fila/Histórico é evolução futura, não pré-requisito).
- Retomada entre reinícios do app além do resume já existente no transporte Range.

## Critérios de aceite

1. Colar URL de arquivo com Range → probe mostra nome/tamanho/plano; “Baixar” conclui com arquivo íntegro (tamanho final = total do probe) em modo Automático e Manual.
2. Servidor sem Range → aviso claro + download sequencial concluído, sem erro de multipart.
3. Modo Automático sobe/descende conexões durante o download e a UI reflete velocidade, ETA e motivo da decisão.
4. Cancelar interrompe a rede e preserva o parcial para retomada; retomar conclui sem baixar bytes já completos.
5. Payloads inválidos (URL não-http, caminho inseguro, concorrência fora de 1–32) são rejeitados no main.
6. Testes existentes de probe/planner/adaptive-controller/range continuam verdes; novos testes cobrem probe→plano→execução sequencial/multipart e a validação IPC.

## Verificação (2026-12-09)

- Testes focados: `security-payloads-file`, `file-download-service`, `file-handlers`, `file-view`, `transports-range`, `adaptive-controller`, `smart-turbo` — 37/37 verdes.
- Suíte unitária completa (`npm run test:unit`): 1165/1165 verdes.
- Lint: 0 erros; 1 warning de complexidade em `panel-files.js:start` (pré-existente no padrão de painéis, sem erro).
- Smoke manual no Electron (`npm run electron:dev`): pendente de execução interativa pelo usuário — view Arquivos, probe multipart/sequencial, download íntegro, cancelamento com parcial preservado.
