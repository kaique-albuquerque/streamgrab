/**
 * Ações do painel de arquivos: analisar (probe), baixar e cancelar.
 */

import { el, setStatus, describePlan } from './shared.js';

export function createFilesActions(state) {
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

  function readStartPayload() {
    const url = el('fileUrl')?.value.trim() || '';
    const filename = el('fileName')?.value.trim() || '';
    const outputDir = el('fileOutputDir')?.value.trim() || state.defaultOutputDir;
    if (!url || !filename || !outputDir) return null;
    return {
      url,
      outputDir,
      filename,
      mode: el('fileMode')?.value === 'manual' ? 'manual' : 'auto',
      preset: el('filePreset')?.value || 'auto',
      concurrency: Number(el('fileConcurrency')?.value) || 8,
      blockCount: Number(el('fileBlockCount')?.value) || 0,
    };
  }

  async function start() {
    const payload = readStartPayload();
    if (!payload) {
      setStatus('Informe URL, nome do arquivo e pasta de saída.', false);
      return;
    }
    setStatus('Iniciando download…');
    try {
      const res = await window.api.fileStart(payload);
      if (!res?.ok) {
        setStatus(res?.error?.message || 'Não foi possível iniciar o download.', false);
        return;
      }
      state.currentJobId = res.jobId;
      const cancelBtn = el('fileCancelBtn');
      if (cancelBtn) cancelBtn.hidden = false;
      const card = el('fileProgressCard');
      if (card) card.hidden = false;
      setStatus(`Baixando para ${res.output || payload.filename}…`);
    } catch (err) {
      setStatus(err?.message || 'Falha ao iniciar o download.', false);
    }
  }

  async function cancel() {
    if (!state.currentJobId) return;
    try {
      await window.api.fileCancel({ jobId: state.currentJobId });
      setStatus('Cancelamento solicitado…');
    } catch (err) {
      setStatus(err?.message || 'Falha ao cancelar o download.', false);
    }
  }

  return { probe, start, cancel };
}
