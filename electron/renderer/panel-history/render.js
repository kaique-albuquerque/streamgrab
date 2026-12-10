/**
 * Renderização da lista de histórico e mensagens de status do painel.
 */

import { t } from '../i18n/index.js';

export function renderHistoryEntries(visible, total, renderItem) {
  const listEl = document.getElementById('historyList');
  if (!listEl) return;
  const emptyEl = document.getElementById('historyEmpty');
  const summaryEl = document.getElementById('historySummary');

  const count = visible.length;
  if (summaryEl) {
    summaryEl.textContent = count === total
      ? t(total === 1 ? 'history.countOne' : 'history.countMany', { count: total })
      : t(total === 1 ? 'history.countOfOne' : 'history.countOfMany', { count, total });
  }

  listEl.innerHTML = '';
  if (count === 0) {
    if (emptyEl) {
      emptyEl.hidden = false;
      emptyEl.textContent = total > 0
        ? t('history.emptyFiltered')
        : t('history.empty');
    }
    return;
  }
  if (emptyEl) emptyEl.hidden = true;
  for (const entry of visible) listEl.appendChild(renderItem(entry));
}

export function historyStatus(text, ok = true) {
  const el = document.getElementById('historySummary');
  if (el) {
    el.textContent = text;
    el.style.color = ok ? '' : 'var(--danger)';
    setTimeout(() => { el.style.color = ''; }, 4000);
  }
}
