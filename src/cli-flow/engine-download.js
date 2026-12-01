/**
 * Ponte CLI → DownloadEngine para fontes HLS.
 *
 * O fluxo clássico (`runDownloadFlow`) chama o FFmpeg direto com 1 conexão.
 * O engine escolhe o backend segmentado (EXT-X-BYTERANGE + AES-128) e baixa
 * os segmentos em paralelo, caindo no FFmpeg só quando necessário.
 *
 * @returns {Promise<{ok:boolean, ...}|null>} null quando o engine não se aplica.
 */

/** Progresso do engine → reporter de progresso da CLI. */
function makeProgressReporter(ctx, totalBytes) {
  let lastPercent = -1;
  return (event) => {
    const percent = Number(event.percent);
    if (Number.isFinite(percent) && percent !== lastPercent) {
      lastPercent = percent;
      ctx.io.onProgress?.({ key: 'progress', value: percent, totalBytes });
    }
    const message = event.message || event.stage;
    if (message) ctx.io.onStatus?.(String(message));
  };
}

export async function runEngineDownloadFlow(ctx, {
  url, output, headers, turboEnabled, turboChunks, totalBytes = 0,
}) {
  const { createStreamGrabCore } = await import('../core/index.js');
  const { mergeConfigWithSettings } = await import('../cli/config.js');
  const path = await import('node:path');

  const projectRoot = path.resolve(ctx.projectRoot || process.cwd());
  const merged = mergeConfigWithSettings({
    projectRoot,
    io: { log: (...parts) => ctx.io.log(...parts) },
  });

  const core = createStreamGrabCore({ settings: merged.settings });
  core.on('log', (event) => ctx.io.log(event.message));
  core.on('progress', makeProgressReporter(ctx, totalBytes));

  const ownAbort = new AbortController();
  ctx.engineAbort = ownAbort;

  try {
    const job = await core.download(url, {
      destination: path.dirname(output),
      turbo: turboEnabled,
      turboChunks,
    });
    if (!job?.ok && job?.error) {
      ctx.io.log(`\n[AVISO] Engine falhou (${job.error}); voltando ao fluxo padrao...`);
      return null;
    }
    return { ok: true, modeIndex: 0 };
  } catch (err) {
    ctx.io.log(`\n[AVISO] Engine indisponivel (${err?.message || err}); voltando ao fluxo padrao...`);
    return null;
  } finally {
    ctx.engineAbort = null;
  }
}