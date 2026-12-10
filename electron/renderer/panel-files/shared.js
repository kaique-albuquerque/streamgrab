/**
 * Helpers de DOM/status do painel de arquivos (view "Arquivos").
 */

import { formatBytes } from '../dashboard-formatters.js';
import { t } from '../i18n/index.js';

export function el(id) {
  return document.getElementById(id);
}

export function setStatus(text, ok = true) {
  const node = el('fileStatus');
  if (!node) return;
  node.textContent = text;
  node.style.color = ok ? '' : 'var(--danger)';
}

export function describePlan(probed) {
  const plan = probed.plan || {};
  const size = probed.totalBytes > 0 ? formatBytes(probed.totalBytes) : t('files.planUnknownSize');
  const lines = [
    t('files.planFile', { name: probed.filename || 'arquivo.bin', size }),
    t('files.planServer', { capability: probed.capability || t('files.planUnknown'), method: probed.probeMethod || 'probe' }),
  ];
  if (plan.mode === 'multipart') {
    lines.push(t('files.planMultipart', { concurrency: plan.concurrency, blocks: plan.blockCount }));
  } else {
    lines.push(t('files.planSequential'));
  }
  for (const reason of plan.rationale || []) lines.push(`• ${reason}`);
  return lines.join('\n');
}
