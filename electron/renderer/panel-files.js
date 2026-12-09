/**
 * Painel de download de arquivos genéricos (view "Arquivos").
 *
 * Consome a API do preload (window.api.file*):
 *  - fileProbe  → metadados + plano (nome/tamanho/capability)
 *  - fileStart  → inicia download em background, retorna jobId
 *  - fileCancel → aborta pelo jobId
 *  - onFileProgress → eventos file:progress (barra/velocidade/decisão)
 */

import { formatBytes, formatSpeed, formatEta } from './dashboard-formatters.js';

function el(id) {
  return document.getElementById(id);
}

function setStatus(text, ok = true) {
  const node = el('fileStatus');
  if (!node) return;
  node.textContent = text;
  node.style.color = ok ? '' : 'var(--danger)';
}

function describePlan(probed) {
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

export function createFilesPanel() {
  let currentJobId = null;
  let defaultOutputDir = '';

  function syncManualVisibility() {
    const manual = el('fileMode')?.value === 'manual';
    const box = el('fileManualOptions');
    if (box) box.hidden = !manual;
  }

  async function probe() {
    const url = el('fileUrl')?.value.trim() || '';
    if (!url) {
      setStatus('Informe a URL do arquivo.', false);
      return;
    }
    setStatus('Analisando servidor…');
    try {
      const res = await window.api.fileProbe({ url });
      if (!res?.ok) {
        setStatus(res?.error?.message || 'Não foi possível analisar o arquivo.', false);
        return;
      }
      if (res.filename && el('fileName')) el('fileName').value = res.filename;
      const planInfo = el('filePlanInfo');
      const planText = el('filePlanText');
      if (planInfo) planInfo.hidden = false;
      if (planText) planText.textContent = describePlan(res);
      setStatus('Análise concluída. Confira o plano e clique em Baixar.');
    } catch (err) {
      setStatus(err?.message || 'Falha ao analisar o arquivo.', false);
    }
  }

  async function start() {
    const url = el('fileUrl')?.value.trim() || '';
    const filename = el('fileName')?.value.trim() || '';
    const outputDir = el('fileOutputDir')?.value.trim() || defaultOutputDir;
    if (!url || !filename || !outputDir) {
      setStatus('Informe URL, nome do arquivo e pasta de saída.', false);
      return;
    }
    const mode = el('fileMode')?.value === 'manual' ? 'manual' : 'auto';
    const payload = {
      url,
      outputDir,
      filename,
      mode,
      preset: el('filePreset')?.value || 'auto',
      concurrency: Number(el('fileConcurrency')?.value) || 8,
      blockCount: Number(el('fileBlockCount')?.value) || 0,
    };
    setStatus('Iniciando download…');
    try {
      const res = await window.api.fileStart(payload);
      if (!res?.ok) {
        setStatus(res?.error?.message || 'Não foi possível iniciar o download.', false);
        return;
      }
      currentJobId = res.jobId;
      const cancelBtn = el('fileCancelBtn');
      if (cancelBtn) cancelBtn.hidden = false;
      const card = el('fileProgressCard');
      if (card) card.hidden = false;
      setStatus(`Baixando para ${res.output || filename}…`);
    } catch (err) {
      setStatus(err?.message || 'Falha ao iniciar o download.', false);
    }
  }

  async function cancel() {
    if (!currentJobId) return;
    try {
      await window.api.fileCancel({ jobId: currentJobId });
      setStatus('Cancelamento solicitado…');
    } catch (err) {
      setStatus(err?.message || 'Falha ao cancelar o download.', false);
    }
  }

  function handleFileEvent(data) {
    if (!data || (currentJobId && data.jobId !== currentJobId)) return;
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
      const conns = data.activeConnections != null ? ` • ${data.activeConnections} conexões` : '';
      text.textContent = `${formatBytes(downloaded)} / ${formatBytes(total)} (${percent}%) • ${speed} • ETA ${eta}${conns}`;
    }
    if (decisionText && data.decision?.reason) {
      decisionText.textContent = data.decision.reason;
    }
    if (data.done) {
      const cancelBtn = el('fileCancelBtn');
      if (cancelBtn) cancelBtn.hidden = true;
      currentJobId = null;
      if (data.error) {
        setStatus(data.cancelled ? 'Download cancelado. O parcial foi preservado para retomada.' : `Falha: ${data.error}`, !data.cancelled);
      } else {
        setStatus(`Download concluído: ${data.output || ''}`);
      }
    }
  }

  function initializeFilesPanel() {
    el('fileProbeBtn')?.addEventListener('click', probe);
    el('fileStartBtn')?.addEventListener('click', start);
    el('fileCancelBtn')?.addEventListener('click', cancel);
    el('fileMode')?.addEventListener('change', syncManualVisibility);
    el('filePickDirBtn')?.addEventListener('click', async () => {
      const dir = await window.api.pickOutputDir();
      if (dir && el('fileOutputDir')) {
        el('fileOutputDir').value = dir;
        defaultOutputDir = dir;
      }
    });
    syncManualVisibility();
    window.api.onFileProgress?.(handleFileEvent);
    window.api.resolvePaths?.().then(({ defaultDownloads } = {}) => {
      if (defaultDownloads) {
        defaultOutputDir = defaultDownloads;
        if (el('fileOutputDir') && !el('fileOutputDir').value) el('fileOutputDir').value = defaultDownloads;
      }
    }).catch(() => {});
  }

  return { initializeFilesPanel, handleFileEvent };
}
