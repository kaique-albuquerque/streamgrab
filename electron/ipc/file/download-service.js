/**
 * Serviço de download de arquivos genéricos (view Arquivos).
 *
 * Reutiliza o core existente: probe (`probeFileDownload`), planejamento
 * (`planFileDownload`) e transporte Range (`downloadParallelRanges` com
 * Smart Turbo). Sem Range confiável, cai para download sequencial.
 */

import fs from 'node:fs';

import { CancelledError, StreamGrabError } from '../../../src/core/errors.js';
import { planFileDownload } from '../../../src/cli/file-planner.js';
import { probeFileDownload } from '../../../src/transports/file-probe.js';
import { downloadParallelRanges } from '../../../src/transports/range/index.js';

const RANGE_FALLBACK_CODES = new Set(['RANGE_UNSUPPORTED', 'INVALID_CONTENT_RANGE']);

/** Sonda o arquivo remoto e devolve metadados + plano (serializável via IPC). */
export async function probeFile(url, { headers = {} } = {}) {
  const probed = await probeFileDownload(url, { headers });
  const plan = planFileDownload({
    totalBytes: probed.totalBytes,
    capability: probed.capability,
    userConcurrency: 8,
    userBlockCount: 0,
    preset: 'auto',
  });
  return {
    filename: probed.filename,
    totalBytes: probed.totalBytes,
    contentType: probed.contentType,
    capability: probed.capability,
    probeMethod: probed.probeMethod,
    etag: probed.etag || '',
    lastModified: probed.lastModified || '',
    plan,
  };
}

async function downloadSequentialFile({ url, output, headers, signal, onProgress }) {
  if (signal?.aborted) throw new CancelledError('Operacao cancelada.');
  const res = await fetch(url, { method: 'GET', headers, redirect: 'follow', signal });
  if (!res.ok || !res.body) {
    throw new StreamGrabError(`HTTP ${res.status} ao baixar arquivo.`, { code: 'HTTP_ERROR', status: res.status });
  }
  const total = Number(res.headers.get('content-length') || 0) || 0;
  const started = Date.now();
  let downloaded = 0;
  const out = await fs.promises.open(output, 'w');
  try {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (signal?.aborted) throw new CancelledError('Operacao cancelada.');
      if (value?.byteLength) {
        await out.write(value, 0, value.byteLength, downloaded);
        downloaded += value.byteLength;
        const elapsed = Date.now() - started;
        const speed = elapsed > 0 ? Math.round((downloaded / elapsed) * 1000) : 0;
        const etaSeconds = speed > 0 && total > downloaded ? Math.round((total - downloaded) / speed) : null;
        onProgress?.({
          bytesDownloaded: downloaded,
          totalBytes: total,
          percent: total > 0 ? Math.min(100, Math.round((downloaded / total) * 100)) : 0,
          speed,
          etaSeconds,
        });
      }
    }
  } finally {
    await out.close().catch(() => {});
  }
  return { ok: true, output, mode: 'sequential', bytesDownloaded: downloaded, totalBytes: total };
}

/**
 * Baixa um arquivo genérico: multipart adaptativo quando o servidor
 * confirma Range (`FULL_RANGE`), sequencial caso contrário.
 */
export async function startFileDownload({
  url, output, headers = {}, mode = 'auto', preset = 'auto',
  concurrency = 8, blockCount = 0, signal, onProgress, onTurboDecision,
} = {}) {
  const probed = await probeFileDownload(url, { headers });
  const plan = planFileDownload({
    totalBytes: probed.totalBytes,
    capability: probed.capability,
    userConcurrency: concurrency,
    userBlockCount: blockCount,
    preset: mode === 'manual' ? preset : 'auto',
  });

  if (plan.mode !== 'multipart') {
    return downloadSequentialFile({ url: probed.finalUrl || url, output, headers, signal, onProgress });
  }

  try {
    const result = await downloadParallelRanges({
      url: probed.finalUrl || url,
      output,
      headers,
      signal,
      concurrency: plan.concurrency,
      blockCount: plan.blockCount,
      smartTurbo: mode === 'auto' ? true : false,
      validateMedia: false,
      onProgress,
      onTurboDecision,
    });
    return {
      ok: true,
      output,
      mode: 'multipart',
      bytesDownloaded: result.bytesDownloaded,
      totalBytes: result.totalBytes,
    };
  } catch (err) {
    if (signal?.aborted || err instanceof CancelledError) throw err;
    if (!RANGE_FALLBACK_CODES.has(err?.code)) throw err;
    return downloadSequentialFile({ url: probed.finalUrl || url, output, headers, signal, onProgress });
  }
}
