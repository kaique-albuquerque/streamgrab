/**
 * Painel de download de arquivos genéricos (view "Arquivos") — barrel.
 *
 * Consome a API do preload (window.api.file*):
 *  - fileProbe  → metadados + plano (nome/tamanho/capability)
 *  - fileStart  → inicia download em background, retorna jobId
 *  - fileCancel → aborta pelo jobId
 *  - onFileProgress → eventos file:progress (barra/velocidade/decisão)
 *
 * A implementação vive em `./panel-files/`:
 *  - shared.js   → helpers de DOM/status e descrição do plano
 *  - actions.js  → analisar/baixar/cancelar
 *  - progress.js → renderização dos eventos de progresso
 */

import { el } from './panel-files/shared.js';
import { createFilesActions } from './panel-files/actions.js';
import { createFilesProgress } from './panel-files/progress.js';

export function createFilesPanel() {
  const state = { currentJobId: null, defaultOutputDir: '' };
  const actions = createFilesActions(state);
  const progress = createFilesProgress(state);

  function syncManualVisibility() {
    const manual = el('fileMode')?.value === 'manual';
    const box = el('fileManualOptions');
    if (box) box.hidden = !manual;
  }

  function initializeFilesPanel() {
    el('fileProbeBtn')?.addEventListener('click', actions.probe);
    el('fileStartBtn')?.addEventListener('click', actions.start);
    el('fileCancelBtn')?.addEventListener('click', actions.cancel);
    el('fileMode')?.addEventListener('change', syncManualVisibility);
    el('filePickDirBtn')?.addEventListener('click', async () => {
      const dir = await window.api.pickOutputDir();
      if (dir && el('fileOutputDir')) {
        el('fileOutputDir').value = dir;
        state.defaultOutputDir = dir;
      }
    });
    syncManualVisibility();
    window.api.onFileProgress?.(progress.handleFileEvent);
    window.api.resolvePaths?.().then(({ defaultDownloads } = {}) => {
      if (defaultDownloads) {
        state.defaultOutputDir = defaultDownloads;
        if (el('fileOutputDir') && !el('fileOutputDir').value) el('fileOutputDir').value = defaultDownloads;
      }
    }).catch(() => {});
  }

  return { initializeFilesPanel, handleFileEvent: progress.handleFileEvent };
}
