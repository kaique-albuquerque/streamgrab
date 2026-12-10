/**
 * Conversão de vídeo local entre MP4 e MKV (remux, sem re-encode).
 *
 * Uso:
 *   const r = await convertToMkv({ inputPath: '/v/a.mp4' });
 *   console.log(r.outputPath); // /v/a.mkv
 *   const r2 = await convertToMkv({ inputPath: '/v/a.mkv', targetContainer: 'mp4' });
 *   console.log(r2.outputPath); // /v/a.mp4
 */

import fs from 'node:fs';
import path from 'node:path';
import { ffmpegService } from '../ffmpeg/service.js';
import { nextAvailableName } from '../core/filenames.js';
import { buildRemuxArgs } from './args.js';
import { ConvertError } from './errors.js';
import { validateInput } from './validate.js';

export { ConvertError };
export { buildRemuxArgs } from './args.js';

/** Normaliza o percentual para 0..100. */
function clampPercent(value) {
  return Math.max(0, Math.min(100, Number(value) || 0));
}

/** Normaliza o contêiner de destino (`mkv|mp4`); inválido cai para `mkv`. */
export function normalizeTargetContainer(value) {
  const v = String(value || '').trim().toLowerCase();
  return v === 'mp4' ? 'mp4' : 'mkv';
}

/**
 * Converte um vídeo para o contêiner de destino (remux).
 *
 * @param {object} options
 * @param {string} options.inputPath - Arquivo de vídeo
 * @param {string} [options.targetContainer='mkv'] - `mkv` | `mp4`
 * @param {string} [options.outputPath] - Default: `<base>.<alvo>` ao lado
 * @param {AbortSignal} [options.signal]
 * @param {Function} [options.onProgress] - `({ percent, outMs, totalMs })`
 * @param {Function} [options.onLog]
 * @param {object} [options.deps] - Injeção (testes): `{ run }`
 * @returns {Promise<{outputPath: string, size: number, durationMs: number, alreadyInTarget: boolean, alreadyMkv: boolean}>}
 */
export async function convertToMkv({
  inputPath,
  targetContainer = 'mkv',
  outputPath,
  signal,
  onProgress,
  onLog,
  deps = {},
} = {}) {
  const startedAt = Date.now();
  const run = deps.run || (({ args, onProgress: onProg, signal: sig }) =>
    ffmpegService.run({ args, onProgress: onProg, signal: sig }));

  const { ext, size: inputSize } = validateInput(inputPath);
  const targetExt = normalizeTargetContainer(targetContainer);

  // Já está no contêiner de destino: nada a fazer (evita remux inútil).
  if (ext === targetExt) {
    return {
      outputPath: inputPath,
      size: inputSize,
      durationMs: 0,
      alreadyInTarget: true,
      alreadyMkv: targetExt === 'mkv',
    };
  }

  const dir = path.dirname(inputPath);
  const base = path.basename(inputPath, path.extname(inputPath));
  const target = outputPath
    || nextAvailableName(path.join(dir, `${base}.${targetExt}`), (p) => fs.existsSync(p));

  if (signal?.aborted) {
    throw new ConvertError('Operação cancelada.', { code: 'CANCELLED' });
  }

  onLog?.(`[convert] ${path.basename(inputPath)} → ${path.basename(target)} (remux)`);

  const { promise } = run({
    args: buildRemuxArgs({ input: inputPath, output: target }),
    signal,
    onProgress: ({ key, value }) => {
      if (key === 'out_time_ms' || key === 'out_time') {
        const outMs = Number(value) || 0;
        onProgress?.({ percent: clampPercent((outMs / 1000) * 0), outMs, totalMs: 0 });
      }
    },
  });

  let result;
  try {
    result = await promise;
  } catch (err) {
    try { fs.rmSync(target, { force: true }); } catch { /* ignora */ }
    throw new ConvertError(`Falha na conversão: ${err?.message || err}`, { code: 'FFMPEG_ERROR' });
  }

  if (signal?.aborted) {
    try { fs.rmSync(target, { force: true }); } catch { /* ignora */ }
    throw new ConvertError('Operação cancelada.', { code: 'CANCELLED' });
  }

  if (!result?.ok || !fs.existsSync(target) || fs.statSync(target).size === 0) {
    try { fs.rmSync(target, { force: true }); } catch { /* ignora */ }
    const detail = String(result?.stderr || '').slice(-400);
    throw new ConvertError(
      `O FFmpeg não conseguiu converter (codec incompatível com ${targetExt.toUpperCase()}?). Tente re-encodar manualmente.`,
      { code: 'FFMPEG_FAILED', detail },
    );
  }

  const size = fs.statSync(target).size;
  onProgress?.({ percent: 100, outMs: 0, totalMs: 0 });
  onLog?.(`[convert] OK: ${path.basename(target)}`);

  return {
    outputPath: target,
    size,
    durationMs: Date.now() - startedAt,
    alreadyInTarget: false,
    alreadyMkv: false,
  };
}

/** Alias bidirecional de `convertToMkv` (aceita `targetContainer`). */
export const convertVideo = convertToMkv;

export default convertToMkv;