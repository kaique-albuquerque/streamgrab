/**
 * Video Tab — Workflow de análise de URL/playlist.
 *
 * Analisa a URL informada, resolve o tipo de mídia e atualiza
 * o estado da aba com qualidades, tracks e metadados.
 */

import {
  appendLog,
  markAllPreviousAsDone,
  refreshResolvedOutput,
  resetProgress,
  setActiveStep,
  setStatus,
} from './shared.js';
import { renderMediaInfo, renderQualities, renderAudioSubtitleTracks, syncPreviewButton } from './video-tab-renderers.js';
import { t } from './i18n/index.js';
import { pickVariantByDefaultQuality } from '../../src/core/settings/default-quality.js';
import { syncWelcome } from './video-tab-dom.js';

export function createTabAnalysis({ appState }) {
  async function analyzeTab(state) {
    if (state.busy) return;

    const url = state.fields.url.value.trim();
    if (!url) {
      setStatus(state, t('tabStatus.noUrl'));
      return;
    }

    setActiveStep(state, 'url');
    markAllPreviousAsDone(state, 'url');
    resetProgress(state);
    state.fields.revealRow.hidden = true;
    setStatus(state, t('tabStatus.analyzing'));
    state.fields.modeLabel.textContent = t('tabStatus.analyzingMode');
    state.fields.log.textContent = [
      '==============================================',
      'StreamGrab - HLS / DASH / YouTube / Redes sociais',
      '==============================================',
      '',
      t('tabStatus.checkingFfmpeg'),
      t('tabStatus.ffmpegOk'),
      '',
      t('tabStatus.urlLine', { url }),
      t('tabStatus.analyzingLog'),
    ].join('\n');

    try {
      const info = await window.api.analyzePlaylist({ url, headers: {} });
      if (info && info.ok === false) {
        const err = info.error || {};
        setStatus(state, t('tabStatus.analysisError', { message: err.message || t('common.unknownFailure') }));
        appendLog(state, `[ERRO] ${err.message || t('common.unknownFailure')}`);
        if (err.suggestedAction) appendLog(state, t('tabStatus.suggestedAction', { action: err.suggestedAction }));
        if (err.detail) appendLog(state, t('tabStatus.details', { detail: err.detail }));
        state.fields.modeLabel.textContent = t('tabStatus.analysisFailed');
        return;
      }

      state.sourceUrl = info.workingUrl || url;
      state.analysisBaseUrl = info.baseUrl || info.media?.baseUrl || url;
      state.media = info.media || null;
      state.audioTracks = info.media?.audioTracks || info.audioTracks || [];
      state.subtitleTracks = info.media?.subtitleTracks || info.subtitleTracks || [];
      syncWelcome(state);
      if (state.fields.qualitiesCard) state.fields.qualitiesCard.hidden = false;
      renderMediaInfo(state);
      renderAudioSubtitleTracks(state);

      if (info.kind === 'master' || info.kind === 'youtube' || info.kind === 'ytdlp') {
        state.qualities = info.variants;
        const preferred = pickVariantByDefaultQuality(info.variants, appState.defaultQuality);
        state.selectedVariantUri = preferred?.uri || info.variants[0]?.uri || '';
        state.selectedQuality = state.selectedVariantUri
          ? new URL(state.selectedVariantUri, state.analysisBaseUrl).toString()
          : null;
        renderQualities(state);
        setActiveStep(state, 'variant');
        markAllPreviousAsDone(state, 'variant');
        state.fields.modeLabel.textContent = t('tabStatus.formatsFound');
        setStatus(state, info.title
          ? t('tabStatus.formatsFoundFor', { title: info.title })
          : t('tabStatus.formatsFoundPlain'));
        appendLog(state, t('tabStatus.formatsFoundLog', { count: info.variants.length }));
      } else if (info.kind === 'dash') {
        state.qualities = [];
        state.selectedVariantUri = '';
        state.selectedQuality = url;
        const best = info.videoRepresentations?.[0];
        renderQualities(
          state,
          best
            ? t('tabStatus.dashBest', { resolution: best.resolution || 'sem resolucao' })
            : t('tabStatus.dashAuto')
        );
        setActiveStep(state, 'file');
        markAllPreviousAsDone(state, 'file');
        state.fields.modeLabel.textContent = t('tabStatus.dashReady');
        setStatus(state, t('tabStatus.dashReadyStatus'));
        appendLog(state, t('tabStatus.dashRepresentations', { count: info.videoRepresentations?.length || 0 }));
      } else {
        state.qualities = [];
        state.selectedVariantUri = '';
        state.selectedQuality = url;
        state.duration = info.totalDuration || 0;
        renderQualities(
          state,
          info.kind === 'direct'
            ? t('tabStatus.directDetected')
            : t('tabStatus.singleDetected')
        );
        setActiveStep(state, 'file');
        markAllPreviousAsDone(state, 'file');
        state.fields.modeLabel.textContent = info.kind === 'direct' ? t('tabStatus.directReady') : t('tabStatus.playlistReady');
        setStatus(state, info.kind === 'direct' ? t('tabStatus.directReadyStatus') : t('tabStatus.playlistReadyStatus'));
        appendLog(state, info.kind === 'direct' ? t('tabStatus.directLog') : t('tabStatus.singleLog'));
      }

      refreshResolvedOutput(state, appState.defaultOutputDir);
      // SPEC-06: habilita o preview apenas para fontes suportadas
      syncPreviewButton(state);
    } catch (err) {
      setStatus(state, t('tabStatus.analysisError', { message: err.message }));
      appendLog(state, `[ERRO] ${err.message}`);
      syncPreviewButton(state);
    }
  }

  return { analyzeTab };
}
