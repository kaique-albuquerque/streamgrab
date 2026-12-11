/** Status do engine de transcrição: badge discreto (disponível/indisponível). */

import { t } from '../i18n/index.js';

export async function refreshEngineStatus() {
  const badgeEl = document.getElementById('transcribeEngineBadge');
  if (!badgeEl) return;

  const res = await window.api.transcribeCheck();
  badgeEl.hidden = false;
  if (res?.ok) {
    badgeEl.dataset.state = 'done';
    badgeEl.textContent = t('transcribe.available');
    badgeEl.removeAttribute('title');
  } else {
    badgeEl.dataset.state = 'error';
    badgeEl.textContent = t('transcribe.unavailable');
    // Motivo técnico só no tooltip (hover), nunca como texto na tela.
    badgeEl.title = res?.reason || t('transcribe.noEngine');
  }
}
