/**
 * Estratégia HLS/DASH — download segmentado, curl-impersonate ou FFmpeg.
 *
 * A decisão entre backends vem de `selectStrategyDecision`; cada backend tem
 * um checkpoint próprio para retomar downloads interrompidos.
 */

import { setJobCheckpoint } from '../../models/index.js';
import { selectStrategyDecision } from '../../../strategy/selector.js';
import { isMdstrmUrl } from '../../../mdstrm.js';
import { resolveTransportWithAutoInstall } from '../../mdstrm-routing.js';
import { prepareHlsSegmentDownloadToLocal } from '../../../transports/backends/hls-segments/index.js';
import { prepareDashSegmentDownloadToLocal } from '../../../transports/backends/dash-segments/index.js';
import { startDownload, startMuxDownload } from '../../../ffmpeg.js';
import { CurlImpersonateTransport } from '../../../transports/curl/index.js';
import { fetchPlaylistText } from '../../../hls.js';

import {
  runFfmpegDownload, runCurlHlsDownload, runHlsSegmentedDownload, runDashSegmentedDownload,
} from '../runners/index.js';
import { safePathname, isMdstrmPlayerUrl } from '../helpers.js';

/** Intervalos de adaptação por backend (segmentos simultâneos). */
const ADAPTIVE = {
  'hls-segments': { min: 8, max: 96, initial: 32, windowMs: 1000 },
  'dash-segments': { min: 1, max: 4, initial: 2, windowMs: 250 },
};

/** Configuração de retomada (checkpoint) do backend informado. */
function checkpointFor(job, backendId) {
  return job.meta?.checkpoint?.backend === backendId ? job.meta.checkpoint : null;
}

/**
 * Fallback curl-impersonate para HLS com EXT-X-BYTERANGE.
 *
 * Só compensa quando há byteranges: sem eles o transporte curl baixa o arquivo
 * inteiro uma vez por segmento (foi o que gerou 15 GB de temporários).
 *
 * @returns {Promise<{ok:boolean}|null>} null quando não aplicável.
 */
async function runCurlFallback(url, output, headers, signal, onProgress, onLog, {
  curlTransportResolver,
} = {}) {
  // Detecta BYTERANGE sem depender do curl-impersonate instalado: se ele não
  // existir, `fetch` nativo já lê a playlist (o CDN do pandavideo é público).
  try {
    const { text } = await fetchPlaylistText(url, headers);
    if (!/#EXT-X-BYTERANGE:/m.test(text)) return null;
  } catch {
    return null;
  }
  const transport = await resolveTransportWithAutoInstall({
    headers, onLog,
    transportResolver: curlTransportResolver || ((h) => CurlImpersonateTransport.resolve({ headers: h })),
  });
  if (!transport) return null;
  onLog?.('[curl-impersonate] baixando segmentos em paralelo');
  return runCurlHlsDownload(url, output, headers, signal, onProgress, transport, onLog, {
    preferredVariantPath: safePathname(url),
  });
}

export async function runHlsDashStrategy(job, prepared, output, headers, signal, onProgress, onLog, {
  sourceType, url, mode, featureFlags,
  prepareHlsSegments, prepareDashSegments, ffmpegStartDownload, ffmpegStartMuxDownload, curlTransportResolver,
}) {
  const plan = prepared._downloadPlan || null;
  const mdstrm = isMdstrmUrl(url) || isMdstrmUrl(job.url);
  const strategyDecision = selectStrategyDecision({
    downloadPlan: plan,
    runtimeCapabilities: { ffmpeg: true, curl: true, hlsSegments: true, dashSegments: true },
    featureFlags: featureFlags || job.meta?.featureFlags || {},
  });

  if (sourceType === 'hls' && strategyDecision.backendId === 'hls-segments'
    && !mdstrm) {
    const currentCheckpoint = checkpointFor(job, 'hls-segments');
    const segmented = await runHlsSegmentedDownload(url, output, headers, signal, onProgress, {
      preferredVariantPath: safePathname(url),
    }, {
      prepareHlsSegments: prepareHlsSegments || prepareHlsSegmentDownloadToLocal,
      ffmpegStartDownload: ffmpegStartDownload || startDownload,
      checkpoint: currentCheckpoint,
      tmpDir: currentCheckpoint?.diagnostics?.workDir || null,
      onCheckpoint: (checkpoint) => setJobCheckpoint(job, checkpoint),
      adaptive: (featureFlags?.adaptiveSegments || featureFlags?.hlsSegments)
        ? ADAPTIVE['hls-segments'] : null,
      onLog: (message) => onLog?.(message),
    });
    if (segmented?.ok) return segmented;
    onLog?.(`[hls-segments] backend indisponivel (${segmented?.code || 'sem-resultado'}); tentando curl-impersonate`);
    const curlResult = await runCurlFallback(url, output, headers, signal, onProgress, onLog, {
      curlTransportResolver,
    });
    if (curlResult?.ok) return curlResult;
    onLog?.('[curl-impersonate] indisponivel; caindo para o backend FFmpeg');
  }

  if (sourceType === 'dash' && strategyDecision.backendId === 'dash-segments') {
    const currentCheckpoint = checkpointFor(job, 'dash-segments');
    const segmented = await runDashSegmentedDownload(url, output, headers, signal, onProgress, {
      prepareDashSegments: prepareDashSegments || prepareDashSegmentDownloadToLocal,
      ffmpegStartDownload: ffmpegStartDownload || startDownload,
      ffmpegStartMuxDownload: ffmpegStartMuxDownload || startMuxDownload,
      checkpoint: currentCheckpoint,
      tmpDir: currentCheckpoint?.diagnostics?.workDir || null,
      onCheckpoint: (checkpoint) => setJobCheckpoint(job, checkpoint),
      adaptive: (featureFlags?.adaptiveSegments || featureFlags?.dashSegments)
        ? ADAPTIVE['dash-segments'] : null,
    });
    if (segmented?.ok) return segmented;
  }

  if (isMdstrmUrl(url) || isMdstrmUrl(job.url)) {
    const transport = await resolveTransportWithAutoInstall({
      headers, onLog,
      transportResolver: curlTransportResolver || ((h) => CurlImpersonateTransport.resolve({ headers: h })),
    });
    if (transport) {
      const preferredVariantPath = safePathname(url);
      const curlEntryUrl = isMdstrmUrl(job.url) || isMdstrmPlayerUrl(job.url) ? job.url : url;
      const curlResult = await runCurlHlsDownload(curlEntryUrl, output, headers, signal, onProgress, transport, onLog, { preferredVariantPath });
      if (curlResult) return curlResult;
    }
  }

  return runFfmpegDownload(url, output, headers, signal, onProgress, sourceType, mode,
    Number(job.meta?.durationMs || 0), ffmpegStartDownload || startDownload);
}