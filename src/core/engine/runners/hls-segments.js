/**
 * Runner: HLS segmented download backend.
 */

import { startDownload } from '../../../ffmpeg.js';
import { prepareHlsSegmentDownloadToLocal } from '../../../transports/backends/hls-segments/index.js';
import { progressUpdate, abortOutcome, segmentProgressToEngine, makeFfmpegProgress } from '../helpers.js';

/**
 * Downloads HLS via segment backend, then muxes with FFmpeg.
 */
export async function runHlsSegmentedDownload(
  url, output, headers, signal, onProgress,
  { preferredVariantPath = '' } = {},
  {
    prepareHlsSegments = prepareHlsSegmentDownloadToLocal,
    ffmpegStartDownload = startDownload,
    checkpoint = null, tmpDir = null, onCheckpoint, adaptive = null, onLog,
  } = {}
) {
  const segmentStartedAtMs = Date.now();
  let lastBytes = 0;
  let lastTs = segmentStartedAtMs;
  const prepared = await prepareHlsSegments({
    url, headers, signal, tmpDir: tmpDir || undefined,
    checkpoint, preferredVariantPath, adaptive, onCheckpoint,
    onProgress: (p) => onProgress?.(segmentProgressToEngine(p, segmentStartedAtMs)),
    onAdaptiveDecision: (decision) => {
      const now = Date.now();
      const dt = (now - lastTs) / 1000;
      const db = decision.totalBytes ? decision.totalBytes - lastBytes : 0;
      lastBytes = decision.totalBytes || lastBytes;
      lastTs = now;
      const mbps = dt > 0 ? (db / 1048576 / dt).toFixed(2) : '0.00';
      if (Number(mbps) !== 0) {
        onLog?.(`[hls-segments] concurrency=${decision.concurrency} speed=${mbps} MB/s bytes=${decision.totalBytes ? Math.round(decision.totalBytes / 1048576) : 0}MB`);
      }
    },
  });
  if (!prepared?.ok) {
    if (prepared.code === 'MANIFEST_UNSUPPORTED') return null;
    if (prepared.code === 'CANCELLED') return abortOutcome(signal);
    return {
      ok: false, code: prepared.code || 'HLS_SEGMENTS_FAILED',
      error: prepared.error || 'Falha no backend segmentado HLS.',
      status: prepared.status || 0,
    };
  }

  // Zero bytes baixados = nada para o FFmpeg muxar (geraria um mp4 de 262 bytes
  // sem streams). Cai no backend FFmpeg, que baixa a URL inteira.
  if (prepared.totalBytes === 0) {
    onLog?.('[hls-segments] nenhum byte baixado; caindo para o backend FFmpeg');
    return null;
  }

  onProgress?.({ stage: 'merging', percent: 90, message: 'Juntando segmentos HLS com FFmpeg' });
  const { promise, stop } = ffmpegStartDownload({
    url: prepared.localPlaylist, output, headers: {},
    modeIndex: 0, extraArgs: prepared.extraArgs,
    onProgress: makeFfmpegProgress((u) => onProgress?.({ ...u, stage: 'merging' }), 0, { minPercent: 90 }),
  });
  const onAbort = () => stop();
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const result = await promise;
    if (signal?.aborted) return abortOutcome(signal);
    if (result.ok) {
      onProgress?.({ ...progressUpdate(0, 0, Date.now()), percent: 100, stage: 'merging' });
      return { ok: true };
    }
    return {
      ok: false, code: 'FFMPEG_FAILED',
      error: `ffmpeg saiu com codigo ${result.code ?? 'desconhecido'}`,
      detail: String(result.stderr || '').slice(-2000),
    };
  } finally {
    signal?.removeEventListener('abort', onAbort);
    prepared.cleanup?.();
  }
}
