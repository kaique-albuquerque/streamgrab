/**
 * Barra de download do modelo de tradução: %, bytes, velocidade média e ETA.
 * Consome o evento `translate:model-progress` ({ stage, percent, downloaded, total }).
 */

import { createSpeedTracker, formatEta } from '../download-speed.js';
import { formatBytes } from '../shared.js';
import { t } from '../i18n/index.js';
import { clampPercent } from './item.js';

/** Cria o renderizador da barra de progresso do download do modelo. */
export function createModelDownloadProgress(doc) {
  const tracker = createSpeedTracker();

  return function renderModelDownloadProgress(data = {}) {
    const wrap = doc?.getElementById('translateModelProgress');
    if (!wrap) return;
    if (data.stage === 'done') {
      wrap.hidden = true;
      return;
    }
    const pct = clampPercent(data.percent);
    wrap.hidden = false;
    tracker.sample(Number(data.downloaded) || 0, Date.now());
    const bar = doc.getElementById('translateModelProgressBar');
    if (bar) bar.style.width = `${pct}%`;
    const text = doc.getElementById('translateModelProgressText');
    if (text) text.textContent = `${pct}%`;
    const meta = doc.getElementById('translateModelProgressMeta');
    if (meta && data.total > 0) {
      const speed = tracker.speedBps();
      meta.textContent = t('translate.modelProgressMeta', {
        downloaded: formatBytes(data.downloaded),
        total: formatBytes(data.total),
        speed: speed > 0 ? `${formatBytes(speed)}/s` : '—',
        eta: formatEta(tracker.etaSeconds(data.total)),
      });
    }
  };
}
