/** Status do engine de transcrição (badge + texto do painel). */

import { t } from '../i18n/index.js';

export async function refreshEngineStatus() {
  const infoEl = document.getElementById('transcribeEngineInfo');
  const badgeEl = document.getElementById('transcribeEngineBadge');
  if (!infoEl || !badgeEl) return;

  const res = await window.api.transcribeCheck();
  if (res?.ok) {
    badgeEl.dataset.state = 'done';
    badgeEl.textContent = t('transcribe.available');
    const model = res.whisperCpp?.available ? `whisper.cpp (${res.whisperCpp.binPath})` : res.engine;
    infoEl.textContent = t('transcribe.engineLabel', { model });
  } else {
    badgeEl.dataset.state = 'error';
    badgeEl.textContent = t('transcribe.unavailable');
    infoEl.textContent = res?.reason || t('transcribe.noEngine');
  }
}
