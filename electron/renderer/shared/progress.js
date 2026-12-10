/** Feedback de estado na aba: status, log, métricas, progresso e steps. */

import { resolveDesiredFilename } from './filename.js';
import { t } from '../i18n/index.js';

export const STEP_ORDER = ['ffmpeg', 'url', 'variant', 'file', 'dir', 'download'];

/** Passos internos (6) → etapas visíveis do stepper (3). API preservada. */
export const STEP_TO_STAGE = Object.freeze({
  ffmpeg: 1, url: 1, variant: 2, file: 2, dir: 2, download: 3,
});

export function stageForStep(step) {
  return STEP_TO_STAGE[step] || 1;
}

export function setStatus(state, text) {
  state.fields.status.textContent = text;
}

export function appendLog(tab, line) {
  const content = [tab.fields.log.textContent, line].filter(Boolean).join('\n');
  const lines = content.split('\n').slice(-240);
  tab.fields.log.textContent = lines.join('\n');
  tab.fields.log.scrollTop = tab.fields.log.scrollHeight;
}

export function syncMetrics(state) {
  state.fields.timeValue.textContent = state.metrics.time;
  state.fields.sizeValue.textContent = state.metrics.size;
  state.fields.speedValue.textContent = state.metrics.speed;
}

export function resetProgress(state) {
  state.metrics = {
    time: '--:--:--',
    size: '0 B',
    speed: 'N/A',
  };
  state.fields.progress.style.width = '0%';
  state.fields.percent.textContent = '0%';
  syncMetrics(state);
}

export function setActiveStep(state, activeStep) {
  const stage = stageForStep(activeStep);
  for (const [key, node] of Object.entries(state.steps || {})) {
    node.classList.toggle('is-active', Number(key) === stage);
  }
}

export function markAllPreviousAsDone(state, currentStep) {
  const stage = stageForStep(currentStep);
  for (const [key, node] of Object.entries(state.steps || {})) {
    node.classList.toggle('is-done', Number(key) < stage);
  }
}

export function refreshResolvedOutput(state, defaultOutputDir) {
  const dir = state.fields.outputDir.value.trim() || defaultOutputDir || '';
  const outputName = resolveDesiredFilename(state);
  const output = dir ? `${dir}/${outputName}` : outputName;
  state.fields.resolvedOutput.textContent = output || t('steps.notDefined');
}
