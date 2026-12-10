/** Exportação do histórico filtrado para CSV/JSON. */

import { t } from '../i18n/index.js';

import { formatBytes } from '../shared.js';
import { historyStatus } from './render.js';

export async function exportHistory(format, getVisible) {
  const entries = getVisible ? getVisible() : undefined;
  const result = await window.api.exportHistory({ format, entries });

  if (result?.ok) {
    const size = formatBytes(result.size || 0);
    historyStatus(t('history.exported', { count: result.count ?? '?', size }));
  } else if (result?.canceled) {
    // Silencioso
  } else {
    historyStatus(result?.error || t('history.exportFailed'), false);
  }
}
