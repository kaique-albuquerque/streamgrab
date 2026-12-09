/**
 * Execução em background de um download de arquivo (job `file:start`):
 * traduz progresso/decisões do serviço para eventos `file:progress`.
 */

import { startFileDownload } from './download-service.js';
import { broadcastFileProgress } from './shared.js';
import { fileJobStore } from './state.js';

/** Emite progresso preservando os últimos valores quando só há decisão. */
export function createProgressEmitter({ jobId, startedAt, getDecision }) {
  let lastProgress = { downloaded: 0, total: 0, speedBps: 0, etaMs: null };

  return function emitProgress(partial) {
    const elapsed = Date.now() - startedAt;
    const downloaded = partial?.bytesDownloaded ?? partial?.downloaded ?? lastProgress.downloaded;
    const total = partial?.totalBytes ?? partial?.total ?? lastProgress.total;
    const speedBps = partial?.speed ?? partial?.speedBps ?? lastProgress.speedBps;
    const etaMs = partial?.etaSeconds != null ? partial.etaSeconds * 1000 : (partial?.etaMs ?? lastProgress.etaMs);
    lastProgress = { downloaded, total, speedBps, etaMs };
    const decision = getDecision();
    broadcastFileProgress({
      jobId,
      downloaded,
      total,
      speedBps,
      avgSpeedBps: elapsed > 0 ? Math.round((downloaded / elapsed) * 1000) : 0,
      etaMs,
      activeConnections: decision?.concurrency ?? null,
      decision,
      done: false,
      error: null,
      ...partial,
    });
  };
}

/** Roda o download até o fim e emite o evento terminal (done/erro/cancelado). */
export async function runFileDownloadJob({ jobId, payload, output, controller }) {
  const startedAt = Date.now();
  let lastDecision = null;
  const emitProgress = createProgressEmitter({
    jobId,
    startedAt,
    getDecision: () => lastDecision,
  });

  try {
    const result = await startFileDownload({
      url: payload.url,
      output,
      headers: payload.headers,
      mode: payload.mode,
      preset: payload.preset,
      concurrency: payload.concurrency,
      blockCount: payload.blockCount,
      signal: controller.signal,
      onProgress: emitProgress,
      onTurboDecision: (decision) => {
        lastDecision = decision;
        emitProgress({ decision });
      },
    });
    broadcastFileProgress({
      jobId,
      downloaded: result.bytesDownloaded,
      total: result.totalBytes,
      speedBps: 0,
      avgSpeedBps: 0,
      etaMs: 0,
      activeConnections: null,
      decision: lastDecision,
      done: true,
      error: null,
      output,
      mode: result.mode,
    });
  } catch (err) {
    const cancelled = controller.signal.aborted || err?.code === 'CANCELLED';
    broadcastFileProgress({
      jobId,
      downloaded: 0,
      total: 0,
      speedBps: 0,
      avgSpeedBps: 0,
      etaMs: null,
      activeConnections: null,
      decision: lastDecision,
      done: true,
      cancelled,
      error: cancelled ? 'Download cancelado.' : (err?.message || 'Erro no download de arquivo.'),
      output,
    });
  } finally {
    fileJobStore.end(jobId);
  }
}
