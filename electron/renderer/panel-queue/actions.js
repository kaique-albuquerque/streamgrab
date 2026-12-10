/**
 * Fila — botões de ação por estado do job.
 */

import { ACTIVE_STATES } from '../panel-constants.js';
import { t } from '../i18n/index.js';

/** Monta a barra de ações conforme o estado do job. */
export function renderQueueActions({ job, state, terminal, refresh }) {
  const actions = document.createElement('div');
  actions.className = 'queue-item-actions';

  const act = (label, fn) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'button button-ghost';
    btn.textContent = label;
    btn.addEventListener('click', () => {
      fn().catch(() => {});
      refresh();
    });
    actions.appendChild(btn);
  };

  if (state === 'queued') {
    act(t('common.cancel'), () => window.api.queueCancel(job.id));
  } else if (ACTIVE_STATES.has(state)) {
    act(t('queue.pauseAction'), () => window.api.queuePause(job.id));
    act(t('common.cancel'), () => window.api.queueCancel(job.id));
  } else if (state === 'paused') {
    act(t('queue.resumeAction'), () => window.api.queueResume(job.id));
    act(t('common.cancel'), () => window.api.queueCancel(job.id));
  } else if (terminal) {
    if (state === 'completed' && job.meta?.output) {
      act(t('common.openFile'), () => window.api.openFile({ filePath: job.meta.output }));
      act(t('common.showInFolder'), () => window.api.showInFolder({ filePath: job.meta.output }));
    }
    if (state === 'failed' || state === 'cancelled') {
      act(t('queue.retryAction'), () => window.api.queueRetry(job.id));
    }
    act(t('common.remove'), () => window.api.queueRemove(job.id));
  }

  return actions;
}
