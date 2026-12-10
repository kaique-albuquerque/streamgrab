/**
 * Tutorial — Modais auxiliares (URL Help e Quick Tips).
 */

import { t } from './i18n/index.js';

function esc(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function showUrlHelp() {
  const modal = document.createElement('div');
  modal.className = 'tour-modal-overlay';
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });

  modal.innerHTML = `
    <div class="tour-modal">
      <div class="tour-modal-header">
        <h2>${esc(t('tutorial.urlHelpTitle'))}</h2>
        <button class="button button-ghost tour-modal-close" type="button">✕</button>
      </div>
      <div class="tour-modal-body">
        <ol class="tour-steps-list">
          ${t('tutorial.urlHelpBody')}
        </ol>
        <div class="tour-modal-tip">
          ${esc(t('tutorial.urlHelpTip'))}
        </div>
      </div>
      <div class="tour-modal-footer">
        <button class="button button-accent tour-modal-close-btn" type="button">${esc(t('tutorial.gotIt'))}</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  modal.querySelector('.tour-modal-close').addEventListener('click', () => modal.remove());
  modal.querySelector('.tour-modal-close-btn').addEventListener('click', () => modal.remove());
}

export function showQuickTips() {
  const modal = document.createElement('div');
  modal.className = 'tour-modal-overlay';
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });

  modal.innerHTML = `
    <div class="tour-modal">
      <div class="tour-modal-header">
        <h2>${esc(t('tutorial.tipsTitle'))}</h2>
        <button class="button button-ghost tour-modal-close" type="button">✕</button>
      </div>
      <div class="tour-modal-body">
        <ul class="tour-tips">
          ${t('tutorial.tipsBody')}
        </ul>
      </div>
      <div class="tour-modal-footer">
        <button class="button button-accent tour-modal-close-btn" type="button">${esc(t('tutorial.nice'))}</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  modal.querySelector('.tour-modal-close').addEventListener('click', () => modal.remove());
  modal.querySelector('.tour-modal-close-btn').addEventListener('click', () => modal.remove());
}
