/**
 * Handlers IPC de download de arquivos genéricos (view Arquivos).
 *
 * Canais:
 *  - file:probe  → sonda URL (nome/tamanho/capability/plano)
 *  - file:start  → inicia download em background, retorna { jobId }
 *  - file:cancel → aborta o download pelo jobId
 * Evento:
 *  - file:progress → { jobId, downloaded, total, speedBps, avgSpeedBps,
 *                      etaMs, activeConnections, decision, done, error }
 */

import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { ipcMain, BrowserWindow } from 'electron';

import { friendlyReport } from '../../src/core/errors.js';
import {
  validateFileProbePayload,
  validateFileStartPayload,
  validateFileCancelPayload,
} from '../security-payloads-file.js';
import { probeFile, startFileDownload } from './file/download-service.js';
import { fileJobStore } from './file/state.js';

function broadcastFileProgress(data) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('file:progress', data);
  }
}

function errorResponse(err) {
  const report = friendlyReport(err);
  return {
    ok: false,
    error: {
      message: report?.message || err?.message || 'Erro no download de arquivo.',
      suggestedAction: report?.suggestedAction || '',
      code: err?.code || '',
    },
  };
}

function resolveOutputPath(outputDir, filename, overwriteAction) {
  const output = path.join(outputDir, filename);
  if (!fs.existsSync(output)) return { output };
  if (overwriteAction === 'cancel') {
    const err = new Error(`Arquivo já existe: ${filename}`);
    err.code = 'FILE_EXISTS';
    throw err;
  }
  if (overwriteAction === 'overwrite') return { output };
  if (fs.existsSync(`${output}.resume.json`)) return { output };
  const ext = path.extname(filename);
  const base = ext ? filename.slice(0, -ext.length) : filename;
  for (let i = 1; i < 1000; i++) {
    const candidate = path.join(outputDir, `${base} (${i})${ext}`);
    if (!fs.existsSync(candidate)) return { output: candidate };
  }
  const err = new Error('Não foi possível gerar um nome livre para o arquivo.');
  err.code = 'FILE_EXISTS';
  throw err;
}

/** Registra os canais `file:*`. */
export function registerFileHandlers() {
  ipcMain.handle('file:probe', async (_event, rawPayload) => {
    const payload = validateFileProbePayload(rawPayload);
    if (!payload) {
      return { ok: false, error: { message: 'URL de arquivo inválida.', suggestedAction: 'Informe uma URL http/https direta para o arquivo.', code: 'INVALID_URL' } };
    }
    try {
      const probed = await probeFile(payload.url, { headers: payload.headers });
      return { ok: true, ...probed };
    } catch (err) {
      return errorResponse(err);
    }
  });

  ipcMain.handle('file:start', async (_event, rawPayload) => {
    const payload = validateFileStartPayload(rawPayload);
    if (!payload) {
      return { ok: false, error: { message: 'Dados de download de arquivo inválidos.', suggestedAction: 'Confira URL, pasta de saída e nome do arquivo.', code: 'INVALID_PAYLOAD' } };
    }

    let output;
    try {
      await fs.promises.mkdir(payload.outputDir, { recursive: true });
      ({ output } = resolveOutputPath(payload.outputDir, payload.filename, payload.overwriteAction));
    } catch (err) {
      return errorResponse(err);
    }

    const jobId = randomUUID();
    const controller = fileJobStore.begin(jobId);
    const startedAt = Date.now();
    let lastDecision = null;
    let lastProgress = { downloaded: 0, total: 0, speedBps: 0, etaMs: null };

    const emitProgress = (partial) => {
      const elapsed = Date.now() - startedAt;
      const downloaded = partial?.bytesDownloaded ?? partial?.downloaded ?? lastProgress.downloaded;
      const total = partial?.totalBytes ?? partial?.total ?? lastProgress.total;
      const speedBps = partial?.speed ?? partial?.speedBps ?? lastProgress.speedBps;
      const etaMs = partial?.etaSeconds != null ? partial.etaSeconds * 1000 : (partial?.etaMs ?? lastProgress.etaMs);
      lastProgress = { downloaded, total, speedBps, etaMs };
      broadcastFileProgress({
        jobId,
        downloaded,
        total,
        speedBps,
        avgSpeedBps: elapsed > 0 ? Math.round((downloaded / elapsed) * 1000) : 0,
        etaMs,
        activeConnections: lastDecision?.concurrency ?? null,
        decision: lastDecision,
        done: false,
        error: null,
        ...partial,
      });
    };

    (async () => {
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
    })();

    return { ok: true, jobId, output };
  });

  ipcMain.handle('file:cancel', async (_event, rawPayload) => {
    const payload = validateFileCancelPayload(rawPayload);
    if (!payload) {
      return { ok: false, error: { message: 'jobId de download inválido.', suggestedAction: '', code: 'INVALID_JOB_ID' } };
    }
    if (!fileJobStore.has(payload.jobId)) {
      return { ok: false, error: { message: 'Download não encontrado (já concluído ou cancelado).', suggestedAction: '', code: 'JOB_NOT_FOUND' } };
    }
    fileJobStore.abort(payload.jobId);
    return { ok: true, jobId: payload.jobId };
  });
}
