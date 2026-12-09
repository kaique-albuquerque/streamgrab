/**
 * P8 — Validação de payloads: download de arquivos genéricos (file:*).
 */

import {
  isSafeHttpUrl,
  isSafeAbsolutePath,
  sanitizeDownloadFilename,
  sanitizeHeaders,
} from './security-primitives.js';
import { isValidJobId } from './security-payloads-queue.js';

const FILE_MODES = new Set(['auto', 'manual']);
const FILE_PRESETS = new Set(['auto', 'conservative', 'aggressive', 'custom']);
const OVERWRITE_ACTIONS = new Set(['overwrite', 'rename', 'cancel']);

function readHeaders(payload) {
  const raw = payload?.headers && typeof payload.headers === 'object' && !Array.isArray(payload.headers)
    ? payload.headers
    : {};
  return sanitizeHeaders(raw);
}

function clampConcurrency(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return 8;
  return Math.min(100, Math.max(1, n));
}

function clampBlockCount(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(1024, n);
}

/** Valida o payload de `file:probe`. Retorna o payload limpo ou null. */
export function validateFileProbePayload(payload = {}) {
  const url = typeof payload?.url === 'string' ? payload.url.trim() : '';
  if (!isSafeHttpUrl(url)) return null;
  return { url, headers: readHeaders(payload) };
}

/** Valida o payload de `file:start`. Retorna o payload limpo ou null. */
export function validateFileStartPayload(payload = {}) {
  const url = typeof payload?.url === 'string' ? payload.url.trim() : '';
  if (!isSafeHttpUrl(url)) return null;

  const outputDir = typeof payload?.outputDir === 'string' ? payload.outputDir.trim() : '';
  if (!outputDir || !isSafeAbsolutePath(outputDir)) return null;

  const filename = sanitizeDownloadFilename(payload?.filename);
  if (!filename) return null;

  const mode = FILE_MODES.has(payload?.mode) ? payload.mode : 'auto';
  const preset = FILE_PRESETS.has(payload?.preset) ? payload.preset : 'auto';
  const overwriteAction = OVERWRITE_ACTIONS.has(payload?.overwriteAction)
    ? payload.overwriteAction
    : 'rename';

  return {
    url,
    outputDir,
    filename,
    mode,
    preset,
    concurrency: clampConcurrency(payload?.concurrency),
    blockCount: clampBlockCount(payload?.blockCount),
    headers: readHeaders(payload),
    overwriteAction,
  };
}

/** Valida o payload de `file:cancel`. Retorna o payload limpo ou null. */
export function validateFileCancelPayload(payload = {}) {
  const jobId = typeof payload?.jobId === 'string' ? payload.jobId.trim() : '';
  if (!isValidJobId(jobId)) return null;
  return { jobId };
}
