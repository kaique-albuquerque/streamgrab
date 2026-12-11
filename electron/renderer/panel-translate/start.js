/**
 * Ações do card de tradução: enfileirar e baixar modelo.
 */

import { translateStateLabel } from '../panel-constants.js';
import { t } from '../i18n/index.js';

/** Cria as ações do painel de tradução. */
export function createTranslateActions({ api, doc, jobs, renderList, onModelsChanged }) {
  function hint(text, isError = false) {
    const el = doc.getElementById('translateNewHint');
    if (!el) return;
    el.hidden = !text;
    el.textContent = text || '';
    el.style.color = isError ? 'var(--danger)' : '';
  }

  async function start() {
    const model = doc.getElementById('translateModelSelect')?.value || 'qwen3-4b';
    const sourceLang = doc.getElementById('translateSourceLang')?.value || 'en';
    const targetLang = doc.getElementById('translateTargetLang')?.value || 'pt';
    const srtPath = await api().pickSubtitleFile();
    if (!srtPath) return;

    hint(t('translate.enqueuing'));
    const res = await api().translateStart({ srtPath, model, sourceLang, targetLang });
    if (!res?.ok) {
      hint(res?.error?.message || t('translate.startFailed'), true);
      return;
    }
    hint('');
    if (res.job && !jobs.has(res.job.jobId)) jobs.set(res.job.jobId, res.job);
    renderList();
  }

  async function downloadModel() {
    const model = doc.getElementById('translateModelSelect')?.value || 'qwen3-4b';
    hint(t('translate.downloadingModel', { model }));
    const res = await api().translateModelDownload({ model });
    if (res?.cancelled) hint(t('translate.downloadCancelled'));
    else if (!res?.ok) hint(res?.error?.message || t('translate.downloadFailed'), true);
    else hint('');
    // Recarrega a lista: o select precisa refletir o novo estado na hora.
    await onModelsChanged?.().catch(() => {});
  }

  async function deleteModel() {
    const model = doc.getElementById('translateModelSelect')?.value || 'qwen3-4b';
    const res = await api().translateModelDelete({ model });
    if (!res?.ok) {
      hint(res?.error?.message || t('translate.deleteFailed'), true);
      return;
    }
    hint(t('translate.modelDeleted', { model }));
    await onModelsChanged?.().catch(() => {});
  }

  return { start, downloadModel, deleteModel, hint, labels: { state: translateStateLabel } };
}