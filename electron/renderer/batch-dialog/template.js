import { t } from '../i18n/index.js';

function esc(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Markup do modal de lote, resolvido no idioma atual a cada abertura. */
export function getModalHtml() {
  return `
  <div class="batch-modal">
    <div class="batch-header">
      <h2>${esc(t('batch.title'))}</h2>
      <button class="button button-ghost" data-action="close" type="button">✕</button>
    </div>
    <div class="batch-body">
      <label class="batch-field">
        <span class="batch-label">${esc(t('batch.urlsLabel'))}</span>
        <textarea class="batch-textarea" data-field="urls"
          placeholder="https://youtube.com/watch?v=abc&#10;https://exemplo.com/video.m3u8&#10;https://instagram.com/reel/xyz"></textarea>
      </label>

      <div class="batch-options">
        <div class="batch-option-row">
          <label class="batch-field batch-field-inline">
            <span class="batch-label">${esc(t('batch.outputDir'))}</span>
            <div class="inline-row">
              <span class="field-icon-wrap">
                <span class="field-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg></span>
                <input data-field="outputDir" placeholder="Downloads" />
              </span>
              <button class="button button-ghost" data-action="pickDir" type="button">${esc(t('common.choose'))}</button>
            </div>
          </label>
        </div>
        <label class="toggle">
          <input data-field="turbo" type="checkbox" />
          <span>${esc(t('batch.turbo'))}</span>
        </label>
        <label class="batch-field batch-field-inline">
          <span class="batch-label">${esc(t('batch.audioLabel'))}</span>
          <select data-field="audioExtract">
            <option value="off">${esc(t('batch.audioOff'))}</option>
            <option value="m4a">${esc(t('batch.audioM4a'))}</option>
            <option value="mp3">${esc(t('batch.audioMp3'))}</option>
          </select>
        </label>
      </div>

      <div class="batch-names" data-field="names" hidden></div>

      <div class="batch-summary" data-field="summary">
        ${esc(t('batch.summaryEmpty'))}
      </div>

      <div class="batch-progress" data-field="progress" hidden></div>
    </div>
    <div class="batch-footer">
      <button class="button button-ghost" data-action="cancel" type="button">${esc(t('common.cancel'))}</button>
      <button class="button button-accent" data-action="start" type="button">${esc(t('batch.start'))}</button>
    </div>
  </div>
`;
}
