/**
 * Velocidade média e ETA de download a partir de amostras (bytes, tempo).
 *
 * O evento de progresso do main traz downloaded/total/percent, mas não a
 * velocidade — ela é derivada aqui no renderer (janela deslizante simples:
 * primeira → última amostra), sem mudar o protocolo IPC.
 */

export function createSpeedTracker() {
  let first = null;
  let last = null;

  function sample(downloaded, nowMs) {
    const point = { bytes: Number(downloaded) || 0, at: Number(nowMs) || 0 };
    if (!first) first = point;
    last = point;
  }

  function speedBps() {
    if (!first || !last) return 0;
    const elapsedMs = last.at - first.at;
    const deltaBytes = last.bytes - first.bytes;
    if (elapsedMs <= 0 || deltaBytes <= 0) return 0;
    return deltaBytes / (elapsedMs / 1000);
  }

  function etaSeconds(totalBytes) {
    const total = Number(totalBytes) || 0;
    const done = last ? last.bytes : 0;
    const remaining = total - done;
    if (remaining <= 0) return 0;
    const speed = speedBps();
    if (speed <= 0) return null;
    return Math.ceil(remaining / speed);
  }

  return { sample, speedBps, etaSeconds };
}

/** Formata segundos como '5s', '1m05s' ou '1h01m' (null/NaN → '—'). */
export function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds == null) return '—';
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total}s`;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h${String(m).padStart(2, '0')}m`;
  return `${m}m${String(s).padStart(2, '0')}s`;
}
