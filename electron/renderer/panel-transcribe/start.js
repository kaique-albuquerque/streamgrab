/** Enfileiramento de uma nova transcriÃ§Ã£o (formato, modelo, arquivo). */

import { t } from '../i18n/index.js';

export function createStartTranscription({ jobs, jobList, modelSection }) {
  return async function startTranscription() {
    const hintEl = document.getElementById('transcribeNewHint');
    const setHint = (text, ok = true) => {
      if (!hintEl) return;
      hintEl.hidden = !text;
      hintEl.textContent = text || '';
      hintEl.style.color = ok ? '' : 'var(--danger)';
    };

    const formats = [];
    if (document.getElementById('transcribeFmtTxt')?.checked) formats.push('txt');
    if (document.getElementById('transcribeFmtMd')?.checked) formats.push('md');
    if (document.getElementById('transcribeFmtSrt')?.checked) formats.push('srt');
    if (formats.length === 0) {
      setHint(t('transcribe.needFormat'), false);
      return;
    }

    const model = modelSection.getSelectedModel();
    if (!modelSection.isModelInstalled(model)) {
      setHint(t('transcribe.modelNotDownloaded'), false);
      return;
    }

    const videoPath = await window.api.pickMediaFile();
    if (!videoPath) return; // usuÃ¡rio cancelou o diÃ¡logo

    const language = document.getElementById('transcribeLanguage')?.value || 'pt';
    setHint(t('transcribe.enqueuing'));

    const res = await window.api.transcribeStart({ videoPath, language, formats, model });
    if (!res?.ok) {
      setHint(res?.error?.message || t('transcribe.startFailed'), false);
      return;
    }

    setHint('');
    // A resposta do main traz o snapshot prÃ©-pump ('queued'), enquanto os
    // broadcasts de 'added'/'started' jÃ¡ podem ter deixado o job em execuÃ§Ã£o:
    // sÃ³ preenche se o job ainda nÃ£o estiver no espelho, para nÃ£o rebaixar o
    // estado que o evento mais recente trouxe.
    if (res.job && !jobs.has(res.job.jobId)) jobs.set(res.job.jobId, res.job);
    jobList.renderList(jobs);
  };
}
