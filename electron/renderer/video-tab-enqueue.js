/**
 * Video Tab — Enfileiramento de downloads.
 *
 * Validação de conflito, resolução de qualidade e chamada à fila.
 */

import {
  appendLog,
  formatUiError,
  lockTab,
  markAllPreviousAsDone,
  refreshResolvedOutput,
  resetProgress,
  resolveDesiredFilename,
  setActiveStep,
  setStatus,
} from './shared.js';
import { t } from './i18n/index.js';
import { pickVariantByDefaultQuality } from '../../src/core/settings/default-quality.js';

export async function enqueueForTab(state, { appState, onQueueRefresh, lockNow }) {
  const url = state.fields.url.value.trim();
  if (!url) {
    setStatus(state, t('tabStatus.noUrl'));
    return;
  }

  const outputDir = (state.fields.outputDir.value.trim() || appState.defaultOutputDir || '').trim();
  const filename = resolveDesiredFilename(state);
  const fullOutput = outputDir ? `${outputDir}/${filename}` : filename;
  const conflict = appState.activeOutputs.get(fullOutput);

  if (conflict && conflict !== state.taskId) {
    setStatus(state, t('tabStatus.filenameInUse'));
    return;
  }

  if (!state.selectedQuality && state.qualities.length > 0) {
    const preferred = pickVariantByDefaultQuality(state.qualities, appState.defaultQuality);
    state.selectedVariantUri = preferred?.uri || state.qualities[0].uri;
    state.selectedQuality = new URL(state.selectedVariantUri, state.analysisBaseUrl || url).toString();
  }

  const chosenQuality = state.qualities.find((q) => q.uri === state.selectedVariantUri);
  const qualityChoice = state.qualities.length
    ? String(Math.max(1, (state.qualities.findIndex((q) => q.uri === state.selectedVariantUri) + 1) || 1))
    : '';

  state.outputPath = fullOutput;
  appState.activeOutputs.set(fullOutput, state.taskId);
  refreshResolvedOutput(state, appState.defaultOutputDir);

  const result = await window.api.queueEnqueue({
    url: state.sourceUrl || url,
    filename,
    outputDir,
    selectedUrl: state.selectedQuality || '',
    title: state.media?.title || chosenQuality?.resolution || 'video',
    turbo: state.fields.turbo?.checked === true,
    qualityChoice,
    taskId: state.taskId,
    audioLanguage: state.selectedAudioLanguage || '',
    allAudio: state.fields.allAudio?.checked === true,
    subtitleLanguages: state.selectedSubtitleLanguages || [],
    embedSubs: state.fields.embedSubs?.checked === true,
  });

  if (!result || !result.ok) {
    appState.activeOutputs.delete(fullOutput);
    const errorText = formatUiError(result?.error);
    setStatus(state, t('tabStatus.enqueueFailed', { error: errorText }));
    appendLog(state, t('tabStatus.enqueueErrorLog', { error: errorText }));
    return;
  }

  state.jobId = result.jobId;
  state.jobState = 'queued';
  if (lockNow) {
    resetProgress(state);
    lockTab(state, true);
    setActiveStep(state, 'download');
    markAllPreviousAsDone(state, 'download');
    state.fields.modeLabel.textContent = t('tabStatus.queuedMode');
    setStatus(state, t('tabStatus.queuedStatus'));
  } else {
    setStatus(state, t('tabStatus.addedStatus'));
  }
  appendLog(
    state,
    [
      '==============================================',
      'StreamGrab - HLS / DASH / YouTube / Redes sociais',
      '==============================================',
      '',
      t('tabStatus.urlRecognized', { url }),
      state.qualities.length
        ? t('tabStatus.chosenFormat', { format: chosenQuality?.resolution || state.selectedQuality || t('tabStatus.bestAvailable') })
        : state.media?.sourceType === 'direct'
          ? t('tabStatus.directLog')
          : t('tabStatus.singleLog'),
      t('tabStatus.savingTo', { path: fullOutput }),
      t('tabStatus.queueJob', { id: state.jobId }),
    ].join('\n')
  );
  onQueueRefresh();
}
