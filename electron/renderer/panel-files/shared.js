/**
 * Helpers de DOM/status do painel de arquivos (view "Arquivos").
 */

import { formatBytes } from '../dashboard-formatters.js';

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
  const size = probed.totalBytes > 0 ? formatBytes(probed.totalBytes) : 'tamanho desconhecido';
  const lines = [
    `Arquivo: ${probed.filename || 'arquivo.bin'} (${size})`,
    `Servidor: ${probed.capability || 'desconhecido'} via ${probed.probeMethod || 'probe'}`,
  ];
  if (plan.mode === 'multipart') {
    lines.push(`Plano: download em partes — ${plan.concurrency} conexões, ${plan.blockCount} blocos.`);
  } else {
    lines.push('Plano: download sequencial (servidor não confirma Range confiável).');
  }
  for (const reason of plan.rationale || []) lines.push(`• ${reason}`);
  return lines.join('\n');
}
