/**
 * P8 — Validação de payloads IPC (barrel re-export).
 *
 * Módulos internos:
 *  - security-payloads-download.js → analyze, download, cancel
 *  - security-payloads-queue.js     → jobId, history, queue enqueue, settings
 *  - security-payloads-app.js       → reveal, export logs, register root
 */

export { validateAnalyzePayload, validateDownloadPayload, validateCancelPayload } from './security-payloads-download.js';

export {
  isValidJobId,
  validateJobIdPayload,
  validateHistoryIdPayload,
  validateHistoryExportPayload,
  validateQueueEnqueuePayload,
  validateBatchEnqueuePayload,
  validateSettingsPayload,
} from './security-payloads-queue.js';

export {
  validateRevealPayload,
  validateExportLogsPayload,
  validateDiskSpacePayload,
  validatePreviewFilePathPayload,
  registerRevealRoot,
} from './security-payloads-app.js';

export { validateTranscribePayload, validateTranscribeJobPayload, validateModelPayload } from './security-payloads-transcribe.js';

export { validateConvertPayload, validateConvertJobPayload } from './security-payloads-convert.js';

export {
  validateTranslateStartPayload,
  validateTranslateJobPayload,
  validateTranslateModelPayload,
} from './security-payloads-translate.js';

export {
  validateFileProbePayload,
  validateFileStartPayload,
  validateFileCancelPayload,
} from './security-payloads-file.js';
