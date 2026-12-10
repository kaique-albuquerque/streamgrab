/**
 * Ações do painel de arquivos: analisar (probe), baixar e cancelar.
 */

import { el, setStatus, describePlan } from './shared.js';
import { t } from '../i18n/index.js';

export function createFilesActions(state) {
  async function probe() {
    const url = el('fileUrl')?.value.trim() || '';
    if (!url) {
      setStatus(t('files.statusNeedUrl'), false);
      return;
    }
    setStatus(t('files.statusProbing'));
    try {
      const res = await window.api.fileProbe({ url });
      if (!res?.ok) {
        setStatus(res?.error?.message || t('files.statusProbeFailed'), false);
        return;
      }
      if (res.filename && el('fileName')) el('fileName').value = res.filename;
      const planInfo = el('filePlanInfo');
      const planText = el('filePlanText');
      if (planInfo) planInfo.hidden = false;
      if (planText) planText.textContent = describePlan(res);
      setStatus(t('files.statusProbeDone'));
    } catch (err) {
      setStatus(err?.message || t('files.statusProbeError'), false);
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
      setStatus(t('files.statusNeedFields'), false);
      return;
    }
    setStatus(t('files.statusStarting'));
    try {
      const res = await window.api.fileStart(payload);
      if (!res?.ok) {
        setStatus(res?.error?.message || t('files.statusStartFailed'), false);
        return;
      }
      state.currentJobId = res.jobId;
      const cancelBtn = el('fileCancelBtn');
      if (cancelBtn) cancelBtn.hidden = false;
      const card = el('fileProgressCard');
      if (card) card.hidden = false;
      setStatus(t('files.statusDownloadingTo', { output: res.output || payload.filename }));
    } catch (err) {
      setStatus(err?.message || t('files.statusStartError'), false);
    }
  }

  async function cancel() {
    if (!state.currentJobId) return;
    try {
      await window.api.fileCancel({ jobId: state.currentJobId });
      setStatus(t('files.statusCancelling'));
    } catch (err) {
      setStatus(err?.message || t('files.statusCancelError'), false);
    }
  }

  return { probe, start, cancel };
}
