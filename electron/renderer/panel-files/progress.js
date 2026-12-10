/**
 * Renderização do progresso do painel de arquivos a partir dos
 * eventos `file:progress` (barra, velocidade, ETA, decisão adaptativa).
 */

import { formatBytes, formatSpeed, formatEta } from '../dashboard-formatters.js';
import { el, setStatus } from './shared.js';
import { t } from '../i18n/index.js';

export function createFilesProgress(state) {
  function handleFileEvent(data) {
    if (!data || (state.currentJobId && data.jobId !== state.currentJobId)) return;
    const bar = el('fileProgressBar');
    const text = el('fileProgressText');
    const decisionText = el('fileDecisionText');
    const total = Number(data.total) || 0;
    const downloaded = Number(data.downloaded) || 0;
    const percent = total > 0 ? Math.min(100, Math.round((downloaded / total) * 100)) : 0;
    if (bar) bar.style.width = `${percent}%`;
    if (text) {
      const speed = formatSpeed(data.speedBps);
      const eta = data.etaMs != null ? formatEta(data.etaMs / 1000) : '—';
      const conns = data.activeConnections != null ? t('files.progressConnections', { count: data.activeConnections }) : '';
      text.textContent = `${formatBytes(downloaded)} / ${formatBytes(total)} (${percent}%) • ${speed} • ETA ${eta}${conns}`;
    }
    if (decisionText && data.decision?.reason) {
      decisionText.textContent = data.decision.reason;
    }
    if (data.done) {
      const cancelBtn = el('fileCancelBtn');
      if (cancelBtn) cancelBtn.hidden = true;
      state.currentJobId = null;
      if (data.error) {
        setStatus(data.cancelled ? t('files.progressCancelled') : t('files.progressFailed', { error: data.error }), !data.cancelled);
      } else {
        setStatus(t('files.progressDone', { output: data.output || '' }));
      }
    }
  }

  return { handleFileEvent };
}
