/**
 * Ações da seção de modelos: refresh, download, cancelar, excluir e usar.
 */

import { labelOf } from './state.js';
import { t } from '../i18n/index.js';

export function createActions(ctx) {
  const { state, helpers, render, api } = ctx;
  const { hint } = helpers;

  async function refreshModels() {
    const res = await api().transcribeModels();
    if (!res?.ok) {
      hint(res?.error?.message || t('models.loadFailed'), true);
      return;
    }

    state.defaultModel = res.defaultModel || 'small';
    state.selectedModel = res.selectedModel || state.defaultModel;
    state.downloadingModel = res.downloading || null;
    state.models = new Map((res.models || []).map((status) => [status.model, status]));
    render.renderList();
  }

  async function download(model) {
    state.downloadingModel = model;
    state.pendingDelete = null;
    hint(t('models.downloadingHint', { label: labelOf(state, model) }));
    render.renderList();

    try {
      const res = await api().transcribeModelDownload({ model });
      if (res?.cancelled) hint(t('models.downloadCancelled'));
      else if (!res?.ok) hint(res?.error?.message || t('models.downloadFailed'), true);
      else hint('');
    } catch (err) {
      hint(err?.message || t('models.downloadFailed'), true);
    } finally {
      state.downloadingModel = null;
      await refreshModels().catch(() => {});
    }
  }

  async function cancelDownload() {
    await api().transcribeModelCancel().catch(() => {});
  }

  async function removeModel(model) {
    state.pendingDelete = null;
    const res = await api().transcribeModelDelete({ model });
    if (!res?.ok) {
      hint(res?.error?.message || t('models.deleteFailed'), true);
      render.renderList();
      return;
    }

    if (res.selectionReset) {
      state.selectedModel = res.selectedModel || state.defaultModel;
      hint(t('models.deletedWasInUse', { label: labelOf(state, model), fallback: labelOf(state, state.selectedModel) }));
    } else {
      hint('');
    }
    await refreshModels().catch(() => {});
  }

  async function useModel(model) {
    state.selectedModel = model;
    state.pendingDelete = null;
    render.renderList();
    await api().settingsUpdate({ transcribeModel: model }).catch(() => {});
  }

  return { refreshModels, download, cancelDownload, removeModel, useModel };
}
