/**
 * Constantes compartilhadas entre os módulos de painel.
 */

import { t } from './i18n/index.js';

/** Rótulos de estado da fila, resolvidos no idioma atual via t(). */
export function queueStateLabel(state) {
  return t(`queue.state.${state}`);
}

export const TERMINAL_STATES = new Set(['completed', 'failed', 'cancelled']);
export const ACTIVE_STATES = new Set(['analyzing', 'preparing', 'downloading', 'merging']);
export const VIEWS = ['videos', 'files', 'queue', 'history', 'transcribe', 'settings'];

/** Estados dos jobs de transcrição (src/transcribe/job-manager.js). */
export function transcribeStateLabel(status) {
  return t(`transcribe.state.${status}`);
}

export function transcribeStageLabel(stage) {
  return t(`transcribe.stage.${stage}`);
}

/** Estados dos jobs de tradução (src/translate/job-manager.js). */
export function translateStateLabel(status) {
  return t(`translate.state.${status}`);
}

export function translateStageLabel(stage) {
  return t(`translate.stage.${stage}`);
}
