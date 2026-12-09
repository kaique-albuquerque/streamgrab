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
 *
 * A implementação vive em `./file/`:
 *  - shared.js          → broadcast, erros e caminho de saída
 *  - run-job.js         → execução em background + eventos de progresso
 *  - download-service.js → probe/plano/download (core)
 *  - state.js           → AbortControllers por jobId
 */

import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { ipcMain } from 'electron';

import {
  validateFileProbePayload,
  validateFileStartPayload,
  validateFileCancelPayload,
} from '../security-payloads-file.js';
import { probeFile } from './file/download-service.js';
import { runFileDownloadJob } from './file/run-job.js';
import { errorResponse, invalidFilePayloadResponse, resolveOutputPath } from './file/shared.js';
import { fileJobStore } from './file/state.js';

/** Registra os canais `file:*`. */
export function registerFileHandlers() {
  ipcMain.handle('file:probe', async (_event, rawPayload) => {
    const payload = validateFileProbePayload(rawPayload);
    if (!payload) {
      return invalidFilePayloadResponse(
        'URL de arquivo inválida.',
        'Informe uma URL http/https direta para o arquivo.',
        'INVALID_URL',
      );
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
      return invalidFilePayloadResponse(
        'Dados de download de arquivo inválidos.',
        'Confira URL, pasta de saída e nome do arquivo.',
        'INVALID_PAYLOAD',
      );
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
    runFileDownloadJob({ jobId, payload, output, controller }).catch(() => {});
    return { ok: true, jobId, output };
  });

  ipcMain.handle('file:cancel', async (_event, rawPayload) => {
    const payload = validateFileCancelPayload(rawPayload);
    if (!payload) {
      return invalidFilePayloadResponse('jobId de download inválido.', '', 'INVALID_JOB_ID');
    }
    if (!fileJobStore.has(payload.jobId)) {
      return invalidFilePayloadResponse(
        'Download não encontrado (já concluído ou cancelado).',
        '',
        'JOB_NOT_FOUND',
      );
    }
    fileJobStore.abort(payload.jobId);
    return { ok: true, jobId: payload.jobId };
  });
}
