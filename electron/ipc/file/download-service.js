/**
 * Serviço de download de arquivos genéricos (view Arquivos).
 *
 * Reutiliza o core existente: probe (`probeFileDownload`), planejamento
 * (`planFileDownload`) e transporte Range (`downloadParallelRanges` com
 * Smart Turbo). Sem Range confiável, cai para download sequencial.
 */

import fs from 'node:fs';

import { CancelledError } from '../../../src/core/errors.js';
import { planFileDownload } from '../../../src/cli/file-planner.js';
import { probeFileDownload } from '../../../src/transports/file-probe.js';
import { downloadParallelRanges } from '../../../src/transports/range/index.js';
import { downloadSequential } from '../../../src/transports/http.js';
import { defaultStatePath } from '../../../src/core/resume.js';

const RANGE_FALLBACK_CODES = new Set([
  'RANGE_UNSUPPORTED',
  'INVALID_CONTENT_RANGE',
  'INCOMPLETE_RANGE',
  'RATE_LIMIT_ERROR',
]);

// Teto do modo Automático: o Smart Turbo começa em 2 conexões e só sobe
// enquanto a velocidade total cresce (até este teto); servidor fraco
// estabiliza sozinho em poucas conexões.
const AUTO_CONCURRENCY_CEILING = 100;

async function clearResumeSidecar(output) {
  await fs.promises.unlink(defaultStatePath(output)).catch(() => {});
}

async function downloadSequentialFile({ url, output, headers, signal, onProgress }) {
  if (signal?.aborted) throw new CancelledError('Operacao cancelada.');
  await clearResumeSidecar(output);
  const result = await downloadSequential({
    url,
    output,
    headers,
    signal,
    onProgress,
    timeoutMs: 0,
    validateMedia: false,
  });
  await clearResumeSidecar(output);
  return {
    ok: true,
    output,
    mode: 'sequential',
    bytesDownloaded: result.bytesDownloaded,
    totalBytes: result.totalBytes,
  };
}

/** Sonda o arquivo remoto e devolve metadados + plano (serializável via IPC). */
export async function probeFile(url, { headers = {}, signal } = {}) {
  const probed = await probeFileDownload(url, { headers, signal });
  const plan = planFileDownload({
    totalBytes: probed.totalBytes,
    capability: probed.capability,
    userConcurrency: AUTO_CONCURRENCY_CEILING,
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

/**
 * Baixa um arquivo genérico: multipart adaptativo quando o servidor
 * confirma Range (`FULL_RANGE`), sequencial caso contrário.
 */
export async function startFileDownload({
  url, output, headers = {}, mode = 'auto', preset = 'auto',
  concurrency = 8, blockCount = 0, signal, onProgress, onTurboDecision,
} = {}) {
  let probed;
  try {
    probed = await probeFileDownload(url, { headers, signal });
  } catch (err) {
    if (signal?.aborted || err?.name === 'AbortError') throw new CancelledError('Operacao cancelada.');
    throw err;
  }
  const plan = planFileDownload({
    totalBytes: probed.totalBytes,
    capability: probed.capability,
    userConcurrency: mode === 'auto' ? AUTO_CONCURRENCY_CEILING : concurrency,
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
    await clearResumeSidecar(output);
    return downloadSequentialFile({ url: probed.finalUrl || url, output, headers, signal, onProgress });
  }
}
