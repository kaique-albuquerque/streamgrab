/**
 * P8 — Preload do Electron (seção 24)
 *
 * Convertido para CommonJS (.cjs) para permitir `sandbox: true` no
 * BrowserWindow: preloads em sandbox não suportam ESM e têm acesso restrito
 * (apenas `require('electron')` + polyfills do sandbox). Nenhuma API do Node
 * é exposta ao renderer — só o bridge tipado abaixo.
 *
 * Segurança (seção 24):
 *  - contextIsolation: true (no main.js)
 *  - nodeIntegration: false (no main.js)
 *  - API mínima: analyze/start/cancel/pickDir/resolvePaths/openFile/showInFolder
 *    + P11: fila, histórico e configurações (itens 2-5 do pedido).
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Fluxo de análise e download (downloads vão para a fila real do core).
  analyzePlaylist: (payload) => ipcRenderer.invoke('playlist:analyze', payload),
  startDownload: (payload) => ipcRenderer.invoke('download:start', payload),
  cancelDownload: (payload) => ipcRenderer.invoke('download:cancel', payload),
  pickOutputDir: () => ipcRenderer.invoke('app:pick-output-dir'),
  pickMediaFile: () => ipcRenderer.invoke('app:pick-media-file'),
  resolvePaths: () => ipcRenderer.invoke('app:resolve-paths'),
  getSystemLanguage: () => ipcRenderer.invoke('app:system-language'),
  diskSpace: (payload) => ipcRenderer.invoke('app:disk-space', payload),
  openExternal: (url) => ipcRenderer.invoke('app:open-external', { url }),
  cleanup: () => ipcRenderer.removeAllListeners(),

  // P11 — Fila real (src/core/queue.js).
  queueEnqueue: (payload) => ipcRenderer.invoke('queue:enqueue', payload),
  queueList: () => ipcRenderer.invoke('queue:list'),
  queueSetPaused: (paused) => ipcRenderer.invoke('queue:setPaused', Boolean(paused)),
  queuePause: (jobId) => ipcRenderer.invoke('queue:pause', { jobId }),
  queueResume: (jobId) => ipcRenderer.invoke('queue:resume', { jobId }),
  queueCancel: (jobId) => ipcRenderer.invoke('queue:cancel', { jobId }),
  queueRetry: (jobId) => ipcRenderer.invoke('queue:retry', { jobId }),
  queueRemove: (jobId) => ipcRenderer.invoke('queue:remove', { jobId }),

  // P11 — Histórico (src/core/history.js).
  historyList: () => ipcRenderer.invoke('history:list'),
  historyRemove: (id) => ipcRenderer.invoke('history:remove', { id }),
  historyClear: () => ipcRenderer.invoke('history:clear'),
  historyRedownload: (id) => ipcRenderer.invoke('history:redownload', { id }),
  exportHistory: (payload) => ipcRenderer.invoke('history:export', payload),

  // P11 — Configurações (src/core/settings.js).
  settingsGet: () => ipcRenderer.invoke('settings:get'),
  settingsUpdate: (partial) => ipcRenderer.invoke('settings:update', partial),
  settingsReset: () => ipcRenderer.invoke('settings:reset'),

  // Eventos unificados da fila/engine (started/start/progress/pause/resume/
  // complete/error/cancel/speed/eta) — payload { event, payload }.
  onQueueEvent: (cb) => ipcRenderer.on('queue:event', (_e, data) => cb(data)),

  // Clipboard watcher — detecção automática de URL.
  onClipboardDetected: (cb) => ipcRenderer.on('clipboard:url-detected', (_e, data) => cb(data)),
  clipboardIgnoreUrl: (url) => ipcRenderer.invoke('clipboard:ignore-url', { url }),

  // SPEC-03 — Download em lote.
  batchEnqueue: (payload) => ipcRenderer.invoke('batch:enqueue', payload),
  onBatchProgress: (cb) => ipcRenderer.on('batch:progress', (_e, data) => cb(data)),

  // SPEC-06 — Preview de mídia.
  generatePreview: (payload) => ipcRenderer.invoke('preview:generate', payload),
  readPreviewFile: (filePath) => ipcRenderer.invoke('preview:read-file', { filePath }),
  clearPreview: (filePath) => ipcRenderer.invoke('preview:clear', { filePath }),

  // Transcrição de vídeos (src/transcribe).
  transcribeCheck: () => ipcRenderer.invoke('transcribe:check'),
  transcribeStart: (payload) => ipcRenderer.invoke('transcribe:start', payload),
  transcribeCancel: (jobId) => ipcRenderer.invoke('transcribe:cancel', { jobId }),
  transcribeRetry: (jobId) => ipcRenderer.invoke('transcribe:retry', { jobId }),
  transcribeRemove: (jobId) => ipcRenderer.invoke('transcribe:remove', { jobId }),
  transcribeJobList: () => ipcRenderer.invoke('transcribe:job-list'),
  transcribeModels: () => ipcRenderer.invoke('transcribe:models'),
  transcribeModelStatus: (payload) => ipcRenderer.invoke('transcribe:model-status', payload),
  transcribeModelDownload: (payload) => ipcRenderer.invoke('transcribe:model-download', payload),
  transcribeModelDelete: (payload) => ipcRenderer.invoke('transcribe:model-delete', payload),
  transcribeModelCancel: () => ipcRenderer.invoke('transcribe:model-cancel'),
  onTranscribeProgress: (cb) => ipcRenderer.on('transcribe:progress', (_e, data) => cb(data)),
  onTranscribeLog: (cb) => ipcRenderer.on('transcribe:log', (_e, data) => cb(data)),
  onTranscribeDone: (cb) => ipcRenderer.on('transcribe:done', (_e, data) => cb(data)),
  onTranscribeError: (cb) => ipcRenderer.on('transcribe:error', (_e, data) => cb(data)),
  onTranscribeJobUpdated: (cb) => ipcRenderer.on('transcribe:job-updated', (_e, data) => cb(data)),
  onTranscribeRemoved: (cb) => ipcRenderer.on('transcribe:removed', (_e, data) => cb(data)),
  onTranscribeModelProgress: (cb) => ipcRenderer.on('transcribe:model-progress', (_e, data) => cb(data)),

  // Conversão de vídeo local para MKV (src/convert).
  convertStart: (payload) => ipcRenderer.invoke('convert:start', payload),
  convertCancel: (jobId) => ipcRenderer.invoke('convert:cancel', { jobId }),
  onConvertProgress: (cb) => ipcRenderer.on('convert:progress', (_e, data) => cb(data)),
  onConvertLog: (cb) => ipcRenderer.on('convert:log', (_e, data) => cb(data)),
  onConvertDone: (cb) => ipcRenderer.on('convert:done', (_e, data) => cb(data)),
  onConvertError: (cb) => ipcRenderer.on('convert:error', (_e, data) => cb(data)),

  // Tradução local de legendas (src/translate).
  pickSubtitleFile: () => ipcRenderer.invoke('app:pick-subtitle-file'),
  translateStart: (payload) => ipcRenderer.invoke('translate:start', payload),
  translateCancel: (jobId) => ipcRenderer.invoke('translate:cancel', { jobId }),
  translateRetry: (jobId) => ipcRenderer.invoke('translate:retry', { jobId }),
  translateRemove: (jobId) => ipcRenderer.invoke('translate:remove', { jobId }),
  translateJobList: () => ipcRenderer.invoke('translate:job-list'),
  translateModels: () => ipcRenderer.invoke('translate:models'),
  translateModelStatus: (payload) => ipcRenderer.invoke('translate:model-status', payload),
  translateModelDownload: (payload) => ipcRenderer.invoke('translate:model-download', payload),
  translateModelDelete: (payload) => ipcRenderer.invoke('translate:model-delete', payload),
  translateModelCancel: () => ipcRenderer.invoke('translate:model-cancel'),
  onTranslateProgress: (cb) => ipcRenderer.on('translate:progress', (_e, data) => cb(data)),
  onTranslateLog: (cb) => ipcRenderer.on('translate:log', (_e, data) => cb(data)),
  onTranslateDone: (cb) => ipcRenderer.on('translate:done', (_e, data) => cb(data)),
  onTranslateError: (cb) => ipcRenderer.on('translate:error', (_e, data) => cb(data)),
  onTranslateJobUpdated: (cb) => ipcRenderer.on('translate:job-updated', (_e, data) => cb(data)),
  onTranslateRemoved: (cb) => ipcRenderer.on('translate:removed', (_e, data) => cb(data)),
  onTranslateModelProgress: (cb) => ipcRenderer.on('translate:model-progress', (_e, data) => cb(data)),

  // Download de arquivos genéricos (view Arquivos).
  fileProbe: (payload) => ipcRenderer.invoke('file:probe', payload),
  fileStart: (payload) => ipcRenderer.invoke('file:start', payload),
  fileCancel: (payload) => ipcRenderer.invoke('file:cancel', payload),
  onFileProgress: (cb) => ipcRenderer.on('file:progress', (_e, data) => cb(data)),
});
