/** Composição do painel de transcrição. */

import { createJobListRenderer } from '../panel-transcribe-jobs.js';
import { createModelSection } from '../panel-transcribe-model.js';
import { createConvertPanel } from '../panel-convert.js';
import { createTranslatePanel } from '../panel-translate.js';
import { refreshEngineStatus } from './engine.js';
import { createJobsController } from './jobs.js';
import { createStartTranscription } from './start.js';
import { createTranscribeEventHandler } from './events.js';
import { createToolsTabs } from './tools-tabs.js';

export function createTranscribePanel() {
  /** jobId → snapshot do job (espelho do main). */
  const jobs = new Map();

  let wired = false;

  const modelSection = createModelSection();
  const convertPanel = createConvertPanel();
  const translatePanel = createTranslatePanel();
  const jobList = createJobListRenderer({
    onJobAction: (action, target) => handleJobAction(action, target),
  });
  const { refreshJobs, handleJobAction } = createJobsController({ jobs, jobList });
  const startTranscription = createStartTranscription({ jobs, jobList, modelSection });
  const handleTranscribeEvent = createTranscribeEventHandler({ jobs, jobList, modelSection, refreshJobs });
  const toolsTabs = createToolsTabs({
    onSwitch: (name) => {
      if (name === 'translate') translatePanel.refresh().catch(() => {});
      if (name === 'transcribe') refreshTranscribePanel().catch(() => {});
    },
  });

  function ensureWired() {
    if (wired) return;
    wired = true;

    document.getElementById('transcribeRefreshBtn')?.addEventListener('click', () => refreshTranscribePanel());
    document.getElementById('transcribeStartBtn')?.addEventListener('click', () => {
      startTranscription().catch(() => {});
    });
    document.getElementById('convertStartBtn')?.addEventListener('click', () => {
      convertPanel.start().catch(() => {});
    });
    document.getElementById('convertCancelBtn')?.addEventListener('click', () => {
      convertPanel.cancel().catch(() => {});
    });
    modelSection.bind();
    toolsTabs.bind();
  }

  async function refreshTranscribePanel() {
    ensureWired();
    await Promise.all([
      refreshEngineStatus().catch(() => {}),
      modelSection.refreshModels().catch(() => {}),
      refreshJobs().catch(() => {}),
      translatePanel.refresh().catch(() => {}),
    ]);
  }

  return {
    refreshTranscribePanel,
    handleTranscribeEvent,
    handleConvertEvent: (type, data) => convertPanel.handleEvent(type, data),
    handleTranslateEvent: (type, data) => translatePanel.handleEvent(type, data),
    // Liga as sub-guias assim que os templates entram no DOM (bootstrap).
    bindToolsTabs: () => toolsTabs.bind(),
  };
}
